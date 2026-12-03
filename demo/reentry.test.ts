import { test } from "node:test";
import assert from "node:assert/strict";
import {
  demoLoadCheck,
  demoPathCheck,
  demoTopicForPath,
  isStaleRestoredPage,
} from "./reentry";

const SCHOOL = "aaaaaaaaaaaaaaaaaaaaaaaa";
const CLASSROOM = "bbbbbbbbbbbbbbbbbbbbbbbb";
const SUBJECT = "cccccccccccccccccccccccc";
const REAL = "0123456789abcdef01234567";
const RETIRED = "dddddddddddddddddddddddd";

const stored = JSON.stringify({
  language: "th",
  school: { id: SCHOOL },
  classrooms: [{ id: CLASSROOM }],
  subjects: [{ id: SUBJECT }],
  retiredIds: [RETIRED],
});
const getItem = (key: string) => (key === "demo:first-subject" ? stored : null);

test("a school, classroom or subject id from a stored demo maps to its topic", () => {
  for (const path of [
    `/school/${SCHOOL}?menu=Classes`,
    `/classroom/${CLASSROOM}`,
    `/subject/${SUBJECT}#top`,
  ]) {
    assert.deepEqual(demoTopicForPath(path, getItem), {
      topic: "first-subject",
      language: "th",
    });
  }
});

test("real ids, id-free paths and missing or broken stores give null", () => {
  assert.equal(demoTopicForPath(`/school/${REAL}`, getItem), null);
  assert.equal(demoTopicForPath("/", getItem), null);
  assert.equal(demoTopicForPath(`/?school=${SCHOOL}`, getItem), null);
  assert.equal(demoTopicForPath(`/school/${SCHOOL}`, () => null), null);
  assert.equal(demoTopicForPath(`/school/${SCHOOL}`, () => "{not json"), null);
  assert.equal(
    demoTopicForPath(`/school/${SCHOOL}`, () => {
      throw new Error("blocked");
    }),
    null,
  );
});

test("demoPathCheck: demo pages stay, real ids leave, a lost store restarts", () => {
  const store = JSON.parse(stored);
  assert.equal(demoPathCheck(`/school/${SCHOOL}?menu=Classes`, store), "stay");
  assert.equal(demoPathCheck(`/classroom/${CLASSROOM}`, store), "stay");
  assert.equal(
    demoPathCheck(`/subject/${SUBJECT}/assignment/${REAL}`, store),
    "stay",
  );
  assert.equal(demoPathCheck("/account", store), "stay");
  assert.equal(demoPathCheck("/account", null), "stay");
  // An id only in the query string is not a page id.
  assert.equal(demoPathCheck(`/account?school=${REAL}`, store), "stay");
  assert.equal(demoPathCheck(`/school/${REAL}`, store), "leave");
  assert.equal(demoPathCheck(`/subject/${REAL}?menu=Grade`, store), "leave");
  assert.equal(demoPathCheck(`/school/${SCHOOL}`, null), "restart");
});

test("an id the demo used to have restarts the topic, with or without the flag", () => {
  const store = JSON.parse(stored);
  assert.equal(demoPathCheck(`/school/${RETIRED}`, store), "restart");
  assert.equal(demoPathCheck(`/classroom/${RETIRED}?menu=x`, store), "restart");
  // A live id next to a retired one is still a demo page.
  assert.equal(
    demoPathCheck(`/subject/${SUBJECT}/assignment/${RETIRED}`, store),
    "stay",
  );
  assert.deepEqual(demoTopicForPath(`/school/${RETIRED}`, getItem), {
    topic: "first-subject",
    language: "th",
  });
});

test("a full page load of the app root leaves the demo", () => {
  const store = JSON.parse(stored);
  assert.equal(demoPathCheck("/", store), "leave");
  assert.equal(demoPathCheck("/", null), "leave");
  assert.equal(demoPathCheck("/?utm=home#top", store), "leave");
  assert.equal(demoPathCheck(`/?school=${SCHOOL}`, store), "leave");
});

