import { test } from "node:test";
import assert from "node:assert/strict";
import { quizLanguage, quizLiveLanguage } from "../../data/languages";
import { quizErrorAlertOptions } from "./quizErrorAlert";

test("a 400 from the score override surfaces the server's error and message", () => {
  const opts = quizErrorAlertOptions(
    {
      statusCode: 400,
      error: "Bad Request",
      message: "Score must be between 0 and 2",
    },
    "en",
  );
  assert.equal(opts.title, "Bad Request");
  assert.equal(opts.text, "Score must be between 0 and 2");
  assert.equal(opts.icon, "error");
});

test("a 409 QUIZ_LOCKED gets the localized lock message", () => {
  const opts = quizErrorAlertOptions(
    { statusCode: 409, error: "Conflict", message: "QUIZ_LOCKED" },
    "en",
  );
  assert.equal(opts.icon, "warning");
  assert.notEqual(opts.title, "Conflict");
});

test("a 409 QUIZ_GENERATING gets the localized generation-lock message", () => {
  const opts = quizErrorAlertOptions(
    { statusCode: 409, error: "Conflict", message: "QUIZ_GENERATING" },
    "en",
  );
  assert.equal(opts.icon, "warning");
  assert.equal(opts.title, quizLanguage.generationLocked("en"));
  assert.equal(opts.text, undefined);
});

test("an unknown error still produces an alert", () => {
  assert.equal(quizErrorAlertOptions(undefined, "en").title, "Error");
});

test("a 409 QUIZ_LIVE_RUNNING gets the localized live-game lock message", () => {
  for (const lang of ["en", "th"] as const) {
    const opts = quizErrorAlertOptions(
      { statusCode: 409, error: "Conflict", message: "QUIZ_LIVE_RUNNING" },
      lang,
    );
    assert.equal(opts.icon, "warning");
    assert.equal(opts.title, quizLiveLanguage.editLockedByLive(lang));
    assert.equal(opts.text, undefined);
  }
});
