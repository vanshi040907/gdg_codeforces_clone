import { loadConfig } from './config.js';
import { DockerSandbox } from './sandbox/docker.js';
import { JudgeEngine } from './judge/judge.js';
import { SubmissionQueue } from './queue/submissionQueue.js';
import { createApi } from './api/server.js';
import { config } from 'node:process';

async function main() {
  const config = loadConfig();
  const sandbox = new DockerSandbox(config);
  // Fail startup rather than accepting jobs that cannot be judged.
  await sandbox.check();
  const judge = new JudgeEngine(config, sandbox);
  const queue = new SubmissionQueue(config, judge);
  const server = createApi({ config, queue, sandbox });

  server.on('error', error => {
    console.error('[startup]', error.message);
    process.exitCode = 1;
  });
  server.listen(config.port, config.host, () => {
    console.log(`[judge] Listening on ${config.host}:${config.port} (workers=${config.concurrency})`);
    if (!config.apiKey) console.warn('[judge] No API key configured; use only for trusted local development.');
  });

  let shuttingDown = false;
  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log('[judge] Draining queued submissions before shutdown...');
    queue.accepting = false;
    server.close();
    await queue.close();
    console.log('[judge] Shutdown complete');
  }
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => void shutdown());
  }
}

main().catch(error => {
  console.error('[startup]', error.message);
  process.exitCode = 1;
});