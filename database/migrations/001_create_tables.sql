-- =====================================================================
-- CodeArena: 001_create_tables.sql
-- Creates all tables, constraints and one leaderboard view.
-- Run once on an EMPTY database named `codearena`.
-- =====================================================================

BEGIN;

-- Auto-update `updated_at` on every UPDATE (used by a few tables below)
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- 1. USERS
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username       VARCHAR(30)  NOT NULL,
  email          VARCHAR(255) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,              -- bcrypt/argon2 hash, never plain text
  role           VARCHAR(10)  NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  full_name      VARCHAR(100),
  bio            TEXT,
  country        VARCHAR(60),
  avatar_url     VARCHAR(500),
  rating         INT          NOT NULL DEFAULT 0,    -- global rating / score
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE, -- soft-ban / disable account
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
-- case-insensitive uniqueness ("Vanshi" and "vanshi" are the same user)
CREATE UNIQUE INDEX users_username_lower_uq ON users (LOWER(username));
CREATE UNIQUE INDEX users_email_lower_uq    ON users (LOWER(email));

CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------
-- 2. REFRESH TOKENS  (store only the HASH of the token)
-- ---------------------------------------------------------------------
CREATE TABLE refresh_tokens (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  VARCHAR(255) NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ  NOT NULL,
  revoked_at  TIMESTAMPTZ,                           -- set on logout / rotation
  user_agent  VARCHAR(255),
  ip_address  VARCHAR(45),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- 3. PROBLEMS, TAGS
-- ---------------------------------------------------------------------
CREATE TABLE problems (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug            VARCHAR(100) NOT NULL UNIQUE,      -- url friendly: "two-sum"
  title           VARCHAR(200) NOT NULL,
  statement       TEXT         NOT NULL,
  input_format    TEXT,
  output_format   TEXT,
  constraints     TEXT,
  difficulty      VARCHAR(10)  NOT NULL DEFAULT 'easy' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  time_limit_ms   INT          NOT NULL DEFAULT 1000 CHECK (time_limit_ms > 0),
  memory_limit_mb INT          NOT NULL DEFAULT 256  CHECK (memory_limit_mb > 0),
  is_active       BOOLEAN      NOT NULL DEFAULT TRUE, -- admin "disable" instead of delete
  created_by      BIGINT       REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_problems_updated_at BEFORE UPDATE ON problems
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE tags (
  id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  VARCHAR(50) NOT NULL UNIQUE                  -- "dp", "greedy", "math"
);

CREATE TABLE problem_tags (                          -- many-to-many
  problem_id BIGINT NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  tag_id     BIGINT NOT NULL REFERENCES tags(id)     ON DELETE CASCADE,
  PRIMARY KEY (problem_id, tag_id)
);

-- ---------------------------------------------------------------------
-- 4. TEST CASES (is_sample = shown to users, others are hidden)
-- ---------------------------------------------------------------------
CREATE TABLE test_cases (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  problem_id       BIGINT  NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  position         INT     NOT NULL DEFAULT 1,       -- run order
  input            TEXT    NOT NULL,
  expected_output  TEXT    NOT NULL,
  is_sample        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (problem_id, position)
);

-- ---------------------------------------------------------------------
-- 5. CONTESTS
-- ---------------------------------------------------------------------
CREATE TABLE contests (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title       VARCHAR(200) NOT NULL,
  description TEXT,
  start_time  TIMESTAMPTZ  NOT NULL,
  end_time    TIMESTAMPTZ  NOT NULL,
  created_by  BIGINT       REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CHECK (end_time > start_time)
);

CREATE TRIGGER trg_contests_updated_at BEFORE UPDATE ON contests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE contest_problems (
  contest_id  BIGINT      NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  problem_id  BIGINT      NOT NULL REFERENCES problems(id) ON DELETE RESTRICT,
  label       VARCHAR(5)  NOT NULL,                  -- "A", "B", "C"...
  points      INT         NOT NULL DEFAULT 100,
  PRIMARY KEY (contest_id, problem_id),
  UNIQUE (contest_id, label)
);

CREATE TABLE contest_participants (
  contest_id         BIGINT NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  user_id            BIGINT NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
  score              INT    NOT NULL DEFAULT 0,
  penalty_minutes    INT    NOT NULL DEFAULT 0,      -- tie-breaker for standings
  registered_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (contest_id, user_id)
);

-- ---------------------------------------------------------------------
-- 6. SUBMISSIONS
--    contest_id is NULL for normal practice submissions, so a separate
--    `contest_submissions` table is not needed.
-- ---------------------------------------------------------------------
CREATE TABLE submissions (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id           BIGINT      NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
  problem_id        BIGINT      NOT NULL REFERENCES problems(id) ON DELETE RESTRICT,
  contest_id        BIGINT      REFERENCES contests(id) ON DELETE SET NULL,
  language          VARCHAR(20) NOT NULL DEFAULT 'cpp17',
  source_code       TEXT        NOT NULL,
  verdict           VARCHAR(10) NOT NULL DEFAULT 'PENDING'
                    CHECK (verdict IN ('PENDING','RUNNING','AC','WA','TLE','MLE','CE','RE','IE')),
                    -- IE = internal error (judge crashed, not the user's fault)
  time_ms           INT,                             -- max time over all tests
  memory_kb         INT,                             -- max memory over all tests
  passed_tests      INT         NOT NULL DEFAULT 0,
  total_tests       INT         NOT NULL DEFAULT 0,
  compile_error     TEXT,                            -- compiler output when verdict = CE
  judged_at         TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE submission_results (                    -- one row per test case
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  submission_id  BIGINT      NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  test_case_id   BIGINT      NOT NULL REFERENCES test_cases(id)  ON DELETE CASCADE,
  verdict        VARCHAR(10) NOT NULL CHECK (verdict IN ('AC','WA','TLE','MLE','RE')),
  time_ms        INT,
  memory_kb      INT,
  UNIQUE (submission_id, test_case_id)
);

-- ---------------------------------------------------------------------
-- 7. USER PROBLEM STATS  (solved/unsolved + attempts per user per problem)
-- ---------------------------------------------------------------------
CREATE TABLE user_problem_stats (
  user_id             BIGINT  NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
  problem_id          BIGINT  NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  attempts            INT     NOT NULL DEFAULT 0,
  solved              BOOLEAN NOT NULL DEFAULT FALSE,
  first_solved_at     TIMESTAMPTZ,
  best_time_ms        INT,
  last_submission_id  BIGINT  REFERENCES submissions(id) ON DELETE SET NULL,
  PRIMARY KEY (user_id, problem_id)
);

-- ---------------------------------------------------------------------
-- 8. GLOBAL LEADERBOARD VIEW  (cache this in Redis later)
-- ---------------------------------------------------------------------
CREATE VIEW global_leaderboard AS
SELECT u.id AS user_id,
       u.username,
       u.rating,
       COUNT(*) FILTER (WHERE s.solved) AS solved_count
FROM users u
LEFT JOIN user_problem_stats s ON s.user_id = u.id
WHERE u.is_active AND u.role = 'user'
GROUP BY u.id, u.username, u.rating;

COMMIT;