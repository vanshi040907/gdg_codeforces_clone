# C++ Judge Engine

A standalone C++17 compilation and evaluation microservice for a competitive programming application. Built with Node.js, GCC and Docker. The application has no npm dependencies; it uses Node's HTTP server, file APIs and child-process streams.

**Scope:** a controlled local/demo prototype. Do not expose it directly to anonymous internet users or use it to run arbitrary public submissions on your development laptop. Docker hardening reduces risk but is not a complete hostile-code isolation boundary.

## 1. Architecture

```text
Browser / code editor
        |
Your trusted application backend (loads private tests, authenticates user)
        | POST /v1/submissions
        v
     Judge HTTP API
        |
     Bounded FIFO queue
     /               \
Worker 1           Worker 2
     |                 |
Create a unique workspace for each submission
     |
Compiler container: source --> g++ --> executable
     |
Fresh execution container for each test:
  read-only executable + current input --> stdout/stderr
     |
Output checker --> verdict --> result cache
     |
GET /v1/submissions/:id
```

There is no need to connect Redis or a database to get this version running. The HTTP interface is designed so you can add persistent storage or a Redis/BullMQ adapter later.

## 2. Project layout

```text
cpp-judge-engine/
├── Dockerfile                         Sandbox GCC image
├── .dockerignore                      Prevent source files entering the image build
├── .gitignore                         Ignore temporary artifacts
├── package.json                       Scripts and Node version
├── package-lock.json                  Reproducible package metadata
├── README.md                          Setup, API and implementation notes
├── examples/
│   ├── submission.json                Sample C++ submission and tests
│   └── client.mjs                      Complete submit-and-poll example
├── src/
│   ├── index.js                        Service bootstrap and graceful shutdown
│   ├── config.js                       Environment settings and limits
│   ├── api/
│   │   └── server.js                   HTTP routes, authentication and body limits
│   ├── queue/
│   │   └── submissionQueue.js          Bounded FIFO scheduler and result cache
│   ├── judge/
│   │   ├── judge.js                    Compile-once orchestration and test execution
│   │   ├── checker.js                  Whitespace-token output comparison
│   │   ├── validation.js               Submission schema and input limits
│   │   └── verdicts.js                 Standard judge verdict constants
│   ├── sandbox/
│   │   └── docker.js                   Docker creation, restrictions, inspect, removal
│   └── utils/
│       ├── errors.js                   HTTP and infrastructure errors
│       ├── process.js                  Child process, output cap and timeout watchdog
│       └── workspace.js                Unique temp directory and finally cleanup
└── test/
    ├── unit.test.js                    Checker, validation, process, judge, sandbox tests
    ├── api.test.js                     API and queue integration tests with fake judge
    └── docker.integration.test.js      Real Docker + GCC end-to-end tests
```

## 3. Quick start (Mac / Linux)

Requirements:

- Node.js 20 or newer (a supported LTS version recommended)
- Docker Desktop on macOS, or Docker Engine on Linux (running, Linux containers)
- A local Docker daemon with bind-mount access to this project directory and support for memory, PID and CPU limits

On a MacBook, open Docker Desktop first. Your local Apple Clang compiler is not needed: GCC runs inside the Linux sandbox.

Unzip the archive and run these commands in the extracted folder:

```bash
cd cpp-judge-engine
node --version
docker info
npm test
npm run build:sandbox
npm start
```

You do **not** need to run npm install; all modules are built into Node.js. The first Docker image build downloads the GCC base image. It may take a few minutes.

Leave that terminal open. In a second terminal, run:

```bash
cd cpp-judge-engine
node examples/client.mjs
```

The sample compiles a program that adds two integers, runs three test cases and should yield verdict `AC`. It requires a real Docker installation.

Run actual sandbox tests:

```bash
npm run test:docker
```

### Authentication during local development

For local development, the service listens on 127.0.0.1:4000 without a key by default. Configure a key to protect the local backend-to-judge requests. Run this in the server and client terminals using the same value:

```bash
export JUDGE_API_KEY='replace-with-your-long-random-secret'
npm start
```

Never commit a real API key. A non-loopback HOST requires at least a 24-character key, but that is not a substitute for network isolation or TLS. The default local bind is strongly recommended.

## 4. HTTP API

The **trusted backend**, not the frontend, supplies individual problem test cases. It must authenticate users, enforce their submission quotas and save results in its own database. Never send private test cases or the judge key to the browser.

### POST /v1/submissions

```bash
curl -s http://127.0.0.1:4000/v1/submissions \
  -H 'Content-Type: application/json' \
  --data-binary @examples/submission.json
```

If a key is configured, also send:

```bash
-H "Authorization: Bearer $JUDGE_API_KEY"
```

Request schema:

```json
{
  "language": "cpp17",
  "sourceCode": "#include <iostream>\nint main(){int x;std::cin>>x;std::cout<<x*2;}",
  "testCases": [
    { "input": "3\n", "expectedOutput": "6\n" }
  ],
  "timeLimitMs": 2000,
  "memoryLimitMb": 128
}
```

