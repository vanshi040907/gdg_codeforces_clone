
const router = require('express').Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                c.id,
                c.title,
                c.description,
                c.start_time AS "startTime",
                c.end_time AS "endTime",
                CASE
                    WHEN NOW() < c.start_time THEN 'UPCOMING'
                    WHEN NOW() >= c.start_time AND NOW() < c.end_time THEN 'ONGOING'
                    ELSE 'ENDED'
                END AS status,
                COUNT(cp.user_id)::INT AS "participantCount"
             FROM contests c
             LEFT JOIN contest_participants cp
                ON cp.contest_id = c.id
             GROUP BY c.id
             ORDER BY c.start_time ASC`
        );

        return res.json({
            contests: result.rows
        });

    } catch (error) {
        console.error('Failed to fetch contests:', error.message);

        return res.status(500).json({
            error: 'Failed to fetch contests'
        });
    }
});

router.get('/:id', async (req, res) => {

    const contestId = Number(req.params.id);

    // Validate contest ID.
    if (!Number.isSafeInteger(contestId) || contestId <= 0) {
        return res.status(400).json({
            error: 'Invalid contest ID'
        });
    }

    try {
        // Fetch contest information.
        const contestResult = await pool.query(
            `SELECT
                id,
                title,
                description,
                start_time AS "startTime",
                end_time AS "endTime",
                CASE
                    WHEN NOW() < start_time THEN 'UPCOMING'
                    WHEN NOW() >= start_time AND NOW() < end_time THEN 'ONGOING'
                    ELSE 'ENDED'
                END AS status
             FROM contests
             WHERE id = $1`,
            [contestId]
        );

        // Check whether the contest exists.
        if (contestResult.rows.length === 0) {
            return res.status(404).json({
                error: 'Contest not found'
            });
        }

        // Fetch all problems in this contest.
        const problemsResult = await pool.query(
            `SELECT
                p.id,
                p.slug,
                p.title,
                p.difficulty,
                cp.label,
                cp.points
             FROM contest_problems cp
             JOIN problems p ON p.id = cp.problem_id
             WHERE cp.contest_id = $1
             ORDER BY cp.label ASC`,
            [contestId]
        );

        // Count registered participants.
        const participantsResult = await pool.query(
            `SELECT COUNT(*)::INT AS count
             FROM contest_participants
             WHERE contest_id = $1`,
            [contestId]
        );

        return res.json({
            contest: {
                ...contestResult.rows[0],
                problems: problemsResult.rows,
                participantCount: participantsResult.rows[0].count
            }
        });

    } catch (error) {
        console.error('Failed to fetch contest:', error.message);

        return res.status(500).json({
            error: 'Failed to fetch contest'
        });
    }
});

const { authenticate } = require('../middleware/auth');

// Register a logged-in user for a contest.
router.post('/:id/register', authenticate, async (req, res) => {

    const contestId = Number(req.params.id);

    if (!Number.isSafeInteger(contestId) || contestId <= 0) {
        return res.status(400).json({
            error: 'Invalid contest ID'
        });
    }

    try {
        // Check whether the contest exists.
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

        // Registration is allowed only before the contest starts.
        if (new Date(contest.start_time) <= new Date()) {
            return res.status(400).json({
                error: 'Registration is closed'
            });
        }

        // Register the user.
        const result = await pool.query(
            `INSERT INTO contest_participants (contest_id, user_id)
             VALUES ($1, $2)
             ON CONFLICT (contest_id, user_id) DO NOTHING
             RETURNING contest_id, user_id, registered_at`,
            [contestId, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(409).json({
                error: 'Already registered for this contest'
            });
        }

        return res.status(201).json({
            message: 'Successfully registered for contest',
            participant: result.rows[0]
        });

    } catch (error) {
        console.error('Contest registration failed:', error.message);

        return res.status(500).json({
            error: 'Failed to register for contest'
        });
    }
});
// Get contest leaderboard.
// Get contest leaderboard.
router.get('/:id/leaderboard', async (req, res) => {

    const contestId = Number(req.params.id);

    if (!Number.isSafeInteger(contestId) || contestId <= 0) {
        return res.status(400).json({
            error: 'Invalid contest ID'
        });
    }

    try {
        const contestResult = await pool.query(
            `SELECT id, start_time
             FROM contests
             WHERE id = $1`,
            [contestId]
        );

        if (contestResult.rows.length === 0) {
            return res.status(404).json({
                error: 'Contest not found'
            });
        }

        const result = await pool.query(
            `WITH first_accepts AS (
                SELECT
                    participant.user_id,
                    cp.problem_id,
                    cp.points,
                    MIN(s.created_at) FILTER (
                        WHERE s.verdict = 'AC'
                    ) AS accepted_at
                FROM contest_participants participant
                JOIN contest_problems cp
                    ON cp.contest_id = participant.contest_id
                LEFT JOIN submissions s
                    ON s.contest_id = cp.contest_id
                    AND s.user_id = participant.user_id
                    AND s.problem_id = cp.problem_id
                WHERE participant.contest_id = $1
                GROUP BY
                    participant.user_id,
                    cp.problem_id,
                    cp.points
            ),

            problem_scores AS (
                SELECT
                    fa.user_id,
                    fa.points,
                    fa.accepted_at,
                    COUNT(s.id)::INT AS wrong_attempts
                FROM first_accepts fa
                LEFT JOIN submissions s
                    ON s.contest_id = $1
                    AND s.user_id = fa.user_id
                    AND s.problem_id = fa.problem_id
                    AND s.verdict = 'WA'
                    AND s.created_at < fa.accepted_at
                GROUP BY
                    fa.user_id,
                    fa.problem_id,
                    fa.points,
                    fa.accepted_at
            ),

            participant_scores AS (
                SELECT
                    ps.user_id,
                    SUM(
                        CASE
                            WHEN ps.accepted_at IS NOT NULL
                            THEN ps.points
                            ELSE 0
                        END
                    )::INT AS score,

                    COUNT(*) FILTER (
                        WHERE ps.accepted_at IS NOT NULL
                    )::INT AS solved,

                    SUM(
                        CASE
                            WHEN ps.accepted_at IS NOT NULL
                            THEN
                                FLOOR(
                                    EXTRACT(EPOCH FROM (
                                        ps.accepted_at - c.start_time
                                    )) / 60
                                )::INT + 20 * ps.wrong_attempts
                            ELSE 0
                        END
                    )::INT AS penalty_minutes

                FROM problem_scores ps
                CROSS JOIN contests c
                WHERE c.id = $1
                GROUP BY ps.user_id
            )

            SELECT
                RANK() OVER (
                    ORDER BY
                        COALESCE(ps.score, 0) DESC,
                        COALESCE(ps.penalty_minutes, 0) ASC
                ) AS rank,

                u.id AS "userId",
                u.username,
                COALESCE(ps.score, 0)::INT AS score,
                COALESCE(ps.solved, 0)::INT AS solved,
                COALESCE(ps.penalty_minutes, 0)::INT AS "penaltyMinutes"

            FROM contest_participants participant
            JOIN users u
                ON u.id = participant.user_id
            LEFT JOIN participant_scores ps
                ON ps.user_id = participant.user_id
            WHERE participant.contest_id = $1

            ORDER BY
                score DESC,
                "penaltyMinutes" ASC,
                u.username ASC`,
            [contestId]
        );

        return res.json({
            contestId,
            leaderboard: result.rows
        });

    } catch (error) {
        console.error('Failed to fetch leaderboard:', error.message);

        return res.status(500).json({
            error: 'Failed to fetch leaderboard'
        });
    }
});
module.exports = router;