import path from 'node:path';

function integer(env, name, fallback, min, max) {
  let value = env[name];
  if (value === undefined) {
    value == fallback;
  }
  else {
    value = Number(value);
  }
  if (Number.isInteger(value) && value <= max && value >= min) {
    return value;
  }

  throw new Error(
    `${name} must be an integer between ${min} and ${max}`
  );
}


export function loadConfig(env = process.env) {
  const host = env.HOST ?? '127.0.0.1';
  const apiKey = env.JUDGE_API_KEY ?? '';
  if (!['127.0.0.1', '::1', 'localhost'].includes(host) && apiKey.length < 24) {
    throw new Error('Non-loopback HOST requires a JUDGE_API_KEY of at least 24 characters');
  }
  return Object.freeze({
    host,
    port: integer(env, 'PORT', 4000, 1, 65535),
    apiKey,
    image: env.JUDGE_IMAGE ?? 'cpp-judge:local',
    docker: env.DOCKER_BIN ?? 'docker',
    workRoot: path.resolve(env.JUDGE_WORK_DIR ?? '.judge-work'),
    concurrency: integer(env, 'JUDGE_CONCURRENCY', 2, 1, 16),
    maxQueued: integer(env, 'JUDGE_MAX_QUEUED', 30, 1, 1000),
    maxResults: integer(env, 'JUDGE_MAX_RESULTS', 200, 1, 10000),
    resultTtlMs: integer(env, 'JUDGE_RESULT_TTL_MS', 3600000, 1000, 86400000),
    bodyLimitBytes: 1024 * 1024,
    sourceLimitBytes: 64 * 1024,
    testLimitBytes: 64 * 1024,
    maxTests: 25,
    defaultTimeMs: 2000,
    defaultMemoryMb: 128,
    minTimeMs: 250,
    maxTimeMs: 10000,
    minMemoryMb: 32,
    maxMemoryMb: 512,
    compileTimeMs: 30000,
    compileMemoryMb: 768,
    binaryLimitBytes: 8 * 1024 * 1024,
    diagnosticLimitBytes: 64 * 1024,
    outputLimitBytes: 64 * 1024,
    dockerCommandTimeoutMs: 15000,
    dockerCleanupTimeoutMs: 15000
  });
}