Accepted response: HTTP 202. It does not wait for compilation.

```json
{
  "submissionId": "2ff511c4-fd14-4002-835f-534edc5226d2",
  "status": "QUEUED",
  "totalTests": 1,
  "passedTests": 0,
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

### GET /v1/submissions/:id

Replace the illustrative UUID with the real submitted ID.

```bash
curl -s http://127.0.0.1:4000/v1/submissions/YOUR_SUBMISSION_ID
```

States: QUEUED → COMPILING → RUNNING → COMPLETED (compilation errors can go directly from COMPILING to COMPLETED).

Illustrative completed response:

```json
{
  "submissionId": "2ff511c4-fd14-4002-835f-534edc5226d2",
  "status": "COMPLETED",
  "verdict": "AC",
  "totalTests": 1,
  "passedTests": 1,
  "compileTimeMs": 912,
  "maxTimeMs": 244,
  "tests": [
    { "testNumber": 1, "verdict": "AC", "timeMs": 244 }
  ],
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:01.600Z"
}
```

Timing is illustrative and measures wall-clock Docker attach-to-exit time, including startup overhead. It is **not** exact contestant CPU time. No peak RAM number is reported: do not present the configured memory limit as measured memory usage.

The result includes bounded compiler diagnostics on CE and the index of the first failed test where relevant. It never returns hidden inputs, expected outputs or contestant runtime stdout/stderr. The judge stops at the first failed test.

### GET /healthz

Returns startup/cleanup health and queue counts. It does not continually re-probe the Docker daemon.

HTTP response errors: 400 invalid submission, 401 unauthorized, 404 missing/expired result, 413 oversized body, 415 unsupported media type, 429 queue full, 503 judge unavailable, 500 unexpected API failure.

### Integration with your Express backend

Use server-side fetch (Node.js 20+) to send a request and later poll results:

```js
const judgeUrl = process.env.JUDGE_URL ?? 'http://127.0.0.1:4000';
const headers = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${process.env.JUDGE_API_KEY}`
};

// Backend only. Load problem tests from your database/secure storage.
const response = await fetch(`${judgeUrl}/v1/submissions`, {
  method: 'POST',
  headers,
  body: JSON.stringify({
    language: 'cpp17',
    sourceCode,
    testCases: privateTests.map(({ input, expectedOutput }) => ({
      input, expectedOutput
    })),
    timeLimitMs: problem.timeLimitMs,
    memoryLimitMb: problem.memoryLimitMb
  })
});
if (!response.ok) throw new Error(`Judge rejected request: ${response.status}`);
const { submissionId } = await response.json();

// Store submissionId with your application's submission record.
// Poll once per interval (e.g. 500 ms to 1 s) from the backend,
// then persist the final result and send authorized status to users.
const statusResponse = await fetch(
  `${judgeUrl}/v1/submissions/${submissionId}`,
  { headers }
);
if (!statusResponse.ok) throw new Error('Could not retrieve judge status');
const result = await statusResponse.json();
```

This snippet belongs in your existing authenticated backend handlers/services, where sourceCode, privateTests and problem are already defined. The complete executable sample is examples/client.mjs.

## 5. Verdicts

| Code | Meaning | Rule |
|---|---|---|
| AC | Accepted | Every test returns the expected tokens |
| WA | Wrong answer | First successful execution with mismatched output |
| CE | Compilation error | GCC nonzero exit, compiler timeout/OOM, or compiler output cap |
| TLE | Time limit exceeded | Supervisor wall-clock deadline is exceeded |
| MLE | Memory limit exceeded | Docker reports the sandbox was OOM-killed |
| RE | Runtime error | Nonzero execution exit without detected resource-limit event |
| OLE | Output limit exceeded | stdout or stderr is over its own configured byte limit |
| IE | Internal error | Sandbox creation/inspection/cleanup or other infrastructure failure |

The checker compares ordered whitespace-delimited tokens. It ignores whitespace but intentionally does not treat 1.0 and 1 as equal, or allow reordered tokens. Add problem-specific floating-point or special checkers as a later feature. Docker OOM reporting is best effort: e.g. a program that catches allocation failure and returns nonzero may get RE rather than MLE. Limits that occur at nearly the same time are classified by the first supervisor event observed; exact Codeforces verdict semantics are not claimed.

## 6. How the sandbox works

1. The supervisor creates a unique private directory and writes the source file.
2. A compiler container has only the source file mounted read-only, with a bounded writable tmpfs. The fixed compiler command is:
   `g++ -std=c++17 -O2 -pipe /sandbox/main.cpp -o /work/program`.
3. If compilation succeeds, the container streams the binary to the Node supervisor (bounded by 8 MiB); it is saved locally but never executed on the host.
4. Per test, the supervisor writes a temporary input file. A fresh runtime container mounts only that file and the executable read-only. A fixed shell command redirects the current test input into stdin; user input and source never become command text. A file-based stdin also ensures EOF is available to programs that read until EOF.
5. The supervisor captures bounded stdout/stderr, monitors wall time, checks Docker's exit/OOM state, and forcibly removes the entire container in a finally block. It compares output outside the sandbox.
6. At the end of judging, finally removes the submission workspace. Completed records retain only verdicts/diagnostics, not code or test data.

