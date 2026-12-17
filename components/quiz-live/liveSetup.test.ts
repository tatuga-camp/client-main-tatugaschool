import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_LIVE_SETTINGS,
  hiddenByLive,
  playLiveBlock,
} from "./liveSetup";
import type { QuizSettings } from "../../interfaces/Quiz";

const ok = {
  questionCount: 3,
  published: true,
  access: "SUBJECT" as const,
  archived: false,
  generating: false,
};

const quiz = (patch: Partial<QuizSettings> = {}): QuizSettings => ({
  scoringMode: "PARTIAL",
  timeLimitMinutes: null,
  shuffleQuestions: false,
  shuffleOptions: false,
  testMode: false,
  showAnswersAfterSubmit: true,
  ...patch,
});

test("defaults match the spec", () => {
  assert.deepEqual(DEFAULT_LIVE_SETTINGS, {
    access: "SUBJECT",
    questionOnPhones: true,
    speedBonus: true,
    sound: true,
    secondsPerQuestion: 20,
    style: "CLASSIC",
  });
});

test("playLiveBlock returns each reason, and null when playable", () => {
  assert.equal(playLiveBlock(ok), null);
  assert.equal(playLiveBlock({ ...ok, questionCount: 0 }), "empty");
  assert.equal(playLiveBlock({ ...ok, published: false }), "needs-published");
  assert.equal(playLiveBlock({ ...ok, archived: true }), "archived");
  assert.equal(playLiveBlock({ ...ok, generating: true }), "generating");
});

test("a public game can use a Draft", () => {
  assert.equal(playLiveBlock({ ...ok, published: false, access: "PUBLIC" }), null);
});

test("an empty quiz is 'empty' even when it is a Draft", () => {
  assert.equal(playLiveBlock({ ...ok, questionCount: 0, published: false }), "empty");
});

test("hiddenByLive is true for each hiding setting alone", () => {
  assert.equal(hiddenByLive(quiz({ testMode: true }), true), true);
  assert.equal(hiddenByLive(quiz({ showAnswersAfterSubmit: false }), true), true);
  assert.equal(hiddenByLive(quiz(), false), true);
});

test("hiddenByLive is false when nothing hides", () => {
  assert.equal(hiddenByLive(quiz(), true), false);
});

test("createLiveError maps the server's create refusals and nothing else", async () => {
  const { createLiveError } = await import("./liveSetup");
  assert.equal(createLiveError({ statusCode: 400, message: "LIVE_QUIZ_EMPTY" }), "empty");
  assert.equal(createLiveError({ statusCode: 400, message: "LIVE_NEEDS_PUBLISHED" }), "needs-published");
  assert.equal(createLiveError({ statusCode: 409, message: "LIVE_ALREADY_RUNNING" }), "already-running");
  // A class game in a locked or archived subject (server live-quiz.service create).
  assert.equal(
    createLiveError({ statusCode: 403, message: "Subject is locked. Cannot make any changes!" }),
    "locked",
  );
  assert.equal(
    createLiveError({ statusCode: 403, message: "Subject is archived. It is read-only." }),
    "archived",
  );
  assert.equal(createLiveError({ statusCode: 403, message: "Forbidden" }), null);
  assert.equal(createLiveError({ statusCode: 500, message: "Internal server error" }), null);
  assert.equal(createLiveError(undefined), null);
});
