export type ErrorDetail = {
  field: string;
  message: string;
};

export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: ErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ErrorDetail[],
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function unauthorized(): ApiError {
  return new ApiError(
    401,
    "UNAUTHORIZED",
    "Missing or invalid API key.",
  );
}

export function validationError(
  message: string,
  details?: ErrorDetail[],
): ApiError {
  return new ApiError(400, "VALIDATION_ERROR", message, details);
}

export function notFound(code: string, message: string): ApiError {
  return new ApiError(404, code, message);
}

export function conflict(code: string, message: string): ApiError {
  return new ApiError(409, code, message);
}
