import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { demoLogout } from "./leave";
import { enterDemo, exitDemo, isDemoMode } from "./mode";

type Globals = { window?: unknown; document?: unknown };
const globals = globalThis as unknown as Globals;

let cookieTouches = 0;
let location = { href: "/school/aaaaaaaaaaaaaaaaaaaaaaaa" };

beforeEach(() => {
  cookieTouches = 0;
  location = { href: "/school/aaaaaaaaaaaaaaaaaaaaaaaa" };
  const map = new Map<string, string>();
  const sessionStorage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
  const document = {
    get cookie() {
      cookieTouches += 1;
      return "access_token=real; refresh_token=real";
    },
    set cookie(_value: string) {
      cookieTouches += 1;
    },
  };
  globals.document = document;
  globals.window = { sessionStorage, document, location };
});

afterEach(() => {
  exitDemo();
  delete globals.window;
  delete globals.document;
});

test("demoLogout in the demo: goes to sign-in and never touches the cookies", () => {
  enterDemo("first-subject", "en");
  assert.equal(demoLogout(), true);
  assert.equal(location.href, "/auth/sign-in");
  assert.equal(cookieTouches, 0);
  // The sign-in page ends the demo; until then requests stay in the demo.
  assert.equal(isDemoMode(), true);
});

test("demoLogout outside the demo: does nothing, the normal logout runs", () => {
  assert.equal(demoLogout(), false);
  assert.equal(location.href, "/school/aaaaaaaaaaaaaaaaaaaaaaaa");
  assert.equal(cookieTouches, 0);
});
