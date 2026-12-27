import { randomUUID } from 'node:crypto';
import { runProcess } from '../utils/process.js';
import { InfrastructureError } from '../utils/errors.js';

const LABEL = 'com.cpp-judge.managed=true';
const COMPILE_SCRIPT = 'g++ -std=c++17 -O2 -pipe /sandbox/main.cpp -o /work/program >/dev/null && cat /work/program';

export class DockerSandbox {
  constructor(config, runner = runProcess) {
    this.config = config;
    this.runner = runner;
    this.healthy = true;
  }

  async command(args, options = {}) {
    try {
      return await this.runner(this.config.docker, args, {
        timeoutMs: this.config.dockerCommandTimeoutMs,
        ...options
      });
    } catch (error) {
      throw new InfrastructureError('Could not invoke Docker CLI', { cause: error });
    }
  }

  async check() {
    const info = await this.command(['info', '--format', '{{.ServerVersion}}']);
    if (info.exitCode !== 0 || info.reason) {
      throw new InfrastructureError('Docker daemon unavailable. Start Docker Desktop or Docker Engine.');
    }
    const image = await this.command(['image', 'inspect', '--format', '{{.Id}}', this.config.image]);
    if (image.exitCode !== 0 || image.reason) {
      throw new InfrastructureError('Sandbox image unavailable. Run npm run build:sandbox.');
    }
  }

  compile(sourcePath) {
    return this.run({
      mounts: [`type=bind,source=${sourcePath},target=/sandbox/main.cpp,readonly`],
      entrypoint: '/bin/sh',
      args: ['-c', COMPILE_SCRIPT],
      memoryMb: this.config.compileMemoryMb,
      timeoutMs: this.config.compileTimeMs,
      stdoutLimit: this.config.binaryLimitBytes,
      stderrLimit: this.config.diagnosticLimitBytes,
      tmpMb: 128
    });
  }

  execute(binaryPath, inputPath, limits) {
    return this.run({
      mounts: [
        `type=bind,source=${binaryPath},target=/sandbox/program,readonly`,
        `type=bind,source=${inputPath},target=/sandbox/input.txt,readonly`
      ],
      entrypoint: '/bin/sh',
      args: ['-c', 'exec /sandbox/program < /sandbox/input.txt'],
      memoryMb: limits.memoryLimitMb,
      timeoutMs: limits.timeLimitMs,
      stdoutLimit: this.config.outputLimitBytes,
      stderrLimit: this.config.outputLimitBytes,
      tmpMb: 16
    });
  }

  async remove(name) {
    const result = await this.command(['rm', '-f', name], {
      timeoutMs: this.config.dockerCleanupTimeoutMs
    });
    if (result.exitCode === 0 && !result.reason) return;
    if (!result.reason && /No such container/i.test(result.stderr.toString())) return;
    throw new InfrastructureError(`Could not remove managed container ${name}`);
  }

  async run({ mounts, entrypoint, args, memoryMb, timeoutMs, stdoutLimit, stderrLimit, tmpMb }) {
    if (!this.healthy) throw new InfrastructureError('Sandbox paused after a cleanup failure');
    const name = `cppjudge-${randomUUID()}`;
    const createArgs = [
      'create', '--name', name, '--label', LABEL, '--pull', 'never',
      '--init', '--network', 'none', '--ipc', 'none',
      '--read-only', '--user', '65534:65534',
      '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges=true',
      '--memory', `${memoryMb}m`, '--memory-swap', `${memoryMb}m`,
      '--cpus', '1', '--pids-limit', '64',
      '--ulimit', 'core=0:0', '--ulimit', 'nofile=128:128',
      '--ulimit', 'fsize=16777216:16777216',
      '--tmpfs', `/tmp:rw,noexec,nosuid,nodev,size=${tmpMb}m,mode=1777`,
      '--tmpfs', `/work:rw,noexec,nosuid,nodev,size=${tmpMb}m,mode=1777`,
      '--log-driver', 'none', '--workdir', '/work',
      ...mounts.flatMap(mount => ['--mount', mount]), '--entrypoint', entrypoint,
      this.config.image, ...args
    ];
    let created = false;
    try {
      const create = await this.command(createArgs);

      if (create.exitCode !== 0 || create.reason) {
        console.error("Docker exit code:", create.exitCode);
        console.error("Docker termination reason:", create.reason);
        console.error("Docker error:", create.stderr.toString());

        if (create.reason) this.healthy = false;

        throw new InfrastructureError(
          `Docker could not create the sandbox:
    Exit code: ${create.exitCode}
    Reason: ${create.reason}
    Docker stderr: ${create.stderr.toString('utf8')}`
        );
      }
      created = true;
      const execution = await this.command(['start', '-a', name], {
        timeoutMs, stdoutLimit, stderrLimit
      });
      if (execution.reason) return { ...execution, oomKilled: false };

      const inspected = await this.command(['inspect', '--format', '{{json .State}}', name]);
      if (inspected.exitCode !== 0 || inspected.reason) {
        throw new InfrastructureError('Could not inspect sandbox exit status');
      }
      let state;
      try { state = JSON.parse(inspected.stdout.toString()); }
      catch { throw new InfrastructureError('Docker returned invalid sandbox status'); }

      if (state.Running || state.Status !== 'exited' || state.Error ||
        !Number.isInteger(state.ExitCode) || execution.exitCode !== state.ExitCode) {
        throw new InfrastructureError('Sandbox did not exit cleanly under Docker supervision');
      }
      return {
        ...execution,
        exitCode: state.ExitCode,
        oomKilled: state.OOMKilled === true
      };
    } finally {
      // Killing the attach CLI is NOT enough: forcibly remove the entire container.
      try {
        await this.remove(name);
      } catch (error) {
        this.healthy = false;
        // A failed create can leave no container, but other cleanup errors are fatal.
        throw new InfrastructureError(`Sandbox cleanup failed (${name}, created=${created})`, { cause: error });
      }
    }
  }
}
