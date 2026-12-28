ALTER TABLE submissions
DROP CONSTRAINT submissions_verdict_check;

ALTER TABLE submissions
ADD CONSTRAINT submissions_verdict_check
CHECK (
    verdict IN (
        'PENDING',
        'RUNNING',
        'AC',
        'WA',
        'TLE',
        'MLE',
        'CE',
        'RE',
        'IE',
        'OLE'
    )
);