Restrictions include no external networking, non-root UID/GID 65534, dropped Linux capabilities, no new privileges, read-only root filesystem, read-only individual file mounts, small noexec temporary filesystems, one CPU quota, explicit memory/swap limit, PID/file/open-file restrictions, default Docker seccomp profile, no Docker socket mounted, no unbounded Docker log file. The compile step is sandboxed too. CPU quota is not the same as CPU time measurement.

This service must be treated as a privileged trusted control plane. Do not mount the Docker socket into a public-facing application or accept arbitrary Docker flags from callers. For a public judge, use a separate disposable worker VM, stronger isolation (for example gVisor, nsjail/Isolate on correctly configured Linux, or microVMs), explicit system-call policies, host monitoring, abuse/rate controls, and audited sandbox and checker design. Keep private application data and credentials off the worker host. Pin the image digest, patch the kernel/runtime, and validate the actual resource controls on the deployment host.

References:
- https://docs.docker.com/engine/security/
- https://docs.docker.com/engine/containers/resource_constraints/
- https://docs.docker.com/reference/cli/docker/container/create/

## 7. Configuration

Set environment variables via export before running npm start. Node does not automatically load a .env file in this project.

| Variable | Default | Explanation |
|---|---|---|
| HOST | 127.0.0.1 | Bind address |
| PORT | 4000 | HTTP port |
| JUDGE_API_KEY | unset | Bearer key; local demo only when unset |
| JUDGE_IMAGE | cpp-judge:local | Pre-built local Docker image |
| DOCKER_BIN | docker | Docker CLI executable |
| JUDGE_WORK_DIR | .judge-work | Local temporary workspace, accessible to Docker |
| JUDGE_CONCURRENCY | 2 | Maximum concurrent submissions |
| JUDGE_MAX_QUEUED | 30 | Maximum waiting submissions |
| JUDGE_MAX_RESULTS | 200 | Maximum retained completed results |
| JUDGE_RESULT_TTL_MS | 3600000 | Completed record retention (1 hour) |

Other default policy limits in src/config.js: 1 MiB HTTP request, 64 KiB source, 25 tests, 64 KiB per input/expected output, 250–10000 ms per test, 32–512 MiB requested memory, 30 s/768 MiB compilation, 8 MiB binary, 64 KiB each for runtime stdout and stderr. Increase the default time limit on slow machines because container startup is included.

With 2 workers, the worst-case compiler-memory reservation is up to roughly 1.5 GiB plus runtime and Docker VM overhead. Choose concurrency according to the actual machine.

## 8. Test and troubleshoot

- `npm test` runs unit tests and in-process API tests with a fake judge; no Docker needed. It tests actual Node child process supervision and mocked Docker calls, not container isolation.
- `npm run test:docker` exercises actual compilation and execution, including EOF-based input, AC, WA, CE, RE, TLE, OLE, and workspace cleanup. It fails if Docker or the image is unavailable instead of silently skipping the tests.
- Docker unavailable: start Docker Desktop, check `docker info`, then build the image.
- Docker mount failure on macOS: keep the project under a directory Docker Desktop shares (e.g. your home directory). Do not put commas or double quotes in the workspace path.
- Port conflict: `PORT=4001 npm start` and `JUDGE_URL=http://127.0.0.1:4001 node examples/client.mjs`.
- A timeout caused by slow container startup may require raising a problem's wall time limit; real judge CPU timing needs a more sophisticated runner.
- If a forced process exit or daemon failure leaves containers behind, stop all judge instances first, then inspect the managed containers using:

```bash
docker ps -a --filter label=com.cpp-judge.managed=true
```

Remove only confirmed stale managed containers by ID with `docker rm -f CONTAINER_ID`. Do not use global Docker prune on a machine hosting other projects. After containers are gone, remove confirmed stale folders under .judge-work if necessary. Restart the judge. Cleanup failures deliberately mark the sandbox unavailable rather than launching more containers.

Ctrl+C normally drains accepted work and closes the listener. It can take time if many submissions are queued.

## 9. Known limitations and next steps

- The queue/result cache lives in one process and is lost on restart. Integrate BullMQ/Redis, persistent submission status, retries, idempotency and worker leases for distribution.
- The prototype uses local bind mounts and a local Docker daemon, not a remote Docker context.
- Time uses an approximate wall-clock watchdog; memory enforcement uses Docker, without precise CPU time or peak RAM measurements.
- The engine evaluates batches, not interactive problems, custom checkers, compile caches, or scoring subtasks.
- There is no frontend, Redis, database, user authorization or per-user rate limiting inside this service; these belong in the wider application.
- Isolation needs deployment-specific verification and stronger defenses against hostile public code.

For your first demo, run the included client, show the API returning AC, then change the submitted code to demonstrate WA/CE. Once that works, connect the submission route of your main application to this microservice.
