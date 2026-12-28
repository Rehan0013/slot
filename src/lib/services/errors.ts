export class ServiceError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message: string, details?: unknown, code = "BAD_REQUEST") {
  return new ServiceError(400, code, message, details);
}

export function unauthorized(message = "Authentication required.", code = "UNAUTHORIZED") {
  return new ServiceError(401, code, message);
}

export function forbidden(message = "You do not have permission to perform this action.", code = "FORBIDDEN") {
  return new ServiceError(403, code, message);
}

export function notFound(message = "Resource not found.", code = "NOT_FOUND") {
  return new ServiceError(404, code, message);
}

export function conflict(message: string, code = "CONFLICT") {
  return new ServiceError(409, code, message);
}

export function tooManyRequests(message = "Too many requests. Please try again later.", details?: unknown) {
  return new ServiceError(429, "RATE_LIMIT_EXCEEDED", message, details);
}
