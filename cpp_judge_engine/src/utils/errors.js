export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
  }
}

export class InfrastructureError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'InfrastructureError';
  }
}
