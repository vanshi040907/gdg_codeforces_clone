
import { randomUUID } from 'node:crypto';
import { HttpError } from '../utils/errors.js';
import { Verdict } from '../judge/verdicts.js';

export class SubmissionQueue {

  constructor(config, judge) {
    this.config = config;
    this.judge = judge;

    this.jobs = new Map();
    this.waiting = [];

    this.active = 0;
    this.accepting = true;
  }

  // Remove old completed submissions
  prune() {
    const now = Date.now();
    const finished = [];

    for (const [id, job] of this.jobs) {

      if (job.record.status === 'COMPLETED') {

        const age = now - job.finishedAt;

        if (age >= this.config.resultTtlMs) {
          this.jobs.delete(id);
        } else {
          finished.push([id, job]);
        }
      }
    }

    // Sort completed jobs from oldest to newest
    finished.sort((a, b) => {
      return a[1].finishedAt - b[1].finishedAt;
    });

    // Remove excess completed jobs
    while (finished.length > this.config.maxResults) {
      const oldestJob = finished.shift();
      const oldestId = oldestJob[0];

      this.jobs.delete(oldestId);
    }
  }

  // Accept a new submission
  submit(submission) {

    if (!this.accepting) {
      throw new HttpError(503, 'Judge is shutting down');
    }

    this.prune();

    const queueFull =
      this.waiting.length >= this.config.maxQueued;

    const workersBusy =
      this.active >= this.config.concurrency;

    if (queueFull && workersBusy) {
      throw new HttpError(
        429,
        'Submission queue is full; retry later'
      );
    }

    const id = randomUUID();
    const now = new Date().toISOString();

    const record = {
      submissionId: id,
      status: 'QUEUED',
      createdAt: now,
      updatedAt: now,
      totalTests: submission.testCases.length,
      passedTests: 0
    };

    const job = {
      record: record,
      submission: submission
    };

    this.jobs.set(id, job);
    this.waiting.push(id);

    // Save a copy before processing begins
    const response = { ...record };

    this.drain();

    return response;
  }

  // Retrieve a submission's current status
  get(id) {
    this.prune();

    const job = this.jobs.get(id);

    if (!job) {
      return null;
    }

    return structuredClone(job.record);
  }

  // Update a submission's record
  update(job, patch) {

    Object.assign(job.record, patch);

    job.record.updatedAt = new Date().toISOString();
  }

  // Start waiting jobs whenever workers are available
  drain() {

    while (
      this.active < this.config.concurrency &&
      this.waiting.length > 0
    ) {

      const id = this.waiting.shift();
      const job = this.jobs.get(id);

      if (job) {
        this.active++;

        // Start processing without waiting for completion
        void this.process(job);
      }
    }
  }

  // Compile and execute a submission
  async process(job) {

    try {

      this.update(job, {
        status: 'COMPILING'
      });

      // Update progress whenever the judge reports it
      const onProgress = (progress) => {
        this.update(job, progress);
      };

      const result = await this.judge.judge(
        job.submission,
        onProgress
      );

      this.update(job, {
        ...result,
        status: 'COMPLETED'
      });

    } catch (error) {

      console.error('[queue] worker failure:', error);

      this.update(job, {
        status: 'COMPLETED',
        verdict: Verdict.IE,
        message: 'Judge infrastructure failed; retry later.'
      });

    } finally {

      // Remove submitted code and hidden test cases
      delete job.submission;

      job.finishedAt = Date.now();

      this.active--;

      this.prune();

      // Process the next waiting submission
      this.drain();
    }
  }

  // Return current queue statistics
  stats() {

    return {
      active: this.active,
      queued: this.waiting.length,
      concurrency: this.config.concurrency
    };
  }

  // Stop accepting submissions and finish existing jobs
  async close() {

    this.accepting = false;

    while (this.active > 0 || this.waiting.length > 0) {

      await new Promise((resolve) => {
        setTimeout(resolve, 100);
      });
    }
  }
}
