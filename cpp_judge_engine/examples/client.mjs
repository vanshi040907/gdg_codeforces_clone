import fs from 'node:fs/promises';

const base = process.env.JUDGE_URL ?? 'http://127.0.0.1:4000';
const headers = { 'Content-Type': 'application/json' };
if (process.env.JUDGE_API_KEY) headers.Authorization = `Bearer ${process.env.JUDGE_API_KEY}`;

async function request(path, options = {}) {
  const response = await fetch(base + path, { headers, ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(`${response.status}: ${data.error ?? response.statusText}`);
  return data;
}

const body = await fs.readFile(new URL('./submission.json', import.meta.url), 'utf8');
const submitted = await request('/v1/submissions', { method: 'POST', body });
console.log('Submitted:', submitted.submissionId);
const deadline = Date.now() + 10 * 60_000;
while (Date.now() < deadline) {
  const result = await request(`/v1/submissions/${submitted.submissionId}`);
  console.log(result.status, `${result.passedTests}/${result.totalTests}`);
  if (result.status === 'COMPLETED') {
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.verdict === 'AC' ? 0 : 1;
    break;
  }
  await new Promise(resolve => setTimeout(resolve, 500));
}
if (Date.now() >= deadline) throw new Error('Polling deadline exceeded');
