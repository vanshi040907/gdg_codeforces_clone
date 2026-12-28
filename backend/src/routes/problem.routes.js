
const router = require('express').Router();
const pool = require('../config/db');

// GET: Fetch all active problems.
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                slug,
                title,
                difficulty,
                time_limit_ms AS "timeLimitMs",
                memory_limit_mb AS "memoryLimitMb"
             FROM problems
             WHERE is_active = true
             ORDER BY id ASC`
        );

        return res.json({
            problems: result.rows
        });

    } catch (error) {
        console.error('Failed to fetch problems:', error.message);

        return res.status(500).json({
            error: 'Failed to fetch problems'
        });
    }
});

// GET: Fetch details of one problem.
router.get('/:id', async (req, res) => {

    // Convert the URL ID into a number.
    const problemId = Number(req.params.id);

    // Validate the problem ID.
    if (!Number.isSafeInteger(problemId) || problemId <= 0) {
        return res.status(400).json({
            error: 'Invalid problem ID'
        });
    }

    try {
        const result = await pool.query(
            `SELECT
                id,
                slug,
                title,
                statement,
                input_format AS "inputFormat",
                output_format AS "outputFormat",
                constraints,
                difficulty,
                time_limit_ms AS "timeLimitMs",
                memory_limit_mb AS "memoryLimitMb"
             FROM problems
             WHERE id = $1 AND is_active = true`,
            [problemId]
        );

        // Check whether the problem exists.
        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Problem not found'
            });
        }

        return res.json({
            problem: result.rows[0]
        });

    } catch (error) {
        console.error('Failed to fetch problem:', error.message);

        return res.status(500).json({
            error: 'Failed to fetch problem'
        });
    }
});


module.exports = router;
