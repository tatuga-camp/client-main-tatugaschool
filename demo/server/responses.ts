// Response helpers for the demo server.
//
// Error bodies copy what the real NestJS API sends for an HttpException:
// { message, error, statusCode }. Components read `message` from it.

import { newDemoId } from "../ids";
import type { DemoResponse } from "./router";

export const DEMO_UNAVAILABLE_MESSAGE = "Not available in the demo";

export function ok<T>(data: T): DemoResponse {
  return { status: 200, data };
}

/** What NestJS answers a POST with. */
export function created<T>(data: T): DemoResponse {
  return { status: 201, data };
}

function httpError(
  statusCode: number,
  error: string,
  message: string,
): DemoResponse {
  return { status: statusCode, data: { message, error, statusCode } };
}

export const badRequest = (message: string) =>
  httpError(400, "Bad Request", message);

export const forbidden = (message: string) =>
  httpError(403, "Forbidden", message);

export const notFound = (message: string) =>
  httpError(404, "Not Found", message);

export function unavailable(): DemoResponse {
  return {
    status: 501,
    data: { statusCode: 501, message: DEMO_UNAVAILABLE_MESSAGE },
  };
}

export function serverError(): DemoResponse {
  return {
    status: 500,
    data: { statusCode: 500, message: "Internal server error" },
  };
}

/** The real API's message when the user is not a member of the school. */
export const NOT_A_MEMBER = "Access denied: User is not a member of the school";

/** The real API's message for any change to an archived classroom. */
export const CLASS_ARCHIVED =
  "Class is achieved, It is read-only not allowed to update or make any changes";

// The API sends dates as ISO strings even though the interfaces say Date.
export function timestamp(): Date {
  return new Date().toISOString() as unknown as Date;
}

export { newDemoId };

/** Reads an object body; anything else counts as an empty body. */
export function bodyOf<T>(body: unknown): Partial<T> {
  return typeof body === "object" && body !== null && !Array.isArray(body)
    ? (body as Partial<T>)
    : {};
}

/** Copies only the keys in `allowed` that the patch actually carries. */
export function pick<T extends object>(
  patch: Partial<T> | undefined,
  allowed: readonly (keyof T)[],
): Partial<T> {
  const out: Partial<T> = {};
  if (!patch) return out;
  for (const key of allowed) {
    if (patch[key] !== undefined) out[key] = patch[key];
  }
  return out;
}

/** The next order value after the largest one in `items`. */
export function nextOrder(items: { order?: number | null }[]): number {
  return items.reduce((max, item) => Math.max(max, item.order ?? 0), 0) + 1;
}
