import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';

// Executes a fixed executable with an argument vector, never a shell.
// Bounded buffers and a watchdog protect the supervisor itself.
export function runProcess(command, args, {
  input = '',
  timeoutMs = 15000,
  stdoutLimit = 64 * 1024,
  stderrLimit = 64 * 1024,
  spawnImpl = spawn
} = {}) {
  return new Promise((resolve, reject) => {
    const started = performance.now();
    const stdout = [];
    const stderr = [];
    let outSize = 0;
    let errSize = 0;
    let reason = null;
    let spawnError = null;
    let timer;
    const child = spawnImpl(command, args, {
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true
    });

    const stop = (why) => {
      if (reason !== null) return;
      reason = why;
      child.kill('SIGKILL');
    };
    const append = (chunk, buffers, isStdout) => {
      const limit = isStdout ? stdoutLimit : stderrLimit;
      const used = isStdout ? outSize : errSize;
      const remaining = Math.max(0, limit - used);
      if (remaining) buffers.push(chunk.subarray(0, remaining));
      if (isStdout) outSize += Math.min(chunk.length, remaining);
      else errSize += Math.min(chunk.length, remaining);
      if (chunk.length > remaining) stop('output');
    };

    child.stdout.on('data', chunk => append(chunk, stdout, true));
    child.stderr.on('data', chunk => append(chunk, stderr, false));
    // A program may exit without reading all its input.
    child.stdin.on('error', () => {});
    child.on('error', error => { spawnError = error; });
    child.on('close', (exitCode, signal) => {
      clearTimeout(timer);
      if (spawnError) return reject(spawnError);
      resolve({
        exitCode,
        signal,
        reason,
        stdout: Buffer.concat(stdout),
        stderr: Buffer.concat(stderr),
        elapsedMs: Math.round(performance.now() - started)
      });
    });
    timer = setTimeout(() => stop('timeout'), timeoutMs);
    child.stdin.end(input);
  });
}
