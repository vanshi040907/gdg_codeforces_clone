import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { loadConfig } from '../src/config.js';
import { DockerSandbox } from '../src/sandbox/docker.js';
import { JudgeEngine } from '../src/judge/judge.js';

const config = loadConfig();
const sandbox = new DockerSandbox(config);

// Run explicitly with npm run test:docker after building the sandbox image.
// An unavailable Docker daemon is a failure, not a silently skipped test.
test('real Docker/GCC integration: AC, WA, CE, RE, TLE, OLE and cleanup', { timeout: 180000 }, async (t) => {
  await sandbox.check();
  await fs.mkdir(config.workRoot, { recursive: true, mode: 0o700 });
  const root = await fs.mkdtemp(path.join(config.workRoot, 'integration-'));
  const judge = new JudgeEngine({ ...config, workRoot: root }, sandbox);
  const cases = [
    ['AC', '#include <iostream>\nint main(){int a,b;std::cin>>a>>b;std::cout<<a+b;}', '5 7\n', '12', 3000],
    ['AC', '#include <iostream>\nint main(){int x, sum=0;while(std::cin>>x)sum+=x;std::cout<<sum;}', '1 2 3\n', '6', 3000],
    ['WA', '#include <iostream>\nint main(){std::cout<<0;}', '', '12', 3000],
    ['CE', 'int main( {', '', '', 3000],
    ['RE', 'int main(){return 3;}', '', '', 3000],
    ['TLE', 'int main(){volatile unsigned x=0;for(;;){++x;}}', '', '', 1000],
    ['OLE', '#include <iostream>\nint main(){for(int i=0;i<1000000;++i)std::cout<<"abcdefgh";}', '', '', 5000]
  ];
  try {
    for (const [verdict, sourceCode, input, expectedOutput, timeLimitMs] of cases) {
      await t.test(verdict, async () => {
        const result = await judge.judge({
          sourceCode, testCases: [{ input, expectedOutput }], timeLimitMs, memoryLimitMb: 128
        });
        assert.equal(result.verdict, verdict, JSON.stringify(result));
        assert.deepEqual(await fs.readdir(root), []);
      });
    }
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
