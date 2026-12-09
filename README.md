# gdg_codeforces_clone

# CodeArena — Scalable Online Judge Platform

> A Codeforces-inspired competitive programming platform built to understand backend engineering, system design, automated code judging, database optimization, and scalability.




\


---

# Table of Contents

1. [Project Overview](#1-project-overview)
2. [Project Objectives](#2-project-objectives)
3. [Technology Stack](#3-technology-stack)
4. [Functional Requirements](#4-functional-requirements)
5. [System Design Requirements](#5-system-design-requirements)
6. [System Architecture](#6-system-architecture)
7. [Submission and Judging Pipeline](#7-submission-and-judging-pipeline)
8. [Database Design](#8-database-design)
9. [API Design](#9-api-design)
10. [Project Folder Structure](#10-project-folder-structure)
11. [Local Development Setup](#11-local-development-setup)
12. [Git and GitHub Workflow](#12-git-and-github-workflow)
13. [Load Testing and Scalability](#13-load-testing-and-scalability)
14. [Monitoring and Observability](#14-monitoring-and-observability)
15. [Testing and Benchmark Results](#15-testing-and-benchmark-results)
16. [Development Roadmap](#16-development-roadmap)
17. [System Design Concepts](#17-system-design-concepts)
18. [Architecture Decisions](#18-architecture-decisions)
19. [Project Progress Tracker](#19-project-progress-tracker)
20. [Documentation and Maintenance Rules](#20-documentation-and-maintenance-rules)

---

# 1. Project Overview

CodeArena is a competitive programming platform where users can solve programming problems, submit solutions, participate in contests, and track their performance.

The platform provides:

- User authentication and profiles.
- Programming problem statements.
- An online code editor.
- Automated code compilation and execution.
- Test-case evaluation.
- Submission history and verdicts.
- Contests and leaderboards.

The main focus of this project is not just developing a functional website, but also understanding how a backend system can handle high traffic, concurrent submissions, expensive database queries, background processing, and resource-intensive code execution.

We will begin with a working online judge and gradually implement advanced system-design concepts.

## Scalability Objective

Our target is to design and evaluate an architecture with a capacity-planning scenario of:

| Metric                  |        Target Scenario |
| ----------------------- | ---------------------: |
| Registered users        |              1,000,000 |
| Daily active users      |                100,000 |
| Concurrent active users |                 10,000 |
| API request rate        |  1,000 requests/second |
| Submission rate         | 100 submissions/second |

These are planning assumptions, not achieved performance claims. Actual capacity will be established through load testing and documented infrastructure measurements.

---

# 2. Project Objectives

- Build a functional competitive programming platform.
- Implement automated C++17 code judging.
- Understand client-server architecture.
- Implement asynchronous submission processing.
- Learn database design and query optimization.
- Implement caching using Redis.
- Understand horizontal scaling and load balancing.
- Handle concurrent requests and submissions.
- Implement isolated code execution.
- Perform load testing and analyze performance.
- Monitor application and infrastructure metrics.
- Document architecture decisions and performance results.

---

# 3. Technology Stack

| Component       | Technology    | Purpose                                | Status    |
| --------------- | ------------- | -------------------------------------- | --------- |
| Frontend        | React.js      | User interface                         | ⬜ Pending |
| Build tool      | Vite          | Frontend development                   | ⬜ Pending |
| Styling         | Tailwind CSS  | UI styling                             | ⬜ Pending |
| Code editor     | Monaco Editor | Online code editor                     | ⬜ Pending |
| Backend         | Node.js       | Backend runtime                        | ⬜ Pending |
| API framework   | Express.js    | REST APIs                              | ⬜ Pending |
| Database        | PostgreSQL    | Permanent data storage                 | ⬜ Pending |
| Cache           | Redis         | Caching and temporary data             | ⬜ Pending |
| Job queue       | BullMQ        | Background job processing              | ⬜ Pending |
| Compiler        | GCC / g++     | C++17 compilation                      | ⬜ Pending |
| Execution       | Docker        | Initial isolated execution environment | ⬜ Pending |
| Reverse proxy   | Nginx         | Traffic routing and load balancing     | ⬜ Pending |
| Load testing    | k6            | Performance testing                    | ⬜ Pending |
| Metrics         | Prometheus    | Metrics collection                     | ⬜ Pending |
| Dashboards      | Grafana       | Monitoring visualization               | ⬜ Pending |
| Version control | Git + GitHub  | Collaboration                          | ⬜ Pending |

---

# 4. Functional Requirements

Functional requirements describe what the application should do.

**Status convention:**

- ⬜ Pending
- 🔄 In Progress
- ✅ Completed

## 4.1 Authentication and User Management

- [ ] User registration.
- [ ] User login.
- [ ] Secure password hashing.
- [ ] Authentication using access tokens.
- [ ] Secure refresh-token handling.
- [ ] User logout.
- [ ] User profile page.
- [ ] Edit profile information.
- [ ] Display user statistics.
- [ ] Role-based access control (User / Admin).

## 4.2 Problem Management

- [ ] Display all available problems.
- [ ] View individual problem statements.
- [ ] Display input and output formats.
- [ ] Display sample test cases.
- [ ] Filter problems by difficulty.
- [ ] Search problems by name.
- [ ] Filter problems by tags.
- [ ] Display solved and unsolved problems.
- [ ] Admin can create problems.
- [ ] Admin can update problems.
- [ ] Admin can delete or disable problems.
- [ ] Admin can upload hidden test cases.

## 4.3 Code Editor and Submission System

- [ ] Integrate Monaco Editor.
- [ ] Support C++17 submissions.
- [ ] Allow users to write and edit code.
- [ ] Allow users to submit code.
- [ ] Validate submission requests.
- [ ] Generate unique submission IDs.
- [ ] Store submitted source code.
- [ ] Display submission status.
- [ ] Display final verdict.
- [ ] Display execution time.
- [ ] Display memory consumption.
- [ ] Display compilation errors.
- [ ] Display submission history.
- [ ] Display per-test-case results where appropriate.

## 4.4 Automated Judge System

- [ ] Create a separate judge-worker service.
- [ ] Fetch submission details.
- [ ] Fetch relevant test cases.
- [ ] Compile C++17 source code.
- [ ] Execute compiled programs.
- [ ] Execute programs against all test cases.
- [ ] Compare actual and expected outputs.
- [ ] Detect compilation errors.
- [ ] Detect wrong answers.
- [ ] Detect time limit exceeded.
- [ ] Detect memory limit exceeded.
- [ ] Detect runtime errors.
- [ ] Store execution metrics.
- [ ] Update submission verdict.
- [ ] Clean up temporary execution environments.
- [ ] Enforce CPU, memory and process limits.
- [ ] Prevent untrusted programs from accessing sensitive host resources.

## 4.5 Submission History

- [ ] Display all submissions made by a user.
- [ ] Filter submissions by problem.
- [ ] Filter submissions by verdict.
- [ ] View submitted source code.
- [ ] View submission details.
- [ ] Display submission timestamp.
- [ ] Display execution time and memory usage.

## 4.6 Contests

- [ ] Create contests.
- [ ] Set contest start and end times.
- [ ] Add problems to contests.
- [ ] Register users for contests.
- [ ] Display contest details.
- [ ] Display contest problems.
- [ ] Accept contest submissions.
- [ ] Calculate contest scores.
- [ ] Display contest standings.
- [ ] Prevent submissions after contest end.

## 4.7 Leaderboards

- [ ] Global leaderboard.
- [ ] Contest leaderboard.
- [ ] Rank users based on performance.
- [ ] Display solved problem counts.
- [ ] Display user ratings or scores.
- [ ] Implement leaderboard caching using Redis.
- [ ] Handle cache updates and invalidation.
- [ ] Ensure leaderboard data is consistent with database records.

---

# 5. System Design Requirements

These requirements describe how efficiently, reliably, securely, and consistently the system should operate.

## 5.1 Backend Architecture

- [ ] Separate frontend and backend services.
- [ ] Implement REST APIs.
- [ ] Follow modular backend architecture.
- [ ] Separate API server and judge-worker processes.
- [ ] Implement centralized error handling.
- [ ] Implement request validation.
- [ ] Implement structured logging.
- [ ] Use environment variables for configuration.
- [ ] Keep API servers stateless where possible.
- [ ] Document API endpoints.

## 5.2 Database Design and Optimization

- [ ] Design an Entity Relationship Diagram (ERD).
- [ ] Design normalized database tables.
- [ ] Define primary and foreign keys.
- [ ] Implement database migrations.
- [ ] Add indexes to frequently queried columns.
- [ ] Analyze queries using EXPLAIN ANALYZE.
- [ ] Identify slow database queries.
- [ ] Implement pagination.
- [ ] Avoid unnecessary database queries.
- [ ] Implement database connection pooling.
- [ ] Study and document read replicas.
- [ ] Study and document database partitioning.
- [ ] Evaluate PgBouncer for connection pooling.
- [ ] Measure database performance under load.

## 5.3 Redis and Caching

- [ ] Configure Redis.
- [ ] Understand cache-aside architecture.
- [ ] Cache frequently accessed problem information.
- [ ] Cache leaderboard data.
- [ ] Configure cache expiration (TTL).
- [ ] Implement cache invalidation.
- [ ] Implement rate limiting using Redis.
- [ ] Measure cache hit ratio.
- [ ] Compare database performance with and without caching.

## 5.4 Asynchronous Processing and Queues

- [ ] Configure BullMQ.
- [ ] Create submission queue.
- [ ] Implement job producers in the API.
- [ ] Implement job consumers in judge workers.
- [ ] Implement worker concurrency limits.
- [ ] Implement job retry policies.
- [ ] Handle failed jobs.
- [ ] Handle worker crashes.
- [ ] Prevent duplicate processing where necessary.
- [ ] Implement queue monitoring.
- [ ] Study backpressure and queue growth.
- [ ] Study the transactional outbox pattern.

## 5.5 Scalability and Traffic Handling

- [ ] Understand vertical scaling.
- [ ] Understand horizontal scaling.
- [ ] Run multiple API instances.
- [ ] Configure Nginx reverse proxy.
- [ ] Configure load balancing.
- [ ] Scale judge workers independently.
- [ ] Implement request rate limiting.
- [ ] Optimize frequently accessed APIs.
- [ ] Study CDN usage for static assets.
- [ ] Study database read replicas.
- [ ] Identify application bottlenecks.
- [ ] Document scaling strategies.

## 5.6 Security

- [ ] Hash passwords securely.
- [ ] Validate all user inputs.
- [ ] Protect authenticated APIs.
- [ ] Implement role-based authorization.
- [ ] Protect against SQL injection.
- [ ] Apply rate limits to sensitive endpoints.
- [ ] Store secrets in environment variables.
- [ ] Never expose database credentials or API secrets.
- [ ] Execute submitted code in isolated environments.
- [ ] Enforce execution time and memory limits.
- [ ] Restrict filesystem access.
- [ ] Restrict network access from judge containers.
- [ ] Run containers as non-root users.
- [ ] Prevent access to Docker socket and host resources.
- [ ] Review sandbox security limitations before deployment.

**Important:** Docker provides useful container isolation, but Docker alone is not a complete security boundary for arbitrary untrusted code. A production-grade online judge needs stronger isolation and security review.

## 5.7 Reliability

- [ ] Handle API failures gracefully.
- [ ] Handle database connection failures.
- [ ] Handle Redis connection failures.
- [ ] Handle worker crashes.
- [ ] Handle queue processing failures.
- [ ] Implement appropriate job retries.
- [ ] Avoid duplicate submission processing.
- [ ] Add health-check endpoints.
- [ ] Add graceful shutdown handling.
- [ ] Document recovery procedures.

---

# 6. System Architecture

## 6.1 High-Level Architecture

The following diagram represents our intended scalable architecture.

```mermaid
flowchart TD
    U[User / Browser] --> F[React Frontend]

    F --> N[Nginx Reverse Proxy]

    N --> A1[API Server 1]
    N --> A2[API Server 2]

    A1 --> DB[(PostgreSQL)]
    A2 --> DB

    A1 --> R[(Redis)]
    A2 --> R

    A1 --> Q[BullMQ Submission Queue]
    A2 --> Q

    Q --> W1[Judge Worker 1]
    Q --> W2[Judge Worker 2]

    W1 --> S1[Execution Sandbox 1]
    W2 --> S2[Execution Sandbox 2]

    S1 --> W1
    S2 --> W2

    W1 --> DB
    W2 --> DB

    F -. Poll submission status .-> N

    P[Prometheus] -. Metrics .-> A1
    P -. Metrics .-> A2
    P -. Metrics .-> W1
    P -. Metrics .-> W2

    P --> G[Grafana]
```

**Initial implementation:** We will begin with one API server and one judge worker. Multiple instances will be introduced when we reach the scalability phase.

## 6.2 Component Responsibilities

| Component    | Responsibility                                      |
| ------------ | --------------------------------------------------- |
| React        | User interface and interaction                      |
| Nginx        | Reverse proxy and traffic distribution              |
| Express      | APIs, authentication and business logic             |
| PostgreSQL   | Permanent application data                          |
| Redis        | Cache, queue infrastructure and rate limiting       |
| BullMQ       | Submission job management                           |
| Judge Worker | Compilation, execution and evaluation orchestration |
| Sandbox      | Isolated execution of submitted code                |
| Prometheus   | Metrics collection                                  |
| Grafana      | Monitoring dashboards                               |
| k6           | Load and performance testing                        |

## 6.3 Submission Lifecycle

```mermaid
sequenceDiagram
    actor User
    participant Frontend
    participant API as Express API
    participant DB as PostgreSQL
    participant Queue as BullMQ / Redis
    participant Worker as Judge Worker
    participant Sandbox as Execution Sandbox

    User->>Frontend: Submit C++ code
    Frontend->>API: POST /api/submissions

    API->>DB: Create PENDING submission
    API->>Queue: Enqueue submission job

    API-->>Frontend: Return submission ID

    Queue->>Worker: Worker fetches job

    Worker->>DB: Fetch code and test cases
    Worker->>Sandbox: Compile and execute code

    Sandbox-->>Worker: Execution results

    Worker->>DB: Update verdict and metrics

    loop Until completed
        Frontend->>API: GET /api/submissions/:id
        API->>DB: Fetch current status
        DB-->>API: Current submission status
        API-->>Frontend: Return status
    end

    Frontend-->>User: Display final verdict
```

## 6.4 Why Separate the API and Judge?

The API server handles normal user requests, while judge workers execute potentially expensive and untrusted programs.

If code execution happens inside the API server, long-running programs can consume its resources and affect normal user requests.

Separating these components allows:

- Independent scaling.
- Better resource management.
- Asynchronous processing.
- Improved failure isolation.
- Independent monitoring.

---

# 7. Submission and Judging Pipeline

The following describes the complete lifecycle of a submission.

1. User writes C++ code in Monaco Editor.
2. React sends the submission to the Express API.
3. Express validates the request.
4. A submission record is created in PostgreSQL with `PENDING` status.
5. The API adds a job to the BullMQ queue.
6. The API returns the submission ID to the frontend.
7. A judge worker fetches the job.
8. The worker fetches the source code and test cases.
9. The worker creates an isolated execution environment.
10. The C++ compiler compiles the submitted source code.
11. The executable runs against the test cases.
12. Actual outputs are compared with expected outputs.
13. Execution time and memory usage are measured.
14. The worker determines the final verdict.
15. The worker updates the submission record in PostgreSQL.
16. The frontend polls the submission API and displays the final result.

## Possible Verdicts

| Verdict                     | Meaning                              |
| --------------------------- | ------------------------------------ |
| Accepted (AC)               | All tests passed                     |
| Wrong Answer (WA)           | Output is incorrect                  |
| Time Limit Exceeded (TLE)   | Execution exceeded time limit        |
| Memory Limit Exceeded (MLE) | Memory usage exceeded limit          |
| Compilation Error (CE)      | Compilation failed                   |
| Runtime Error (RE)          | Program crashed or exited abnormally |

## Important Judging Considerations

- The API must never directly execute arbitrary submitted code.
- Judge workers must use isolated execution environments.
- Each execution must have appropriate resource limits.
- Temporary files and containers must be cleaned up.
- Worker failures must not permanently lose submissions.
- Duplicate job processing must be handled safely.

---

# 8. Database Design

The following is our planned initial database structure. Exact columns, constraints, indexes, and relationships will be finalized during database design.

| Table                | Purpose                                 | Status    |
| -------------------- | --------------------------------------- | --------- |
| users                | User accounts and profiles              | ⬜ Pending |
| problems             | Problem details                         | ⬜ Pending |
| test_cases           | Problem test cases                      | ⬜ Pending |
| submissions          | User submissions and verdicts           | ⬜ Pending |
| submission_results   | Per-test-case execution results         | ⬜ Pending |
| contests             | Contest information                     | ⬜ Pending |
| contest_problems     | Problems assigned to contests           | ⬜ Pending |
| contest_participants | Registered contest users                | ⬜ Pending |
| contest_submissions  | Contest-specific submissions, if needed | ⬜ Pending |
| user_problem_stats   | User problem-solving statistics         | ⬜ Pending |
| refresh_tokens       | Secure refresh-token management         | ⬜ Pending |

## Database Design Tasks

- [ ] Create initial ER diagram.
- [ ] Define relationships between tables.
- [ ] Define constraints and indexes.
- [ ] Create PostgreSQL schema.
- [ ] Create migrations.
- [ ] Insert sample users and problems.
- [ ] Test database queries.
- [ ] Document indexing decisions.

---

# 9. API Design

The following endpoints are planned. Exact request and response formats will be documented as APIs are implemented.

| Method | Endpoint                      | Purpose                | Status    |
| ------ | ----------------------------- | ---------------------- | --------- |
| POST   | `/api/auth/register`          | Register user          | ⬜ Pending |
| POST   | `/api/auth/login`             | Login user             | ⬜ Pending |
| POST   | `/api/auth/refresh`           | Refresh access token   | ⬜ Pending |
| POST   | `/api/auth/logout`            | Logout user            | ⬜ Pending |
| GET    | `/api/users/me`               | Get current user       | ⬜ Pending |
| GET    | `/api/users/:id`              | Get user profile       | ⬜ Pending |
| GET    | `/api/problems`               | List problems          | ⬜ Pending |
| GET    | `/api/problems/:id`           | Get problem details    | ⬜ Pending |
| POST   | `/api/submissions`            | Submit code            | ⬜ Pending |
| GET    | `/api/submissions/:id`        | Get submission details | ⬜ Pending |
| GET    | `/api/users/:id/submissions`  | Get submission history | ⬜ Pending |
| GET    | `/api/leaderboard`            | Get global leaderboard | ⬜ Pending |
| GET    | `/api/contests`               | List contests          | ⬜ Pending |
| GET    | `/api/contests/:id`           | Get contest details    | ⬜ Pending |
| POST   | `/api/contests/:id/register`  | Register for contest   | ⬜ Pending |
| GET    | `/api/contests/:id/standings` | Get contest standings  | ⬜ Pending |

Admin endpoints will be documented separately when admin functionality is implemented.

---

# 10. Project Folder Structure

Planned monorepo structure:

```text
CodeArena/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── hooks/
│   │   ├── context/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── services/
│   │   ├── models/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   ├── package.json
│   └── .env.example
│
├── judge/
│   ├── src/
│   │   ├── workers/
│   │   ├── compiler/
│   │   ├── executor/
│   │   ├── sandbox/
│   │   ├── evaluator/
│   │   ├── queue/
│   │   └── utils/
│   ├── tests/
│   ├── Dockerfile
│   └── package.json
│
├── database/
│   ├── migrations/
│   ├── seeds/
│   ├── schema/
│   └── README.md
│
├── nginx/
│   └── nginx.conf
│
├── docker/
│   ├── api.Dockerfile
│   ├── judge.Dockerfile
│   └── docker-compose.yml
│
├── load-testing/
│   ├── scenarios/
│   ├── scripts/
│   └── README.md
│
├── monitoring/
│   ├── prometheus/
│   └── grafana/
│
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── api/
│   └── decisions/
│
├── .gitignore
├── README.md
└── package.json
```

**Note:** This is the target structure. We will create folders as they become necessary instead of creating empty folders for every component on day one.

---

# 11. Local Development Setup

These are the intended setup instructions. Commands will be adjusted as the actual project configuration is implemented.

## 11.1 Prerequisites

Install the following:

- [ ] Node.js (LTS version).
- [ ] npm.
- [ ] Git.
- [ ] PostgreSQL.
- [ ] Docker Desktop / Docker Engine.
- [ ] VS Code or another code editor.
- [ ] GitHub account.

Redis will initially run through Docker.

C++ compilation will run inside the judge execution environment.

## 11.2 Clone the Repository

```bash
git clone <GITHUB_REPOSITORY_URL>

cd CodeArena
```

## 11.3 Frontend Setup

```bash
cd frontend

npm install
```

Start the development server:

```bash
npm run dev
```

Default Vite URL:

```text
http://localhost:5173
```

## 11.4 Backend Setup

Open another terminal:

```bash
cd backend

npm install
```

Create the environment file:

```bash
cp .env.example .env
```

Configure the environment variables.

Example `.env`:

```env
PORT=5000
NODE_ENV=development

DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/codearena

REDIS_URL=redis://localhost:6379

CLIENT_ORIGIN=http://localhost:5173

ACCESS_TOKEN_SECRET=replace_with_a_secure_random_secret
REFRESH_TOKEN_SECRET=replace_with_another_secure_random_secret
```

Do not commit `.env` to GitHub.

Start the backend:

```bash
npm run dev
```

Default backend URL:

```text
http://localhost:5000
```

## 11.5 PostgreSQL Setup

Create the local database:

```sql
CREATE DATABASE codearena;
```

Database migrations will be added to create the required tables.

## 11.6 Redis Setup

Run Redis through Docker:

```bash
docker run -d \
  --name codearena-redis \
  -p 6379:6379 \
  redis:7-alpine
```

Check the connection:

```bash
docker exec codearena-redis redis-cli ping
```

Expected output:

```text
PONG
```

## 11.7 Judge Worker Setup

The judge worker will run as a separate process.

Once implemented, its development command will be:

```bash
cd judge

npm install

npm run dev
```

The worker will connect to Redis/BullMQ and process submission jobs.

The actual execution environment must enforce resource restrictions and must not expose unrestricted host access or the Docker socket to untrusted submitted code.

## 11.8 Local Development Ports

| Service      | Port |
| ------------ | ---- |
| React + Vite | 5173 |
| Express API  | 5000 |
| PostgreSQL   | 5432 |
| Redis        | 6379 |
| Prometheus   | 9090 |
| Grafana      | 3000 |

Monitoring ports will become active when those services are configured.

---

# 12. Git and GitHub Workflow

We will use GitHub for version control and collaboration.

## Branch Strategy

```text
main
│
└── develop
    │
    ├── feature/frontend-setup
    ├── feature/authentication
    ├── feature/problem-management
    ├── feature/submission-api
    ├── feature/judge-worker
    ├── feature/redis-caching
    ├── feature/leaderboard
    └── feature/load-testing
```

## Collaboration Rules

1. `main` contains stable code.
2. `develop` is the shared integration branch.
3. Each feature should be developed in a separate branch.
4. Create Pull Requests before merging into `develop`.
5. Test code before merging.
6. Do not push directly to `main`.
7. Never commit `.env`, credentials, passwords, or secrets.
8. Keep commits focused and descriptive.

## Example Git Workflow

Start from the integration branch:

```bash
git checkout develop

git pull origin develop

git checkout -b feature/your-feature-name
```

After completing your changes:

```bash
git add .

git commit -m "feat: add problem listing API"

git push -u origin feature/your-feature-name
```

Then open a Pull Request on GitHub.

## Commit Message Convention

| Prefix      | Purpose                       |
| ----------- | ----------------------------- |
| `feat:`     | New feature                   |
| `fix:`      | Bug fix                       |
| `docs:`     | Documentation update          |
| `refactor:` | Code restructuring            |
| `test:`     | Test-related changes          |
| `perf:`     | Performance improvement       |
| `chore:`    | Configuration and maintenance |

---

# 13. Load Testing and Scalability

We will distinguish between:

- Registered users.
- Daily active users.
- Concurrent active users.
- Requests per second.
- Concurrent requests.
- Submissions per second.
- Judge jobs processed per second.

These are different metrics and must not be treated as interchangeable.

## 13.1 Load Testing Progression

- [ ] Test 10 virtual users.
- [ ] Test 100 virtual users.
- [ ] Test 1,000 virtual users.
- [ ] Test 5,000 virtual users.
- [ ] Test 10,000 virtual users.
- [ ] Evaluate higher loads using distributed load generators if resources permit.

## 13.2 Metrics to Record

- [ ] Requests per second.
- [ ] Successful request percentage.
- [ ] Error percentage.
- [ ] Average response time.
- [ ] p50 response time.
- [ ] p95 response time.
- [ ] p99 response time.
- [ ] CPU utilization.
- [ ] RAM utilization.
- [ ] PostgreSQL connection count.
- [ ] Database query latency.
- [ ] Redis hit ratio.
- [ ] Queue waiting time.
- [ ] Judge worker throughput.
- [ ] Submission processing time.

## 13.3 Initial Performance Targets

These are provisional targets for selected API operations.

| Operation               | Target       |
| ----------------------- | ------------ |
| Cached leaderboard      | p95 < 150 ms |
| Problem listing         | p95 < 300 ms |
| Authentication API      | p95 < 500 ms |
| Submission creation API | p95 < 300 ms |

Judging time will be measured separately because compilation and execution depend on submitted code and test cases.

---

# 14. Monitoring and Observability

Monitoring will help us identify bottlenecks and understand system behavior.

## Prometheus

Prometheus will collect metrics from the application and infrastructure.

Planned metrics:

- API request count.
- API response time.
- API error rate.
- CPU and memory utilization.
- Database connection count.
- Redis performance.
- Queue length.
- Worker utilization.
- Submission processing time.

## Grafana

Grafana will visualize the collected metrics through dashboards.

## Monitoring Tasks

- [ ] Configure Prometheus.
- [ ] Configure Grafana.
- [ ] Expose backend metrics.
- [ ] Expose judge-worker metrics.
- [ ] Monitor PostgreSQL.
- [ ] Monitor Redis.
- [ ] Monitor queue length.
- [ ] Create API performance dashboard.
- [ ] Create judge-worker dashboard.
- [ ] Create infrastructure dashboard.

---

# 15. Testing and Benchmark Results

A dedicated directory will store actual test results and benchmark reports.

Planned structure:

```text
test-results/
│
├── load-testing/
│   ├── baseline/
│   ├── redis-enabled/
│   ├── multiple-api-instances/
│   └── optimized-database/
│
├── database-benchmarks/
│
├── cache-benchmarks/
│
├── judge-benchmarks/
│
└── reports/
```

This directory will be created when we begin performance testing.

## Experiment Documentation Format

Every experiment should record:

| Field         | Description                        |
| ------------- | ---------------------------------- |
| Date          | When the test was performed        |
| Environment   | Hardware and deployment setup      |
| Code version  | Git commit or version              |
| Virtual users | Number of simulated users          |
| Request rate  | Requests per second                |
| Duration      | Total test duration                |
| Latency       | p50, p95 and p99                   |
| Error rate    | Failed request percentage          |
| CPU/RAM       | Resource utilization               |
| Database      | Connection count and query latency |
| Redis         | Cache hit ratio                    |
| Queue         | Waiting jobs and processing time   |
| Judge         | Worker throughput                  |
| Observations  | Bottlenecks and findings           |

## Benchmark Comparison

We will compare the following configurations:

- [ ] Baseline system without caching.
- [ ] System with Redis caching.
- [ ] System with optimized database indexes.
- [ ] System with multiple API instances.
- [ ] System with multiple judge workers.
- [ ] Combined optimized system.

**Important:** All performance results must come from actual tests. We will never claim a benchmark that has not been measured.

---

# 16. Development Roadmap

## Week 1 — Foundation and Architecture

- [ ] Finalize project requirements.
- [ ] Finalize system architecture.
- [ ] Create GitHub repository.
- [ ] Set up frontend.
- [ ] Set up backend.
- [ ] Configure PostgreSQL.
- [ ] Design database schema.
- [ ] Implement authentication.
- [ ] Create initial problem APIs.
- [ ] Build a basic C++ execution prototype.

## Week 2 — Submission Pipeline

- [ ] Build problem listing and details UI.
- [ ] Integrate Monaco Editor.
- [ ] Implement submission API.
- [ ] Store submissions in PostgreSQL.
- [ ] Configure Redis.
- [ ] Configure BullMQ.
- [ ] Implement judge worker.
- [ ] Implement isolated code execution.
- [ ] Evaluate test cases.
- [ ] Display submission verdicts.
- [ ] Implement submission history.

**Milestone:** A user can submit C++ code and receive an automated verdict.

## Week 3 — Advanced Backend and System Design

- [ ] Implement Redis caching.
- [ ] Implement leaderboard.
- [ ] Implement database indexes.
- [ ] Analyze slow queries.
- [ ] Configure connection pooling.
- [ ] Run multiple API instances.
- [ ] Configure Nginx.
- [ ] Run multiple judge workers.
- [ ] Implement rate limiting.
- [ ] Implement worker failure handling.
- [ ] Configure Prometheus.
- [ ] Configure Grafana.

## Week 4 — Testing and Finalization

- [ ] Complete remaining UI functionality.
- [ ] Implement contests.
- [ ] Write unit tests.
- [ ] Write integration tests.
- [ ] Write k6 load-testing scripts.
- [ ] Test increasing traffic levels.
- [ ] Measure API latency.
- [ ] Measure database performance.
- [ ] Measure Redis cache hit ratio.
- [ ] Measure queue processing time.
- [ ] Measure judge throughput.
- [ ] Optimize identified bottlenecks.
- [ ] Prepare architecture documentation.
- [ ] Prepare final demonstration.
- [ ] Document scalability limitations and capacity estimates.

---

# 17. System Design Concepts

The following concepts will be learned and implemented throughout the project.

## Backend Fundamentals

- [ ] Client-server architecture.
- [ ] HTTP and HTTPS.
- [ ] REST APIs.
- [ ] Stateless APIs.
- [ ] Authentication and authorization.
- [ ] Synchronous vs asynchronous processing.

## Database Concepts

- [ ] Relational database design.
- [ ] Primary and foreign keys.
- [ ] Database normalization.
- [ ] Indexing.
- [ ] Transactions and ACID.
- [ ] Connection pooling.
- [ ] Query optimization.
- [ ] Read replicas.
- [ ] Database partitioning.

## Distributed Systems

- [ ] Caching.
- [ ] Cache invalidation.
- [ ] Message queues.
- [ ] Background workers.
- [ ] Horizontal scaling.
- [ ] Load balancing.
- [ ] Rate limiting.
- [ ] Backpressure.
- [ ] Fault tolerance.
- [ ] Idempotency.
- [ ] Eventual consistency.

## Infrastructure

- [ ] Docker and containers.
- [ ] Nginx.
- [ ] Reverse proxies.
- [ ] Monitoring.
- [ ] Logging.
- [ ] Load testing.
- [ ] Deployment.

---

# 18. Architecture Decisions

Use this section to document important technical decisions made during development.

| Decision                            | Reason                                       | Status  |
| ----------------------------------- | -------------------------------------------- | ------- |
| React + Vite                        | Frontend application and development tooling | Planned |
| Node.js + Express                   | Backend API development                      | Planned |
| PostgreSQL                          | Relational data and durable storage          | Planned |
| Redis                               | Caching and queue infrastructure             | Planned |
| BullMQ                              | Asynchronous job management                  | Planned |
| Separate judge workers              | Isolate resource-intensive code execution    | Planned |
| Docker-based initial sandbox        | Restricted execution environment             | Planned |
| Polling for initial verdict updates | Simpler initial implementation               | Planned |
| Nginx                               | Reverse proxy and load balancing             | Planned |

When an architectural decision changes, record:

1. Previous approach.
2. New approach.
3. Reason for the change.
4. Advantages and disadvantages.
5. Date of the decision.

---

# 19. Project Progress Tracker

Update this section regularly to get an overall picture of project progress.

| Milestone                      | Status      |
| ------------------------------ | ----------- |
| Initial project planning       | ✅ Completed |
| Requirements finalization      | ⬜ Pending   |
| Architecture design            | ⬜ Pending   |
| GitHub repository setup        | ⬜ Pending   |
| Frontend setup                 | ⬜ Pending   |
| Backend setup                  | ⬜ Pending   |
| Database setup                 | ⬜ Pending   |
| Authentication                 | ⬜ Pending   |
| Problem management             | ⬜ Pending   |
| Judge prototype                | ⬜ Pending   |
| Submission API                 | ⬜ Pending   |
| End-to-end submission pipeline | ⬜ Pending   |
| Redis and BullMQ               | ⬜ Pending   |
| Leaderboard and caching        | ⬜ Pending   |
| Scalability implementation     | ⬜ Pending   |
| Monitoring                     | ⬜ Pending   |
| Load testing                   | ⬜ Pending   |
| Benchmark analysis             | ⬜ Pending   |
| Final documentation            | ⬜ Pending   |

**Last Updated:** Initial README creation.

---

# 20. Documentation and Maintenance Rules

This README is the central project reference and progress tracker.

To keep it accurate:

1. Every completed task must be reflected in the README.
2. Update checkboxes only after implementation and verification.
3. Mark unfinished work as in progress.
4. Record important architectural changes.
5. Store actual test results and benchmark reports.
6. Document new environment variables in `.env.example`.
7. Update the folder structure when new modules are introduced.
8. Update API documentation whenever an endpoint changes.
9. Update setup instructions whenever installation or startup commands change.
10. Review project progress regularly.

## Definition of Project Completion

The project will be considered complete when:

- [ ] Users can register and log in.
- [ ] Users can browse programming problems.
- [ ] Users can write and submit C++17 code.
- [ ] Submissions are stored persistently.
- [ ] Code is executed in an isolated environment.
- [ ] The judge correctly evaluates test cases.
- [ ] Verdicts are displayed to users.
- [ ] Submission history works.
- [ ] Leaderboard works.
- [ ] Redis caching is implemented and measured.
- [ ] Background submission processing works.
- [ ] Multiple judge workers can process jobs.
- [ ] Database queries are optimized and benchmarked.
- [ ] Load testing is completed.
- [ ] Monitoring dashboards are available.
- [ ] Architecture and database documentation are complete.
- [ ] Performance results and limitations are documented.
- [ ] The complete architecture can be explained and demonstrated.

---

## Final Project Principle

**Build a working system first. Measure it. Identify bottlenecks. Improve its architecture.**

Our objective is not simply to claim that CodeArena can handle one million users.

Our objective is to understand, implement, measure, and demonstrate the engineering decisions required to scale an online judge.

---

# CodeArena

### Build. Submit. Scale.
