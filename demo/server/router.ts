// The demo's fake API server: method + path matching over the demo store.
//
// handleDemoRequest is synchronous and never touches the network. Each call
// loads a fresh copy of the store, lets the handler change it, and keeps the
// change only when the handler answered 2xx and something actually changed.
// A handler that throws answers 500 and nothing is kept.
//
// Handlers live in ./handlers, one file per area. Each exports a register
// function that receives `route`, so the handler files never import this one
// at run time (no import cycle). Topics 2-7 add theirs in ./handlers/topics.

import { getDemoTopic } from "../mode";
import { DemoStore, loadDemoStore, saveDemoStore } from "../store";
import { registerClassroomRoutes } from "./handlers/classroom";
import { registerSchoolRoutes } from "./handlers/school";
import { registerShellRoutes } from "./handlers/shell";
import { registerStudentRoutes } from "./handlers/student";
import { registerSubjectRoutes } from "./handlers/subject";
import { registerReadOnlyRoutes } from "./handlers/readOnly";
import { registerTakeAttendanceRoutes } from "./handlers/topics/take-attendance";
import { registerAssignAndGradeRoutes } from "./handlers/topics/assign-and-grade";
import { registerGivePointsRoutes } from "./handlers/topics/give-points";
import { registerSubjectToolsRoutes } from "./handlers/topics/subject-tools";
import { registerGradesAndReportsRoutes } from "./handlers/topics/grades-and-reports";
import { registerMakeAQuizRoutes } from "./handlers/topics/make-a-quiz";
import { DEMO_UNAVAILABLE_MESSAGE, serverError, unavailable } from "./responses";

export { DEMO_UNAVAILABLE_MESSAGE };

export type DemoMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export type DemoRequest = {
  method: DemoMethod;
  path: string;
  query: Record<string, string>;
  body: unknown;
};

export type DemoResponse = { status: number; data: unknown };

/** May change `store`; the change is kept only on a 2xx answer. */
export type DemoHandler = (
  req: DemoRequest,
  params: Record<string, string>,
  store: DemoStore,
) => DemoResponse;

export type RouteFn = (
  method: DemoMethod,
  pattern: string,
  handler: DemoHandler,
) => void;

type Route = {
  method: DemoMethod;
  segments: string[];
  handler: DemoHandler;
};

const routes: Route[] = [];

function splitPath(path: string): string[] {
  return path.split("/").filter((segment) => segment.length > 0);
}

/** Registers a handler. `pattern` is like "/v1/classes/:id". A later registration of an equal pattern wins. */
export function route(
  method: DemoMethod,
  pattern: string,
  handler: DemoHandler,
): void {
  routes.push({ method, segments: splitPath(pattern), handler });
}

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function match(
  routeEntry: Route,
  segments: string[],
): Record<string, string> | null {
  if (routeEntry.segments.length !== segments.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < segments.length; i += 1) {
    const expected = routeEntry.segments[i];
    if (expected.startsWith(":")) {
      params[expected.slice(1)] = decode(segments[i]);
    } else if (expected !== segments[i]) {
      return null;
    }
  }
  return params;
}

/** Positive when `a` is more specific: a fixed segment beats a parameter at the first place they differ. */
function compareSpecificity(a: Route, b: Route): number {
  for (let i = 0; i < a.segments.length; i += 1) {
    const aParam = a.segments[i].startsWith(":");
    const bParam = b.segments[i]?.startsWith(":") ?? true;
    if (aParam !== bParam) return aParam ? -1 : 1;
  }
  return 0;
}

function findRoute(
  method: DemoMethod,
  segments: string[],
): { entry: Route; params: Record<string, string> } | null {
  let best: { entry: Route; params: Record<string, string> } | null = null;
  for (const entry of routes) {
    if (entry.method !== method) continue;
    const params = match(entry, segments);
    if (!params) continue;
    // ">= 0": among equally specific patterns the later registration wins.
    if (!best || compareSpecificity(entry, best.entry) >= 0) {
      best = { entry, params };
    }
  }
  return best;
}

/** Splits a URL or path into its path segments and query, dropping any origin. */
function normalise(
  rawPath: string,
  query: Record<string, string>,
): { segments: string[]; query: Record<string, string> } {
  let path = rawPath ?? "";
  const hashAt = path.indexOf("#");
  if (hashAt >= 0) path = path.slice(0, hashAt);
  const queryAt = path.indexOf("?");
  const merged: Record<string, string> = {};
  if (queryAt >= 0) {
    new URLSearchParams(path.slice(queryAt + 1)).forEach((value, key) => {
      merged[key] = value;
    });
    path = path.slice(0, queryAt);
  }
  // "https://api.example.com/v1/x" -> "/v1/x"
  path = path.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, "");
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null) merged[key] = String(value);
  }
  return { segments: splitPath(path), query: merged };
}

function parseBody(body: unknown): unknown {
  if (typeof body !== "string") return body;
  if (body.trim() === "") return undefined;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

/** What a real response would carry: plain JSON, no shared references to the store. */
function asJson(data: unknown): unknown {
  return data === undefined ? undefined : JSON.parse(JSON.stringify(data));
}

/** Answers one API request from the demo store. Never throws, never uses the network. */
export function handleDemoRequest(req: DemoRequest): DemoResponse {
  const topic = getDemoTopic();
  if (!topic) return unavailable();

  const method = String(req.method ?? "GET").toUpperCase() as DemoMethod;
  const { segments, query } = normalise(req.path, req.query);
  const found = findRoute(method, segments);
  if (!found) return unavailable();

  const request: DemoRequest = {
    method,
    path: `/${segments.join("/")}`,
    query,
    body: parseBody(req.body),
  };

  let store: DemoStore;
  let before: string;
  let response: DemoResponse;
  try {
    store = loadDemoStore(topic);
    before = JSON.stringify(store);
    response = found.entry.handler(request, found.params, store);
  } catch {
    return serverError();
  }

  const succeeded = response.status >= 200 && response.status < 300;
  if (succeeded && JSON.stringify(store) !== before) {
    saveDemoStore(store);
  }
  try {
    return { status: response.status, data: asJson(response.data) };
  } catch {
    return serverError();
  }
}

registerShellRoutes(route);
registerSchoolRoutes(route);
registerClassroomRoutes(route);
registerStudentRoutes(route);
registerSubjectRoutes(route);
registerReadOnlyRoutes(route);
// Topic routes come after the read-only ones: an equal pattern registered
// later wins, so a topic replaces the empty read-only answer it owns.
registerTakeAttendanceRoutes(route);
registerAssignAndGradeRoutes(route);
registerGivePointsRoutes(route);
registerSubjectToolsRoutes(route);
registerGradesAndReportsRoutes(route);
// After assign-and-grade: it wraps that topic's POST and PATCH /v1/assignments
// (quizzes are created only in "make-a-quiz"; quiz settings are kept).
registerMakeAQuizRoutes(route);
