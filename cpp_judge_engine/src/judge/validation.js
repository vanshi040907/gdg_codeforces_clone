import { HttpError } from '../utils/errors.js';

function requireString(value, name, maxBytes, allowEmpty = true) {
  if (typeof value !== 'string' || (!allowEmpty && !value.trim())) {
    throw new HttpError(400, `${name} must be ${allowEmpty ? 'a' : 'a nonempty'} string`);
  }
  if (Buffer.byteLength(value, 'utf8') > maxBytes) {
    throw new HttpError(400, `${name} exceeds ${maxBytes} bytes`);
  }
  return value;
}

function limit(value, fallback, min, max, name) {
  const resolved = value === undefined ? fallback : value;
  if (!Number.isInteger(resolved) || resolved < min || resolved > max) {
    throw new HttpError(400, `${name} must be an integer between ${min} and ${max}`);
  }
  return resolved;
}

export function validateSubmission(body, config) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Expected a JSON object');
  }
  const language = body.language ?? 'cpp17';
  if (language !== 'cpp17') throw new HttpError(400, 'Only cpp17 is supported');
  const sourceCode = requireString(body.sourceCode, 'sourceCode', config.sourceLimitBytes, false);
  if (!Array.isArray(body.testCases) || body.testCases.length < 1 ||
      body.testCases.length > config.maxTests) {
    throw new HttpError(400, `testCases must contain 1–${config.maxTests} tests`);
  }
  const testCases = body.testCases.map((test, index) => {
    if (!test || typeof test !== 'object' || Array.isArray(test)) {
      throw new HttpError(400, `testCases[${index}] must be an object`);
    }
    return {
      input: requireString(test.input, `testCases[${index}].input`, config.testLimitBytes),
      expectedOutput: requireString(test.expectedOutput, `testCases[${index}].expectedOutput`, config.testLimitBytes)
    };
  });
  return {
    sourceCode,
    language,
    testCases,
    timeLimitMs: limit(body.timeLimitMs, config.defaultTimeMs, config.minTimeMs, config.maxTimeMs, 'timeLimitMs'),
    memoryLimitMb: limit(body.memoryLimitMb, config.defaultMemoryMb, config.minMemoryMb, config.maxMemoryMb, 'memoryLimitMb')
  };
}