test("a page restored from the back/forward cache reloads when the tab's mode changed", () => {
  const path = `/school/${SCHOOL}`;
  const peek = () => JSON.parse(stored);
  const noPeek = () => {
    throw new Error("the store is read only inside the demo");
  };
  // Demo page restored after Exit, Sign up or Logout cleared the flag.
  assert.equal(
    isStaleRestoredPage(true, "first-subject", null, path, noPeek),
    true,
  );
  // Real page restored after the tab entered the demo.
  assert.equal(
    isStaleRestoredPage(true, null, "first-subject", `/school/${REAL}`, peek),
    true,
  );
  assert.equal(
    isStaleRestoredPage(true, "first-subject", "first-subject", path, peek),
    false,
  );
  assert.equal(isStaleRestoredPage(true, null, null, path, noPeek), false);
  // An ordinary page load is handled by the mount-time checks.
  assert.equal(
    isStaleRestoredPage(false, "first-subject", null, path, noPeek),
    false,
  );
});

test("a demo page restored after Start over or a delete reloads", () => {
  const restored = (path: string, store: unknown = JSON.parse(stored)) =>
    isStaleRestoredPage(
      true,
      "first-subject",
      "first-subject",
      path,
      () => store as null,
    );
  // The topic is the same, but the page's school, classroom or subject was
  // replaced by Start over (or deleted) while the page was put away.
  assert.equal(restored(`/school/${RETIRED}?menu=Classes`), true);
  assert.equal(restored(`/subject/${RETIRED}`), true);
  // The store itself is gone (it was kept in memory only).
  assert.equal(restored(`/school/${SCHOOL}`, null), true);
  // Pages the demo still has, and pages without ids, stay as they are.
  assert.equal(restored(`/classroom/${CLASSROOM}`), false);
  assert.equal(restored(`/subject/${SUBJECT}`), false);
  assert.equal(restored("/account"), false);
  // Not from the back/forward cache: the mount-time checks handle it.
  assert.equal(
    isStaleRestoredPage(
      false,
      "first-subject",
      "first-subject",
      `/school/${RETIRED}`,
      () => JSON.parse(stored),
    ),
    false,
  );
});

test("demoLoadCheck: another topic's demo page switches the tab to that topic", () => {
  // The tab's flag is topic B (assign-and-grade); the path is topic A's.
  const tabStore = {
    school: { id: "eeeeeeeeeeeeeeeeeeeeeeee" },
    classrooms: [],
    subjects: [{ id: "ffffffffffffffffffffffff" }],
    retiredIds: ["999999999999999999999999"],
  };
  const stores: Record<string, string> = {
    "demo:first-subject": stored,
    "demo:assign-and-grade": JSON.stringify(tabStore),
  };
  const read = (key: string) => stores[key] ?? null;
  const check = (path: string) =>
    demoLoadCheck(path, "assign-and-grade", tabStore, read);

  for (const path of [
    `/subject/${SUBJECT}`,
    `/subject/${SUBJECT}/assignment/${REAL}?menu=studentwork`,
    `/subject/${SUBJECT}/reports/${REAL}`,
    `/school/${SCHOOL}`,
    // Retired in topic A: the tab switches, then A's own check restarts it.
    `/subject/${RETIRED}`,
  ]) {
    assert.deepEqual(check(path), {
      action: "switch",
      topic: "first-subject",
      language: "th",
    });
  }

  // The tab's own pages, real pages and the app root are judged as before.
  assert.deepEqual(check("/subject/ffffffffffffffffffffffff"), { action: "stay" });
  assert.deepEqual(check("/account"), { action: "stay" });
  assert.deepEqual(check("/subject/999999999999999999999999"), {
    action: "restart",
  });
  assert.deepEqual(check(`/school/${REAL}`), { action: "leave" });
  assert.deepEqual(check("/"), { action: "leave" });
  // No store to read (storage blocked): leave, as before.
  assert.deepEqual(
    demoLoadCheck(`/subject/${SUBJECT}`, "assign-and-grade", tabStore, () => {
      throw new Error("blocked");
    }),
    { action: "leave" },
  );
  // Never "switch" to the topic the tab is already in.
  assert.deepEqual(
    demoLoadCheck(`/subject/${SUBJECT}`, "first-subject", tabStore, read),
    { action: "leave" },
  );
});
