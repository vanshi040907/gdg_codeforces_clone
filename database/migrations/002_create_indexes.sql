-- =====================================================================
-- CodeArena: 002_create_indexes.sql
-- Indexes for the queries the APIs will run most often.
-- (PK / UNIQUE columns are already indexed automatically.)
-- =====================================================================

BEGIN;

-- Problem search by name: GET /api/problems?search=...
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_problems_title_trgm  ON problems USING gin (title gin_trgm_ops);
-- Problem list filters
CREATE INDEX idx_problems_difficulty  ON problems (difficulty) WHERE is_active;
-- Filter by tag: need problems for a tag (PK already covers problem -> tags)
CREATE INDEX idx_problem_tags_tag     ON problem_tags (tag_id);

-- Judge fetches test cases of a problem in order (UNIQUE problem_id, position covers it)

-- Submission history: GET /api/users/:id/submissions (newest first)
CREATE INDEX idx_submissions_user_created    ON submissions (user_id, created_at DESC);
-- History filtered by problem / verdict
CREATE INDEX idx_submissions_user_problem    ON submissions (user_id, problem_id, created_at DESC);
CREATE INDEX idx_submissions_user_verdict    ON submissions (user_id, verdict);
-- All submissions for a problem
CREATE INDEX idx_submissions_problem         ON submissions (problem_id);
-- Contest standings
CREATE INDEX idx_submissions_contest         ON submissions (contest_id, user_id) WHERE contest_id IS NOT NULL;
-- Recovering stuck jobs after a worker crash (small partial index)
CREATE INDEX idx_submissions_unfinished      ON submissions (created_at) WHERE verdict IN ('PENDING','RUNNING');

-- Per-test results of a submission (UNIQUE submission_id, test_case_id covers it)

-- Contests list / upcoming / running
CREATE INDEX idx_contests_start_end          ON contests (start_time, end_time);
-- "Contests I joined"
CREATE INDEX idx_contest_participants_user   ON contest_participants (user_id);
-- Standings order
CREATE INDEX idx_contest_participants_rank   ON contest_participants (contest_id, score DESC, penalty_minutes ASC);

-- Global leaderboard
CREATE INDEX idx_users_rating                ON users (rating DESC) WHERE is_active;
-- "Solved problems of user" / solved count per problem
CREATE INDEX idx_ups_user_solved             ON user_problem_stats (user_id) WHERE solved;
CREATE INDEX idx_ups_problem_solved          ON user_problem_stats (problem_id) WHERE solved;

-- Cleaning expired / looking up a user's tokens
CREATE INDEX idx_refresh_tokens_user         ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_tokens_expires      ON refresh_tokens (expires_at);

COMMIT;