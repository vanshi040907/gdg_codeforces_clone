ALTER TABLE submission_results
DROP CONSTRAINT submission_results_verdict_check;

ALTER TABLE submission_results
ADD CONSTRAINT submission_results_verdict_check
CHECK (
    verdict IN (
        'AC',
        'WA',
        'TLE',
        'MLE',
        'RE',
        'OLE'
    )
);