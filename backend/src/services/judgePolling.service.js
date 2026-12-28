const pool = require('../config/db');

const JUDGE_URL = process.env.JUDGE_URL || 'http://127.0.0.1:4000';

async function pollJudge(submissionId) {
    const response = await fetch(
        `${JUDGE_URL}/v1/submissions/${submissionId}`
    );

    if (!response.ok) {
        throw new Error('Failed to fetch Judge Engine result');
    }

    const result = await response.json();

    return result;
}
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
async function waitForCompletion(judgeSubmissionId) {
    for (let attempt = 0; attempt < 120; attempt++) {

        const result = await pollJudge(judgeSubmissionId);

        if (result.status === 'COMPLETED') {
            return result;
        }

        if (!['QUEUED', 'COMPILING', 'RUNNING'].includes(result.status)) {
            throw new Error('Unknown Judge Engine status');
        }

        await delay(1000);
    }

    throw new Error('Judge Engine timed out');
}
async function saveJudgeResult(submissionId, problemId, result) {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const testCasesResult = await client.query(
            `SELECT id
             FROM test_cases
             WHERE problem_id = $1
             ORDER BY position ASC`,
            [problemId]
        );

        const testCases = testCasesResult.rows;
        if (result.tests && result.tests.length > 0) {
    for (const test of result.tests) {
        const testCase = testCases[test.testNumber - 1];

        if (!testCase) {
            throw new Error('Invalid test number from Judge Engine');
        }

        if (['AC', 'WA', 'TLE', 'MLE', 'RE', 'OLE'].includes(test.verdict)) {
            await client.query(
                `INSERT INTO submission_results
                 (submission_id, test_case_id, verdict, time_ms)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT (submission_id, test_case_id)
                 DO UPDATE SET
                    verdict = EXCLUDED.verdict,
                    time_ms = EXCLUDED.time_ms`,
                [
                    submissionId,
                    testCase.id,
                    test.verdict,
                    test.timeMs ?? null
                ]
            );

        }

    }
}

        console.log('Test cases loaded:', testCases.length);
        await client.query(
    `UPDATE submissions
     SET verdict = $1,
         time_ms = $2,
         passed_tests = $3,
         total_tests = $4,
         compile_error = $5,
         judged_at = NOW()
     WHERE id = $6`,
    [
        result.verdict,
        result.maxTimeMs ?? null,
        result.passedTests ?? 0,
        result.totalTests ?? testCases.length,
        result.message ?? null,
        submissionId
    ]
);
  await client.query('COMMIT');

    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}
module.exports = {
    waitForCompletion,
    saveJudgeResult
};