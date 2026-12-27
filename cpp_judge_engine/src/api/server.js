
import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { HttpError } from '../utils/errors.js';
import { validateSubmission } from '../judge/validation.js';


function json(response, statusCode, body) {

  // Check whether the response connection is still available
  if (response.destroyed || response.writableEnded) {
    return;
  }

  // Convert the JavaScript object into a JSON string
  const data = JSON.stringify(body);

  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  };

  response.writeHead(statusCode, headers);

  response.end(data);
}

// Check whether the request has a valid API key
function authorized(request, apiKey) {

  if (!apiKey) {
    return true;
  }

  const expected = Buffer.from(`Bearer ${apiKey}`);

  let authorization = request.headers.authorization;

  if (authorization === undefined || authorization === null) {
    authorization = '';
  }

  const actual = Buffer.from(authorization);

  // Both buffers must have the same length
  if (actual.length !== expected.length) {
    return false;
  }

  // Securely compare the API keys
  return timingSafeEqual(actual, expected);
}


// Read and parse the JSON request body
async function readJson(request, maxBytes) {

  // Get the Content-Type header
  const contentType = request.headers['content-type'];

  let mediaType;

  if (contentType !== undefined && contentType !== null) {

    const parts = contentType.split(';');

    mediaType = parts[0].trim().toLowerCase();
  }

  // Only accept JSON requests
  if (mediaType !== 'application/json') {

    request.resume();

    throw new HttpError(
      415,
      'Content-Type must be application/json'
    );
  }

  // Check the declared request body size
  const length = Number(request.headers['content-length']);

  if (length > maxBytes) {

    request.resume();

    throw new HttpError(413, 'Request body too large');
  }

  // Store the incoming pieces of request data
  const chunks = [];

  let size = 0;

  const bytes = await new Promise((resolve, reject) => {

    // Receive a piece of request data
    request.on('data', (chunk) => {

      size = size + chunk.length;

      // Check the actual amount of received data
      if (size > maxBytes) {

        // Remove previously stored data
        chunks.length = 0;

        reject(
          new HttpError(413, 'Request body too large')
        );

      } else {

        chunks.push(chunk);
      }
    });

    // All request data has been received
    request.on('end', () => {

      const completeData = Buffer.concat(chunks);

      resolve(completeData);
    });

    // Handle request stream errors
    request.on('error', (error) => {

      reject(error);
    });

    // Handle requests interrupted by the client
    request.on('aborted', () => {

      reject(new HttpError(400, 'Request aborted'));
    });
  });

  // Convert the received bytes into a JavaScript object
  try {

    const text = bytes.toString('utf8');

    const body = JSON.parse(text);

    return body;

  } catch {

    throw new HttpError(400, 'Malformed JSON request');
  }
}


// Create the HTTP API server
export function createApi({ config, queue, sandbox }) {

  // HTTP server configuration
  const serverOptions = {
    requestTimeout: 15000,
    headersTimeout: 10000,
    keepAliveTimeout: 5000,
    maxHeaderSize: 8192
  };

  // Handle incoming HTTP requests
  const handleRequest = async (request, response) => {

    try {

      // Extract the path from the request URL
      const url = new URL(request.url, 'http://localhost');

      const pathname = url.pathname;

      // Check API key authorization
      const isAuthorized = authorized(request, config.apiKey);

      if (!isAuthorized) {

        request.resume();

        return json(response, 401, {
          error: 'Unauthorized'
        });
      }


      // ROUTE 1: Check judge health
      if (request.method === 'GET' && pathname === '/healthz') {

        const healthy = sandbox.healthy && queue.accepting;

        let statusCode;
        let status;

        if (healthy) {

          statusCode = 200;
          status = 'ok';

        } else {

          statusCode = 503;
          status = 'unavailable';
        }

        const stats = queue.stats();

        const body = {
          status: status,
          ...stats
        };

        return json(response, statusCode, body);
      }


      // ROUTE 2: Submit C++ code for judging
      if (
        request.method === 'POST' &&
        pathname === '/v1/submissions'
      ) {

        // Check whether the judge can accept submissions
        if (!sandbox.healthy || !queue.accepting) {

          request.resume();

          throw new HttpError(503, 'Judge unavailable');
        }

        // Read the JSON request body
        const body = await readJson(
          request,
          config.bodyLimitBytes
        );

        // Validate the submission
        const submission = validateSubmission(body, config);

        // Add the submission to the queue
        const result = queue.submit(submission);

        // Send the accepted submission record
        return json(response, 202, result);
      }


      // ROUTE 3: Retrieve a submission result
      const pattern = /^\/v1\/submissions\/([a-f0-9-]{36})$/;

      const match = pattern.exec(pathname);

      if (request.method === 'GET' && match) {

        // Extract the submission ID from the URL
        const submissionId = match[1];

        // Retrieve the submission record
        const result = queue.get(submissionId);

        // Check whether the submission exists
        if (!result) {

          throw new HttpError(
            404,
            'Submission not found or result expired'
          );
        }

        return json(response, 200, result);
      }


      // No matching route was found
      request.resume();

      throw new HttpError(404, 'Route not found');


    } catch (error) {

      // Handle known HTTP errors
      if (error instanceof HttpError) {

        const body = {
          error: error.message
        };

        return json(response, error.statusCode, body);
      }

      // Handle unexpected server errors
      console.error('[api] unexpected error:', error);

      return json(response, 500, {
        error: 'Internal server error'
      });
    }
  };

  // Create the server using the configuration and handler
  const server = http.createServer(
    serverOptions,
    handleRequest
  );

  return server;
}
