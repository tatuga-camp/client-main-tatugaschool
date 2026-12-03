import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_TOPIC_IDS,
  enterDemo,
  exitDemo,
  getDemoLanguage,
  getDemoTopic,
  isDemoFlagStored,
  isDemoMode,
  setDemoLanguage,
} from "./mode";
import { installDemoStorageShim } from "./storageShim";

type Globals = { window?: unknown; sessionStorage?: unknown };
const globals = globalThis as unknown as Globals;

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

function installWindow(sessionStorage: unknown) {
  globals.window = { sessionStorage };
  globals.sessionStorage = sessionStorage;
}

afterEach(() => {
  exitDemo();
  delete globals.window;
  delete globals.sessionStorage;
});

test("isDemoMode: false on the server (no window)", () => {
  assert.equal(isDemoMode(), false);
  assert.equal(getDemoTopic(), null);
  assert.equal(getDemoLanguage(), null);
  assert.doesNotThrow(() => enterDemo("first-subject", "th"));
  // Nothing is kept on the server: one request must not leak into the next.
  assert.equal(isDemoMode(), false);
  assert.doesNotThrow(() => setDemoLanguage("en"));
  assert.equal(getDemoLanguage(), null);
  assert.doesNotThrow(() => exitDemo());
});

test("isDemoMode: false when the flag is not set", () => {
  installWindow(memoryStorage());
  assert.equal(isDemoMode(), false);
  assert.equal(getDemoTopic(), null);
  assert.equal(getDemoLanguage(), null);
});

test("enterDemo sets the topic flag and the demo language", () => {
  const storage = memoryStorage();
  installWindow(storage);
  enterDemo("first-subject", "th");
  assert.equal(isDemoMode(), true);
  assert.equal(getDemoTopic(), "first-subject");
  assert.equal(getDemoLanguage(), "th");
  assert.equal(storage.map.get("tatuga-demo"), "first-subject");
  assert.equal(storage.map.get("tatuga-demo-lang"), "th");
});

test("enterDemo without a language leaves the demo language alone", () => {
  installWindow(memoryStorage());
  enterDemo("first-subject");
  assert.equal(isDemoMode(), true);
  assert.equal(getDemoLanguage(), null);

  setDemoLanguage("en");
  enterDemo("first-subject");
  assert.equal(getDemoLanguage(), "en");
});

test("setDemoLanguage / getDemoLanguage: only en and th are accepted back", () => {
  const storage = memoryStorage();
  installWindow(storage);
  setDemoLanguage("th");
  assert.equal(getDemoLanguage(), "th");
  setDemoLanguage("en");
  assert.equal(getDemoLanguage(), "en");
  storage.map.set("tatuga-demo-lang", "fr");
  assert.equal(getDemoLanguage(), null);
});

test("an unknown stored topic is not demo mode", () => {
  const storage = memoryStorage();
  installWindow(storage);
  storage.map.set("tatuga-demo", "no-such-topic");
  assert.equal(getDemoTopic(), null);
  assert.equal(isDemoMode(), false);
  // Object.prototype keys must not count as topics either.
  storage.map.set("tatuga-demo", "constructor");
  assert.equal(getDemoTopic(), null);
  assert.equal(isDemoMode(), false);
});

test("exitDemo clears the flag and the demo language", () => {
  const storage = memoryStorage();
  installWindow(storage);
  enterDemo("first-subject", "en");
  exitDemo();
  assert.equal(isDemoMode(), false);
  assert.equal(getDemoTopic(), null);
  assert.equal(getDemoLanguage(), null);
  assert.equal(storage.map.has("tatuga-demo"), false);
  assert.equal(storage.map.has("tatuga-demo-lang"), false);
});

test("a throwing sessionStorage: the demo runs from memory and never throws", () => {
  const boom = () => {
    throw new Error("storage blocked");
  };
  installWindow({ getItem: boom, setItem: boom, removeItem: boom });
  assert.equal(isDemoMode(), false);
  assert.equal(getDemoTopic(), null);
  assert.equal(getDemoLanguage(), null);
  assert.doesNotThrow(() => enterDemo("first-subject", "th"));
  assert.equal(isDemoMode(), true);
  assert.equal(getDemoTopic(), "first-subject");
  assert.equal(getDemoLanguage(), "th");
  // Kept in memory only: a full page load would lose it.
  assert.equal(isDemoFlagStored(), false);
  assert.doesNotThrow(() => setDemoLanguage("en"));
  assert.equal(getDemoLanguage(), "en");
  assert.doesNotThrow(() => exitDemo());
  assert.equal(isDemoMode(), false);
  assert.equal(getDemoLanguage(), null);
});

