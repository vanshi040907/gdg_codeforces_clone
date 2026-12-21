-- DANGER: deletes ALL CodeArena tables and data. Only for local development.
DROP VIEW  IF EXISTS global_leaderboard;
DROP TABLE IF EXISTS user_problem_stats, submission_results, submissions,
                     contest_participants, contest_problems, contests,
                     test_cases, problem_tags, tags, problems,
                     refresh_tokens, users CASCADE;
DROP FUNCTION IF EXISTS set_updated_at();