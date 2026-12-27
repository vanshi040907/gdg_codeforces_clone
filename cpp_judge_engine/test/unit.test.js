import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../src/config.js';
import { compareOutput } from '../src/judge/checker.js';
import { validateSubmission } from '../src/judge/validation.js';
import { executionVerdict, JudgeEngine } from '../src/judge/judge.js';
import { runProcess } from '../src/utils/process.js';
import { DockerSandbox } from '../src/sandbox/docker.js';

const config = loadConfig({});
const submission = validateSubmission({
  sourceCode: 'int main() {}',
  testCases: [
    { input: '5 7', expectedOutput: '12' },
    { input: '1 2', expectedOutput: '3' }
  ]
}, config);
const processResult = (patch = {}) => ({
  reason: null,
  exitCode: 0,
  oomKilled: false,
  stdout: Buffer.from(''),
  stderr: Buffer.from(''),
  elapsedMs: 10,
  ...patch
});

test('token checker ignores whitespace but not spelling, token count, or order', () => {
  assert.equal(compareOutput('  12\n34  ', '12\t34'), true);
  assert.equal(compareOutput('', ' \n'), true);
  assert.equal(compareOutput('1 2', '2 1'), false);
  assert.equal(compareOutput('1 2 3', '1 2'), false);
  assert.equal(compareOutput('YES', 'yes'), false);
  assert.equal(compareOutput('01', '1'), false);
});

test('validation enforces types, limits, and supported languages', () => {
  assert.equal(submission.timeLimitMs, 2000);
  assert.equal(submission.memoryLimitMb, 128);
  assert.throws(() => validateSubmission({ ...submission, language: 'python' }, config));
  assert.throws(() => validateSubmission({ ...submission, testCases: [] }, config));
  assert.throws(() => validateSubmission({ ...submission, timeLimitMs: '1000' }, config));
  assert.throws(() => validateSubmission({ ...submission, memoryLimitMb: 4096 }, config));
  assert.throws(() => validateSubmission({ ...submission, sourceCode: 'a'.repeat(65537) }, config));
  assert.throws(() => validateSubmission({ ...submission, testCases: [{ input: '', expectedOutput: 2 }] }, config));
});

test('verdict classification covers all execution outcomes', () => {
  assert.equal(executionVerdict(processResult({ stdout: Buffer.from('42') }), '42'), 'AC');
  assert.equal(executionVerdict(processResult(), '42'), 'WA');
  assert.equal(executionVerdict(processResult({ reason: 'timeout' }), ''), 'TLE');
  assert.equal(executionVerdict(processResult({ reason: 'output' }), ''), 'OLE');
  assert.equal(executionVerdict(processResult({ oomKilled: true, exitCode: 137 }), ''), 'MLE');
  assert.equal(executionVerdict(processResult({ exitCode: 5 }), ''), 'RE');
  assert.equal(executionVerdict(processResult({ exitCode: 137 }), ''), 'RE');
});

test('process runner handles stdin, stdout, stderr and exit status', async () => {
  const result = await runProcess(process.execPath, [
    '-e', 'process.stdin.pipe(process.stdout); console.error("diagnostic"); process.exitCode=7;'
  ], { input: 'hello' });
  assert.equal(result.stdout.toString(), 'hello');
  assert.equal(result.stderr.toString().trim(), 'diagnostic');
  assert.equal(result.exitCode, 7);
});

test('process runner enforces deadline', async () => {
  const result = await runProcess(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { timeoutMs: 100 });
  assert.equal(result.reason, 'timeout');
});

test('process runner bounds output and terminates the process', async () => {
  const result = await runProcess(process.execPath, ['-e', 'process.stdout.write(Buffer.alloc(1000000))'], { stdoutLimit: 1024 });
  assert.equal(result.reason, 'output');
  assert.equal(result.stdout.length, 1024);
});

test('process runner tolerates an early exit without reading stdin', async () => {
  const result = await runProcess(process.execPath, ['-e', 'process.exit(0)'], { input: Buffer.alloc(1000000) });
  assert.equal(result.exitCode, 0);
});

