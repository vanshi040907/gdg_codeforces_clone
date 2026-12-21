-- =====================================================================
-- CodeArena: 001_sample_data.sql  (DEV ONLY - sample data for testing)
-- All sample users have the password:  Password@123
-- =====================================================================

BEGIN;

INSERT INTO users (username, email, password_hash, role, full_name, country, rating) VALUES
  ('admin',  'admin@codearena.dev',  '$2b$10$VunrCS1kaCD3LK5nVjtpa.nfwlAlqC0UULxa7UAAZnWF89YPrLyoC', 'admin', 'Admin User', 'India', 0),
  ('alice',  'alice@codearena.dev',  '$2b$10$VunrCS1kaCD3LK5nVjtpa.nfwlAlqC0UULxa7UAAZnWF89YPrLyoC', 'user',  'Alice',      'India', 1200),
  ('bob',    'bob@codearena.dev',    '$2b$10$VunrCS1kaCD3LK5nVjtpa.nfwlAlqC0UULxa7UAAZnWF89YPrLyoC', 'user',  'Bob',        'India', 1100);

INSERT INTO tags (name) VALUES ('math'), ('implementation'), ('arrays'), ('greedy');

INSERT INTO problems (slug, title, statement, input_format, output_format, constraints, difficulty, time_limit_ms, memory_limit_mb, created_by)
SELECT v.slug, v.title, v.statement, v.input_format, v.output_format, v.constraints, v.difficulty, 1000, 256, u.id
FROM (VALUES
  ('a-plus-b',   'A + B',        'Given two integers A and B, print their sum.',
   'One line with two integers A and B.', 'Print A + B.', '-10^9 <= A, B <= 10^9', 'easy'),
  ('even-or-odd','Even or Odd',  'Given an integer N, print EVEN if it is even, otherwise ODD.',
   'One integer N.', 'Print EVEN or ODD.', '1 <= N <= 10^9', 'easy'),
  ('max-element','Maximum Element','Given an array of N integers, print the largest one.',
   'First line N, second line N integers.', 'Print the maximum element.', '1 <= N <= 10^5', 'medium')
) AS v(slug, title, statement, input_format, output_format, constraints, difficulty)
CROSS JOIN (SELECT id FROM users WHERE username = 'admin') u;

INSERT INTO problem_tags (problem_id, tag_id)
SELECT p.id, t.id FROM problems p JOIN tags t ON
     (p.slug = 'a-plus-b'    AND t.name IN ('math'))
  OR (p.slug = 'even-or-odd' AND t.name IN ('math','implementation'))
  OR (p.slug = 'max-element' AND t.name IN ('arrays'));

INSERT INTO test_cases (problem_id, position, input, expected_output, is_sample)
SELECT p.id, v.pos, v.inp, v.outp, v.sample
FROM (VALUES
  ('a-plus-b',    1, E'2 3\n',           E'5\n',    TRUE),
  ('a-plus-b',    2, E'-5 5\n',          E'0\n',    FALSE),
  ('a-plus-b',    3, E'1000000000 1000000000\n', E'2000000000\n', FALSE),
  ('even-or-odd', 1, E'4\n',             E'EVEN\n', TRUE),
  ('even-or-odd', 2, E'7\n',             E'ODD\n',  FALSE),
  ('max-element', 1, E'5\n1 9 3 7 2\n',  E'9\n',    TRUE),
  ('max-element', 2, E'1\n-4\n',         E'-4\n',   FALSE)
) AS v(slug, pos, inp, outp, sample)
JOIN problems p ON p.slug = v.slug;

-- One upcoming contest with two problems and two registered users
INSERT INTO contests (title, description, start_time, end_time, created_by)
SELECT 'Warm-up Round #1', 'First practice contest', NOW() + INTERVAL '1 day', NOW() + INTERVAL '1 day 2 hours', id
FROM users WHERE username = 'admin';

INSERT INTO contest_problems (contest_id, problem_id, label, points)
SELECT c.id, p.id, v.label, v.points
FROM (VALUES ('a-plus-b','A',100), ('max-element','B',200)) AS v(slug,label,points)
JOIN problems p ON p.slug = v.slug
CROSS JOIN (SELECT id FROM contests WHERE title = 'Warm-up Round #1') c;

INSERT INTO contest_participants (contest_id, user_id)
SELECT c.id, u.id FROM contests c, users u
WHERE c.title = 'Warm-up Round #1' AND u.username IN ('alice','bob');

-- Sample submissions: alice solved a-plus-b (after one WA), bob got WA
INSERT INTO submissions (user_id, problem_id, language, source_code, verdict, time_ms, memory_kb, passed_tests, total_tests, judged_at)
SELECT u.id, p.id, 'cpp17', v.code, v.verdict, v.t, v.m, v.passed, 3, NOW()
FROM (VALUES
  ('alice','a-plus-b','int main(){return 0;}',                                         'WA', 2, 1200, 1),
  ('alice','a-plus-b','#include <iostream>\nint main(){long long a,b;std::cin>>a>>b;std::cout<<a+b;}', 'AC', 3, 1300, 3),
  ('bob',  'a-plus-b','#include <iostream>\nint main(){int a,b;std::cin>>a>>b;std::cout<<a+b;}',       'WA', 3, 1300, 2)
) AS v(uname, slug, code, verdict, t, m, passed)
JOIN users u ON u.username = v.uname
JOIN problems p ON p.slug = v.slug;

INSERT INTO user_problem_stats (user_id, problem_id, attempts, solved, first_solved_at, best_time_ms)
SELECT u.id, p.id, v.attempts, v.solved, CASE WHEN v.solved THEN NOW() END, CASE WHEN v.solved THEN 3 END
FROM (VALUES ('alice','a-plus-b',2,TRUE), ('bob','a-plus-b',1,FALSE)) AS v(uname, slug, attempts, solved)
JOIN users u ON u.username = v.uname
JOIN problems p ON p.slug = v.slug;

COMMIT;