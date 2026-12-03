import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import axios, { AxiosError } from "axios";
// "./auth" and "./api-service" import each other: enter auth first, as
// services/issue.ts explains.
import "../services/auth";
import createAxiosInstance from "../services/api-service";
import {
  UploadSignURLService,
  UploadSignURLWithProgressService,
} from "../services/google-storage";
import { CreateIssueReportService } from "../services/issue";
import { enterDemo, exitDemo } from "./mode";
import { loadDemoStore } from "./store";
import { DEMO_UNAVAILABLE_MESSAGE, demoAdapter } from "./adapter";

type Globals = {
  window?: unknown;
  document?: unknown;
  localStorage?: unknown;
  sessionStorage?: unknown;
  fetch?: unknown;
  XMLHttpRequest?: unknown;
};
const globals = globalThis as unknown as Globals;
const saved: Globals = {
  window: globals.window,
  document: globals.document,
  localStorage: globals.localStorage,
  sessionStorage: globals.sessionStorage,
  fetch: globals.fetch,
  XMLHttpRequest: globals.XMLHttpRequest,
};

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => void map.set(key, String(value)),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    get length() {
      return map.size;
    },
  };
}

let cookieReads = 0;
let networkCalls = 0;

// No artificial delay under test.
(process.env as Record<string, string>).NODE_ENV = "test";

beforeEach(() => {
  cookieReads = 0;
  networkCalls = 0;
  const localStorage = memoryStorage();
  const sessionStorage = memoryStorage();
  const document = {
    get cookie() {
      cookieReads += 1;
      return "";
    },
    set cookie(_value: string) {
      cookieReads += 1;
    },
  };
  globals.localStorage = localStorage;
  globals.sessionStorage = sessionStorage;
  globals.document = document;
  globals.window = {
    localStorage,
    sessionStorage,
    document,
    location: { pathname: "/", search: "", href: "" },
    navigator: { language: "en-US" },
    atob: (value: string) => Buffer.from(value, "base64").toString(),
  };
  globals.fetch = () => {
    networkCalls += 1;
    throw new Error("fetch must not be called in the demo");
  };
  globals.XMLHttpRequest = class {
    constructor() {
      networkCalls += 1;
      throw new Error("XMLHttpRequest must not be used in the demo");
    }
  };
});

afterEach(() => {
  exitDemo();
  Object.assign(globals, saved);
});

// Must run before any test that enters the demo: once this page (module) has
// answered a request from the demo, requests made with the flag off are held.
test("with the flag off the request still takes the token path", async () => {
  await assert.rejects(
    createAxiosInstance()({ method: "GET", url: "/v1/users/me" }),
    (error: unknown) => {
      // The missing-refresh-token branch cancels with "Session expired".
      assert.ok(axios.isCancel(error));
      assert.equal((error as { message?: string }).message, "Session expired");
      return true;
    },
  );
  assert.ok(cookieReads > 0, "the token path reads the cookies");
  assert.equal(networkCalls, 0);
});

test("in demo mode a request is answered by the demo server, not the network", async () => {
  enterDemo("first-subject", "en");
  const schoolId = loadDemoStore("first-subject").school.id;
  const response = await createAxiosInstance()({
    method: "GET",
    url: `/v1/classes/school/${schoolId}`,
  });
  assert.equal(response.status, 200);
  assert.deepEqual(response.data, []);
  assert.equal(networkCalls, 0);
  assert.equal(cookieReads, 0);
});

test("in demo mode a write reaches the demo store and comes back parsed", async () => {
  enterDemo("first-subject", "en");
  const schoolId = loadDemoStore("first-subject").school.id;
  const api = createAxiosInstance();
  const created = await api({
    method: "POST",
    url: "/v1/classes",
    data: { title: "M.1/1", level: "Mathayom 1", schoolId },
  });
  assert.equal(created.status, 201);
  assert.match(created.data.id, /^[0-9a-f]{24}$/);
  const list = await api({
    method: "GET",
    url: `/v1/classes/school/${schoolId}`,
    params: { isAchieved: false },
  });
  assert.deepEqual(
    list.data.map((classroom: { id: string }) => classroom.id),
    [created.data.id],
  );
  assert.equal(networkCalls, 0);
  assert.equal(cookieReads, 0);
});