test('judge compiles once, stops at first failure and cleans temporary artifacts', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'judge-unit-'));
  let compiled = 0;
  let executed = 0;
  const stages = [];
  const fakeSandbox = {
    async compile(source) {
      assert.equal(await fs.readFile(source, 'utf8'), submission.sourceCode);
      compiled++;
      return processResult({ stdout: Buffer.from('fake executable') });
    },
    async execute(binary, inputPath) {
      assert.equal(await fs.readFile(binary, 'utf8'), 'fake executable');
      executed++;
      return processResult({ stdout: Buffer.from(await fs.readFile(inputPath, 'utf8') === '5 7' ? '12' : 'wrong') });
    }
  };
  try {
    const engine = new JudgeEngine({ ...config, workRoot: root }, fakeSandbox);
    const result = await engine.judge(submission, progress => stages.push(progress.status));
    assert.equal(compiled, 1);
    assert.equal(executed, 2);
    assert.equal(result.verdict, 'WA');
    assert.equal(result.passedTests, 1);
    assert.equal(result.failedTest, 2);
    assert.deepEqual(stages, ['COMPILING', 'RUNNING', 'RUNNING', 'RUNNING']);
    assert.deepEqual(await fs.readdir(root), []);
    assert.ok(!JSON.stringify(result).includes('expectedOutput'));
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('compile failure never launches executable', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'judge-unit-'));
  try {
    const engine = new JudgeEngine({ ...config, workRoot: root }, {
      compile: async () => processResult({ exitCode: 1, stderr: Buffer.from('syntax error') }),
      execute: async () => assert.fail('execution should not happen')
    });
    const result = await engine.judge(submission);
    assert.equal(result.verdict, 'CE');
    assert.equal(result.message, 'syntax error');
    assert.deepEqual(await fs.readdir(root), []);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('Docker adapter creates restricted container, removes it on timeout', async () => {
  const calls = [];
  const runner = async (_command, args, options) => {
    calls.push({ args, options });
    return args[0] === 'start' ? processResult({ reason: 'timeout' }) : processResult();
  };
  const sandbox = new DockerSandbox(config, runner);
  const result = await sandbox.execute('/tmp/program', '/tmp/input.txt', { memoryLimitMb: 128, timeLimitMs: 2000 });
  assert.equal(result.reason, 'timeout');
  assert.deepEqual(calls.map(c => c.args[0]), ['create', 'start', 'rm']);
  const args = calls[0].args;
  for (const restriction of ['--read-only', '--cap-drop', '--pids-limit', '--memory', '--memory-swap',
    '--network', '--user', '--security-opt', '--log-driver']) assert.ok(args.includes(restriction));
  assert.ok(args.includes('type=bind,source=/tmp/program,target=/sandbox/program,readonly'));
  assert.ok(args.includes('type=bind,source=/tmp/input.txt,target=/sandbox/input.txt,readonly'));
  assert.equal(calls[1].options.timeoutMs, 2000);
  assert.equal(calls[2].args[1], '-f');
});

test('Docker adapter inspects exit status and detects OOM', async () => {
  const runner = async (_command, args) => {
    if (args[0] === 'start') return processResult({ exitCode: 137 });
    if (args[0] === 'inspect') return processResult({
      stdout: Buffer.from(JSON.stringify({ Status: 'exited', Running: false, Error: '', ExitCode: 137, OOMKilled: true }))
    });
    return processResult();
  };
  const sandbox = new DockerSandbox(config, runner);
  const result = await sandbox.execute('/tmp/program', '/tmp/input.txt', { memoryLimitMb: 32, timeLimitMs: 1000 });
  assert.equal(result.oomKilled, true);
  assert.equal(executionVerdict(result, ''), 'MLE');
});

test('Docker adapter fails closed if container removal fails', async () => {
  const sandbox = new DockerSandbox(config, async (_command, args) =>
    args[0] === 'rm'
      ? processResult({ exitCode: 1, stderr: Buffer.from('daemon unavailable') })
      : args[0] === 'start'
        ? processResult({ reason: 'timeout' })
        : processResult());
  await assert.rejects(sandbox.execute('/tmp/program', '/tmp/input.txt', { memoryLimitMb: 128, timeLimitMs: 1000 }), /cleanup failed/);
  assert.equal(sandbox.healthy, false);
  await assert.rejects(sandbox.execute('/tmp/program', '/tmp/input.txt', { memoryLimitMb: 128, timeLimitMs: 1000 }), /paused/);
});
