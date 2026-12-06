/** Typed application errors. Messages are safe to show users; internals are logged, never returned. */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const Errors = {
  validation: (message: string, details?: Record<string, unknown>) => new AppError("VALIDATION_ERROR", message, 422, details),
  unauthenticated: (message = "Please sign in to continue") => new AppError("UNAUTHENTICATED", message, 401),
  forbidden: (message = "You do not have permission to do that") => new AppError("FORBIDDEN", message, 403),
  notFound: (what = "Resource") => new AppError("NOT_FOUND", `${what} not found`, 404),
  conflict: (message: string) => new AppError("CONFLICT", message, 409),
  rateLimited: (message = "Too many attempts. Please wait and try again.") => new AppError("RATE_LIMITED", message, 429),
  entitlement: (message: string) => new AppError("PLAN_LIMIT", message, 402),
  license: (message: string) => new AppError("LICENSE_INACTIVE", message, 403),
  integration: (message: string) => new AppError("INTEGRATION_NOT_CONFIGURED", message, 503),
  payment: (message: string) => new AppError("PAYMENT_ERROR", message, 402),
};

export function isAppError(e: unknown): e is AppError {
  return e instanceof AppError;
}
