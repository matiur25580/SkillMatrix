import type { ErrorRequestHandler, RequestHandler } from "express";

export class AppError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = "AppError";
  }
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Resource not found" } });
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  const known = error instanceof AppError ? error : null;
  const status = known?.statusCode ?? 500;
  const message = known?.message ?? "An unexpected error occurred";
  if (status >= 500) console.error("Unhandled request error", error);
  res.status(status).json({ error: { code: known ? "APPLICATION_ERROR" : "INTERNAL_ERROR", message } });
};
