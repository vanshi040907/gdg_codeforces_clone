import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { loadConfig } from '../src/config.js';
import { SubmissionQueue } from '../src/queue/submissionQueue.js';
import { createApi } from '../src/api/server.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const fixture = {
  sourceCode: 'int main() {}',
  testCases: [{ input: '', expectedOutput: '' }]
};

test('HTTP API authenticates, validates, queues, polls and returns a verdict', async () => {
  const config = { ...loadConfig({ JUDGE_API_KEY: 'unit-test-key' }), concurrency: 1, maxQueued: 1 };
  const gates = [];
  const fakeJudge = {
    async judge(submission, progress) {
      progress({ status: 'RUNNING', passedTests: 0 });
      await new Promise(resolve => gates.push(resolve));
      return { verdict: 'AC', totalTests: submission.testCases.length, passedTests: submission.testCases.length };
    }
  };
  const queue = new SubmissionQueue(config, fakeJudge);
  const server = createApi({ config, queue, sandbox: { healthy: true } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer unit-test-key' };
  const post = body => fetch(base + '/v1/submissions', { method: 'POST', headers, body: JSON.stringify(body) });
  try {
    assert.equal((await fetch(base + '/healthz')).status, 401);
    assert.equal((await fetch(base + '/healthz', { headers })).status, 200);
    assert.equal((await post({})).status, 400);
    const first = await post(fixture);
    assert.equal(first.status, 202);
    const one = await first.json();
    assert.equal(one.status, 'QUEUED');
    const second = await post(fixture);
    assert.equal(second.status, 202);
    const two = await second.json();
    assert.equal((await post(fixture)).status, 429);
    assert.equal(queue.stats().active, 1);
    assert.equal(queue.stats().queued, 1);
    const queued = await (await fetch(base + '/v1/submissions/' + two.submissionId, { headers })).json();
    assert.equal(queued.status, 'QUEUED');
    gates.shift()();
    await wait(25);
    const complete = await (await fetch(base + '/v1/submissions/' + one.submissionId, { headers })).json();
    assert.equal(complete.verdict, 'AC');
    assert.equal(complete.status, 'COMPLETED');
    assert.equal(queue.jobs.get(one.submissionId).submission, undefined);
    gates.shift()();
    await wait(25);
    const oversized = await fetch(base + '/v1/submissions', { method: 'POST', headers, body: 'x'.repeat(config.bodyLimitBytes + 1) });
    assert.equal(oversized.status, 413);
  } finally {
    // Unblock any pending fake jobs even on assertion failure.
    while (queue.active || queue.waiting.length) {
      while (gates.length) gates.shift()();
      await wait(5);
    }
    await queue.close();
    await new Promise(resolve => server.close(resolve));
  }
});

test('completed results expire and are pruned', async () => {
  const config = { ...loadConfig({}), resultTtlMs: 5, maxResults: 1 };
  const queue = new SubmissionQueue(config, {
    judge: async () => ({ verdict: 'AC', passedTests: 1 })
  });
  const first = queue.submit(fixture);
  await queue.close();
  await wait(10);
  assert.equal(queue.get(first.submissionId), null);
});
