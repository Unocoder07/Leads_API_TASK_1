import { NextResponse } from "next/server";
import { ApiError, type ErrorDetail } from "@/lib/errors/api-error";

export function jsonSuccess<T>(
  data: T,
  status = 200,
  extra?: Record<string, unknown>,
) {
  return NextResponse.json(
    {
      success: true,
      data,
      ...extra,
    },
    { status },
  );
}

export function jsonError(
  statusCode: number,
  code: string,
  message: string,
  details?: ErrorDetail[],
) {
  const error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
  } = { code, message };

  if (details && details.length > 0) {
    error.details = details;
  }

  return NextResponse.json(
    {
      success: false,
      error,
    },
    { status: statusCode },
  );
}

export function handleRouteError(error: unknown) {
  if (error instanceof ApiError) {
    return jsonError(
      error.statusCode,
      error.code,
      error.message,
      error.details,
    );
  }

  console.error("Unexpected API error:", error);
  return jsonError(
    500,
    "INTERNAL_SERVER_ERROR",
    "An unexpected error occurred.",
  );
}