test("a window whose sessionStorage getter throws still runs the demo from memory", () => {
  globals.window = Object.defineProperty({}, "sessionStorage", {
    get() {
      throw new Error("SecurityError");
    },
  });
  assert.equal(isDemoMode(), false);
  assert.doesNotThrow(() => enterDemo("first-subject", "en"));
  assert.equal(isDemoMode(), true);
  assert.equal(isDemoFlagStored(), false);
  assert.doesNotThrow(() => exitDemo());
  assert.equal(isDemoMode(), false);
});

test("a full sessionStorage (setItem throws) keeps the flag in memory", () => {
  const storage = memoryStorage();
  installWindow({
    ...storage,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  });
  enterDemo("first-subject", "th");
  assert.equal(isDemoMode(), true);
  assert.equal(getDemoLanguage(), "th");
  assert.equal(isDemoFlagStored(), false);
  exitDemo();
  assert.equal(isDemoMode(), false);
});

test("isDemoFlagStored: true only when sessionStorage holds the flag", () => {
  installWindow(memoryStorage());
  assert.equal(isDemoFlagStored(), false);
  enterDemo("first-subject");
  assert.equal(isDemoFlagStored(), true);
  exitDemo();
  assert.equal(isDemoFlagStored(), false);
});

test("DEMO_TOPIC_IDS lists the live topics in how-to order", () => {
  assert.deepEqual(DEMO_TOPIC_IDS, [
    "first-subject",
    "take-attendance",
    "assign-and-grade",
    "make-a-quiz",
    "give-points",
    "subject-tools",
    "grades-and-reports",
  ]);
});

test("every topic id can be entered and is read back", () => {
  installWindow(memoryStorage());
  for (const topic of DEMO_TOPIC_IDS) {
    enterDemo(topic, "en");
    assert.equal(getDemoTopic(), topic);
  }
});

// A browser that blocks site data keeps nothing in sessionStorage, so the
// flag also rides in window.name, which a tab keeps across a reload.
function blockedWindow(name = ""): { name: string } {
  const win = Object.defineProperty({ name }, "sessionStorage", {
    get() {
      throw new Error("SecurityError");
    },
  });
  globals.window = win;
  return win;
}

test("blocked sessionStorage: the flag is carried in window.name and read back after a reload", () => {
  const before = blockedWindow();
  enterDemo("first-subject", "en");
  assert.equal(before.name, "tatuga-demo:first-subject");

  // The next page load: module memory is gone (exitDemo clears it here, and
  // would clear the name too, so the name is put back as the tab kept it).
  exitDemo();
  assert.equal(before.name, "");
  blockedWindow("tatuga-demo:first-subject");
  assert.equal(getDemoTopic(), "first-subject");
  assert.equal(isDemoMode(), true);
  // Still not something a reload-in-place can rely on.
  assert.equal(isDemoFlagStored(), false);

  exitDemo();
  assert.equal(isDemoMode(), false);
});

test("window.name: an unknown topic or someone else's name is not demo mode, and is left alone", () => {
  blockedWindow("tatuga-demo:no-such-topic");
  assert.equal(isDemoMode(), false);
  const other = blockedWindow("checkout-popup");
  assert.equal(isDemoMode(), false);
  exitDemo();
  assert.equal(other.name, "checkout-popup");
});

test("window.name is ignored and not written while sessionStorage works", () => {
  const storage = memoryStorage();
  const win = { sessionStorage: storage, name: "tatuga-demo:first-subject" };
  globals.window = win;
  // A leftover name in a tab whose storage works does not turn the demo on.
  assert.equal(isDemoMode(), false);
  enterDemo("first-subject");
  assert.equal(storage.map.get("tatuga-demo"), "first-subject");
  assert.equal(win.name, "");
});

test("an in-memory stand-in for sessionStorage: the flag is carried in window.name", () => {
  const win = { name: "" } as { name: string; sessionStorage?: Storage };
  globals.window = win;
  Object.defineProperty(win, "sessionStorage", {
    configurable: true,
    get() {
      throw new Error("SecurityError");
    },
  });
  assert.ok(installDemoStorageShim().includes("sessionStorage"));
  enterDemo("first-subject");
  assert.equal(win.name, "tatuga-demo:first-subject");
  assert.equal(isDemoMode(), true);
  exitDemo();
  assert.equal(win.name, "");
});
