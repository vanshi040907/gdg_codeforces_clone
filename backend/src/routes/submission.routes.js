
const router = require('express').Router();
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const {
    waitForCompletion,
    saveJudgeResult
} = require('../services/judgePolling.service');

const JUDGE_URL = process.env.JUDGE_URL || 'http://127.0.0.1:4000';

// Mark a submission as an internal error and notify its owner.
async function markSubmissionAsInternalError(
    req,
    submissionId,
    userId,
    totalTests
) {
    await pool.query(
        `UPDATE submissions
         SET verdict = 'IE', judged_at = NOW()
         WHERE id = $1`,
        [submissionId]
    );

    const io = req.app.get('io');

    if (io) {
        io.to(`user:${userId}`).emit('submission:updated', {
            submissionId,
            verdict: 'IE',
            passedTests: 0,
            totalTests,
            timeMs: null
        });
    }
}

// GET: Fetch the logged-in user's submission history.
router.get('/', authenticate, async (req, res) => {
    const limit = Number(req.query.limit ?? 20);
    const offset = Number(req.query.offset ?? 0);

    if (
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > 100 ||
        !Number.isSafeInteger(offset) ||
        offset < 0
    ) {
        return res.status(400).json({
            error: 'Invalid pagination values'
        });
    }

    try {
        const result = await pool.query(
            `SELECT
                id,
                problem_id AS "problemId",
                language,
                verdict,
                time_ms AS "timeMs",
                memory_kb AS "memoryKb",
                passed_tests AS "passedTests",
                total_tests AS "totalTests",
                created_at AS "createdAt",
                judged_at AS "judgedAt"
             FROM submissions
             WHERE user_id = $1
             ORDER BY created_at DESC, id DESC
             LIMIT $2 OFFSET $3`,
            [req.user.id, limit, offset]
        );

        const countResult = await pool.query(
            `SELECT COUNT(*) AS total
             FROM submissions
             WHERE user_id = $1`,
            [req.user.id]
        );

        return res.json({
            submissions: result.rows,
            pagination: {
                limit,
                offset,
                total: Number(countResult.rows[0].total)
            }
        });

    } catch (error) {
        console.error(
            'Failed to fetch submission history:',
            error.message
        );

        return res.status(500).json({
            error: 'Failed to fetch submission history'
        });
    }
});

// GET: Fetch details of one submission.
router.get('/:id', authenticate, async (req, res) => {
    const submissionId = Number(req.params.id);

    if (!Number.isSafeInteger(submissionId) || submissionId <= 0) {
        return res.status(400).json({
            error: 'Invalid submission ID'
        });
    }

    try {
        const submissionResult = await pool.query(
            `SELECT
                id,
                problem_id AS "problemId",
                language,
                verdict,
                time_ms AS "timeMs",
                memory_kb AS "memoryKb",
                passed_tests AS "passedTests",
                total_tests AS "totalTests",
                compile_error AS "compileError",
                created_at AS "createdAt",
                judged_at AS "judgedAt"
             FROM submissions
             WHERE id = $1 AND user_id = $2`,
            [submissionId, req.user.id]
        );

        if (submissionResult.rows.length === 0) {
            return res.status(404).json({
                error: 'Submission not found'
            });
        }

        const testsResult = await pool.query(
            `SELECT
                tc.position AS "testNumber",
                sr.verdict,
                sr.time_ms AS "timeMs",
                sr.memory_kb AS "memoryKb"
             FROM submission_results sr
             JOIN test_cases tc ON tc.id = sr.test_case_id
             WHERE sr.submission_id = $1
             ORDER BY tc.position ASC`,

            [submissionId]
        );

        return res.json({
            submission: submissionResult.rows[0],
            tests: testsResult.rows
        });

    } catch (error) {
        console.error(
            'Failed to fetch submission details:',
            error.message
        );

        return res.status(500).json({
            error: 'Failed to fetch submission details'
        });
    }
});