test("a route the demo does not have rejects with the unavailable message", async () => {
  enterDemo("first-subject", "en");
  await assert.rejects(
    createAxiosInstance()({ method: "POST", url: "/v1/line/connect" }),
    (error: unknown) => {
      assert.ok(axios.isAxiosError(error));
      const axiosError = error as AxiosError<{ message: string }>;
      assert.equal(axiosError.response?.status, 501);
      assert.equal(axiosError.response?.data.message, DEMO_UNAVAILABLE_MESSAGE);
      return true;
    },
  );
  assert.equal(networkCalls, 0);
  assert.equal(cookieReads, 0);
});

test("the unavailable message is handed over in the demo's language", async () => {
  enterDemo("first-subject", "th");
  await assert.rejects(
    createAxiosInstance()({ method: "GET", url: "/v1/grades/export" }),
    (error: unknown) => {
      const axiosError = error as AxiosError<{
        message: string;
        statusCode: number;
      }>;
      assert.equal(axiosError.response?.status, 501);
      assert.equal(axiosError.response?.data.statusCode, 501);
      assert.equal(axiosError.response?.data.message, "ใช้ในโหมดทดลองไม่ได้");
      return true;
    },
  );
});

test("a 4xx answer from the demo server rejects with the API's error body", async () => {
  enterDemo("first-subject", "en");
  await assert.rejects(
    createAxiosInstance()({
      method: "GET",
      url: "/v1/schools/0123456789abcdef01234567",
    }),
    (error: unknown) => {
      const axiosError = error as AxiosError<{ statusCode: number }>;
      assert.equal(axiosError.response?.status, 404);
      assert.equal(axiosError.response?.data.statusCode, 404);
      return true;
    },
  );
});

test("the adapter itself answers 501 when the tab is not in demo mode", async () => {
  await assert.rejects(
    demoAdapter({ method: "get", url: "/v1/users/me", headers: {} } as never),
    (error: unknown) => {
      const axiosError = error as AxiosError<{ message: string }>;
      assert.equal(axiosError.response?.status, 501);
      return true;
    },
  );
  assert.equal(networkCalls, 0);
});

test("the direct network calls reject in demo mode without touching the network", async () => {
  enterDemo("first-subject", "en");
  const unavailable = (error: unknown) => {
    assert.equal((error as { message?: string }).message, DEMO_UNAVAILABLE_MESSAGE);
    return true;
  };
  await assert.rejects(
    CreateIssueReportService({
      errorName: "Error",
      message: "boom",
      stack: "",
      componentStack: "",
      pageUrl: "/",
      userAgent: "test",
      capturedAt: new Date().toISOString(),
    }),
    unavailable,
  );
  const upload = {
    contentType: "image/png",
    file: new Blob(["x"]),
    signURL: "https://storage.example.com/upload",
  };
  await assert.rejects(UploadSignURLService(upload), unavailable);
  await assert.rejects(UploadSignURLWithProgressService(upload), unavailable);
  assert.equal(networkCalls, 0);
  assert.equal(cookieReads, 0);
});

test("a page that has shown the demo and lost the flag leaves requests unanswered", async () => {
  enterDemo("first-subject", "en");
  const schoolId = loadDemoStore("first-subject").school.id;
  await createAxiosInstance()({
    method: "GET",
    url: `/v1/classes/school/${schoolId}`,
  });
  // What a back/forward-cache restore after Exit looks like: demo data on
  // screen, flag gone.
  exitDemo();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const outcome = await Promise.race([
    createAxiosInstance()({
      method: "GET",
      url: `/v1/classes/school/${schoolId}`,
    }).then(
      () => "answered",
      () => "rejected",
    ),
    new Promise<string>((resolve) => {
      timer = setTimeout(() => resolve("held"), 50);
    }),
  ]);
  clearTimeout(timer);
  assert.equal(outcome, "held");
  assert.equal(networkCalls, 0);
  assert.equal(cookieReads, 0, "no token logic, no sign-in redirect");
});
