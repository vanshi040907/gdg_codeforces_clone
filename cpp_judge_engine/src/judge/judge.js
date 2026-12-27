import fs from 'node:fs/promises';
import path from 'node:path';
import { withWorkspace } from '../utils/workspace.js';
import { compareOutput } from './checker.js';
import { Verdict } from './verdicts.js';

function compileFailure(result) {
  if (result.reason === 'timeout') return 'Compilation time limit exceeded';
  if (result.reason === 'output') return 'Compilation diagnostic or binary size limit exceeded';
  if (result.oomKilled) return 'Compilation memory limit exceeded';
  return result.stderr.toString('utf8') || 'Compiler exited unsuccessfully';
}

export function executionVerdict(result, expectedOutput) {
  if (result.reason === 'timeout') return Verdict.TLE;
  if (result.reason === 'output') return Verdict.OLE;
  if (result.oomKilled) return Verdict.MLE;
  if (result.exitCode !== 0) return Verdict.RE;
  return compareOutput(result.stdout.toString('utf8'), expectedOutput) ? Verdict.AC : Verdict.WA;
}

export class JudgeEngine {
  constructor(config, sandbox) {
    this.config = config;
    this.sandbox = sandbox;
  }

  async judge(submission, onProgress = () => {}) {
    const totalTests = submission.testCases.length;
    const tests = [];
    let maxTimeMs = 0;
    let compileTimeMs = null;
    const finish = (verdict, extra = {}) => ({
      verdict,
      totalTests,
      passedTests: tests.filter(test => test.verdict === Verdict.AC).length,
      maxTimeMs,
      compileTimeMs,
      tests,
      ...extra
    });
    try {
      return await withWorkspace(this.config.workRoot, async directory => {
        const sourcePath = path.join(directory, 'main.cpp');
        const binaryPath = path.join(directory, 'program');
        await fs.writeFile(sourcePath, submission.sourceCode, { mode: 0o644, flag: 'wx' });
        await fs.chmod(sourcePath, 0o644);

        onProgress({ status: 'COMPILING', totalTests, passedTests: 0 });
        const compiled = await this.sandbox.compile(sourcePath);
        compileTimeMs = compiled.elapsedMs;
        if (compiled.reason || compiled.oomKilled || compiled.exitCode !== 0) {
          return finish(Verdict.CE, { message: compileFailure(compiled) });
        }
        if (!compiled.stdout.length) throw new Error('Compiler returned an empty executable');
        await fs.writeFile(binaryPath, compiled.stdout, { mode: 0o555, flag: 'wx' });
        // Explicit mode prevents an unusually restrictive host umask from breaking the mount.
        await fs.chmod(binaryPath, 0o555);

        onProgress({ status: 'RUNNING', totalTests, passedTests: 0 });
        for (let index = 0; index < totalTests; index++) {
          const test = submission.testCases[index];
          const inputPath = path.join(directory, `input-${index + 1}.txt`);
          await fs.writeFile(inputPath, test.input, { mode: 0o644, flag: 'wx' });
          await fs.chmod(inputPath, 0o644);
          const executed = await this.sandbox.execute(binaryPath, inputPath, submission);
          const verdict = executionVerdict(executed, test.expectedOutput);
          maxTimeMs = Math.max(maxTimeMs, executed.elapsedMs);
          tests.push({ testNumber: index + 1, verdict, timeMs: executed.elapsedMs });
          onProgress({ status: 'RUNNING', totalTests, passedTests: tests.filter(t => t.verdict === Verdict.AC).length });
          // Stop at the first failure; hidden inputs, expected outputs and stdout stay private.
          if (verdict !== Verdict.AC) return finish(verdict, { failedTest: index + 1 });
        }
        return finish(Verdict.AC);
      });
    } catch (error) {
      console.error('[judge] infrastructure failure:', error);
      return finish(Verdict.IE, { message: 'Judge infrastructure failed; retry later.' });
    }
  }
}