// POST: Submit code for judging.
router.post('/', authenticate, async (req, res) => {
    const { problemId, sourceCode, contestId } = req.body || {};

    if (
        contestId !== undefined &&
        (!Number.isSafeInteger(contestId) || contestId <= 0)
    ) {
        return res.status(400).json({
            error: 'Invalid contest ID'
        });
    }

    if (!Number.isSafeInteger(problemId) || problemId <= 0) {
        return res.status(400).json({
            error: 'Invalid problem ID'
        });
    }

    if (typeof sourceCode !== 'string' || !sourceCode.trim()) {
        return res.status(400).json({
            error: 'Source code is required'
        });
    }

    if (Buffer.byteLength(sourceCode, 'utf8') > 64 * 1024) {
        return res.status(413).json({
            error: 'Source code is too large'
        });
    }

    const language = 'cpp17';

    // Keep track of the submission in case a later operation fails.
    let submission = null;
    let totalTests = 0;

    try {
        // Fetch the problem.
        const problemResult = await pool.query(
            `SELECT id, time_limit_ms, memory_limit_mb
             FROM problems
             WHERE id = $1 AND is_active = TRUE`,
            [problemId]
        );

        if (problemResult.rows.length === 0) {
            return res.status(404).json({
                error: 'Problem not found'
            });
        }

        const problem = problemResult.rows[0];

        // Validate contest access if this is a contest submission.
        if (contestId !== undefined) {
            const contestResult = await pool.query(
                `SELECT id, start_time, end_time
                 FROM contests
                 WHERE id = $1`,
                [contestId]
            );

            if (contestResult.rows.length === 0) {
                return res.status(404).json({
                    error: 'Contest not found'
                });
            }

            const contest = contestResult.rows[0];

            if (
                new Date() < new Date(contest.start_time) ||
                new Date() >= new Date(contest.end_time)
            ) {
                return res.status(400).json({
                    error: 'Contest is not currently ongoing'
                });
            }

            const accessResult = await pool.query(
                `SELECT 1
                 FROM contest_problems cp
                 JOIN contest_participants participant
                   ON participant.contest_id = cp.contest_id
                 WHERE cp.contest_id = $1
                   AND cp.problem_id = $2
                   AND participant.user_id = $3`,
                [contestId, problemId, req.user.id]
            );

            if (accessResult.rows.length === 0) {
                return res.status(403).json({
                    error: 'You are not registered for this contest or this problem does not belong to it'
                });
            }
        }

        // Fetch test cases.
        const testCasesResult = await pool.query(
            `SELECT id, input, expected_output
             FROM test_cases
             WHERE problem_id = $1
             ORDER BY position ASC`,
            [problemId]
        );

        if (testCasesResult.rows.length === 0) {
            return res.status(500).json({
                error: 'No test cases configured for this problem'
            });
        }

        const testCases = testCasesResult.rows.map((test) => ({
            id: test.id,
            input: test.input,
            expectedOutput: test.expected_output
        }));

        totalTests = testCases.length;

        // Create the submission in PostgreSQL as PENDING.
        const submissionResult = await pool.query(
            `INSERT INTO submissions
                (user_id, problem_id, contest_id, language,
                 source_code, verdict, total_tests)
             VALUES ($1, $2, $3, $4, $5, 'PENDING', $6)
             RETURNING id, verdict, created_at`,
            [
                req.user.id,
                problemId,
                contestId ?? null,
                language,
                sourceCode,
                totalTests
            ]
        );

        submission = submissionResult.rows[0];

        // Send the code to the Judge Engine.
        const judgeResponse = await fetch(
            `${JUDGE_URL}/v1/submissions`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    language,
                    sourceCode,
                    testCases: testCases.map(
                        ({ input, expectedOutput }) => ({
                            input,
                            expectedOutput
                        })
                    ),
                    timeLimitMs: problem.time_limit_ms,
                    memoryLimitMb: problem.memory_limit_mb
                })
            }
        );

        // Handle an unsuccessful Judge Engine response.
        if (!judgeResponse.ok) {
            await markSubmissionAsInternalError(
                req,
                submission.id,
                req.user.id,
                totalTests
            );

            return res.status(502).json({
                error: 'Judge Engine rejected the submission'
            });
        }

        // Read the Judge Engine response.
        const judgeJob = await judgeResponse.json();

        if (!judgeJob.submissionId) {
            await markSubmissionAsInternalError(
                req,
                submission.id,
                req.user.id,
                totalTests
            );

            return res.status(502).json({
                error: 'Invalid response from Judge Engine'
            });
        }

        // Store the Judge Engine's submission ID.
        await pool.query(
            `UPDATE submissions
             SET judge_submission_id = $1
             WHERE id = $2`,
            [judgeJob.submissionId, submission.id]
        );

        // Wait for judging to finish without blocking the API response.
        waitForCompletion(judgeJob.submissionId)
            .then(async (result) => {
                // Save the final result in PostgreSQL first.
                await saveJudgeResult(
                    submission.id,
                    problemId,
                    result
                );

                // Notify only the user who made this submission.
                const io = req.app.get('io');

                               if (io) {
                    // Notify the user who made this submission.
                    io.to(`user:${req.user.id}`).emit(
                        'submission:updated',
                        {
                            submissionId: submission.id,
                            verdict: result.verdict,
                            passedTests: result.passedTests ?? 0,
                            totalTests: result.totalTests ?? totalTests,
                            timeMs: result.maxTimeMs ?? null
                        }
                    );

                    // Notify registered participants that contest
                    // leaderboard data may have changed.
                    if (contestId) {
                        io.to(`contest:${contestId}`).emit(
                            'leaderboard:updated',
                            { contestId }
                        );
                    }
                }
            })
            .catch(async (error) => {
                console.error(
                    'Judge polling failed:',
                    error.message
                );

                try {
                    await markSubmissionAsInternalError(
                        req,
                        submission.id,
                        req.user.id,
                        totalTests
                    );
                } catch (dbError) {
                    console.error(
                        'Failed to update submission after polling error:',
                        dbError.message
                    );
                }
            });

        // Return immediately; judging continues in the background.
        return res.status(202).json({
            submissionId: submission.id,
            verdict: 'PENDING',
            judgeStatus: judgeJob.status,
            createdAt: submission.created_at
        });

    } catch (error) {
        console.error('Submission processing failed:', error.message);

        // If the submission was already created, do not leave it PENDING.
        if (submission) {
            try {
                await markSubmissionAsInternalError(
                    req,
                    submission.id,
                    req.user.id,
                    totalTests
                );
            } catch (dbError) {
                console.error(
                    'Failed to mark submission as IE:',
                    dbError.message
                );
            }

            return res.status(502).json({
                error: 'Submission could not be processed by the Judge Engine',
                submissionId: submission.id
            });
        }

        return res.status(500).json({
            error: 'Failed to process submission'
        });
    }
});

module.exports = router;
