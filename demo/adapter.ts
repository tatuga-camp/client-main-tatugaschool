// The axios adapter used in demo mode: every request is answered by the
// in-browser demo server (demo/server/router.ts). It never touches the
// network, never reads or writes cookies, and never falls back to the real
// adapter: a route the demo lacks answers 501 DEMO_UNAVAILABLE_MESSAGE.
//
// Like axios's own adapters it resolves 2xx answers and rejects everything
// else with an AxiosError whose `response` is set, so the services' usual
// `throw error?.response?.data` hands components the API's error body.

import {
  AxiosAdapter,
  AxiosError,
  AxiosHeaders,
  AxiosResponse,
  CanceledError,
  InternalAxiosRequestConfig,
} from "axios";
import { demoUnavailableText } from "./language";
import { unavailable } from "./server/responses";
import {
  DEMO_UNAVAILABLE_MESSAGE,
  DemoMethod,
  handleDemoRequest,
} from "./server/router";

export { DEMO_UNAVAILABLE_MESSAGE };

/** Long enough for loading states to look natural, short enough not to annoy. */
const DEMO_DELAY_MS = 250;

const METHODS: DemoMethod[] = ["GET", "POST", "PATCH", "PUT", "DELETE"];

function delayMs(): number {
  return process.env.NODE_ENV === "test" ? 0 : DEMO_DELAY_MS;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function queryOf(params: unknown): Record<string, string> {
  const query: Record<string, string> = {};
  if (typeof params !== "object" || params === null) return query;
  if (params instanceof URLSearchParams) {
    params.forEach((value, key) => {
      query[key] = value;
    });
    return query;
  }
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    query[key] =
      value instanceof Date ? value.toISOString() : String(value);
  }
  return query;
}

function statusText(status: number): string {
  if (status >= 200 && status < 300) return "OK";
  if (status === 501) return "Not Implemented";
  return "Error";
}

function canceled(config: InternalAxiosRequestConfig): CanceledError<unknown> {
  return new CanceledError(undefined, undefined, config);
}

export const demoAdapter: AxiosAdapter = async (config) => {
  const signal = config.signal as AbortSignal | undefined;
  if (signal?.aborted) throw canceled(config);

  const ms = delayMs();
  if (ms > 0) await wait(ms);
  if (signal?.aborted) throw canceled(config);

  const method = String(config.method ?? "get").toUpperCase() as DemoMethod;
  const result = METHODS.includes(method)
    ? handleDemoRequest({
        method,
        path: config.url ?? "",
        query: queryOf(config.params),
        body: config.data,
      })
    : unavailable();

  if (
    process.env.NODE_ENV === "development" &&
    method === "GET" &&
    result.status === 501
  ) {
    // Dev aid: lists reads the demo server does not answer yet.
    console.warn(`[demo] unhandled GET ${config.url ?? ""}`);
  }

  // Components show the error body's `message` as it is (alerts, toasts), so
  // the "not in the demo" answer is handed over in the visitor's language.
  const data =
    result.status === 501 &&
    (result.data as { message?: unknown } | null)?.message ===
      DEMO_UNAVAILABLE_MESSAGE
      ? { ...(result.data as object), message: demoUnavailableText() }
      : result.data;

  const response: AxiosResponse = {
    data,
    status: result.status,
    statusText: statusText(result.status),
    headers: new AxiosHeaders({ "content-type": "application/json" }),
    config,
    request: null,
  };

  if (result.status >= 200 && result.status < 300) return response;

  throw new AxiosError(
    `Request failed with status code ${result.status}`,
    result.status >= 400 && result.status < 500
      ? AxiosError.ERR_BAD_REQUEST
      : AxiosError.ERR_BAD_RESPONSE,
    config,
    null,
    response,
  );
};
