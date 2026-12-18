import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_LIVE_SETTINGS,
  hiddenByLive,
  LIVE_END_MINUTES,
  LIVE_END_POINTS,
  playLiveBlock,
  repeats,
  savesGrades,
  selfStudyNotePercent,
  setupNote,
  withEnd,
  withStyle,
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

const base = DEFAULT_LIVE_SETTINGS;

test("end choices", () => {
  assert.deepEqual(LIVE_END_MINUTES, [5, 10, 15, 20]);
  assert.deepEqual(LIVE_END_POINTS, [3000, 5000, 10000]);
});

test("savesGrades: class game that ends once, in both styles", () => {
  assert.equal(savesGrades(base), true);
  assert.equal(savesGrades({ ...base, end: "ONCE" }), true);
  assert.equal(savesGrades({ ...base, style: "PLAY", end: "ONCE" }), true);
  assert.equal(savesGrades({ ...base, style: "PLAY", end: "TIME", endMinutes: 10 }), false);
  assert.equal(savesGrades({ ...base, style: "PLAY", end: "POINTS", endPoints: 5000 }), false);
  assert.equal(savesGrades({ ...base, access: "PUBLIC" }), false);
});

test("selfStudyNotePercent: only when the game saves grades and the quiz has a pass percent", () => {
  const pass = quiz({ passPercent: 80 });
  assert.equal(selfStudyNotePercent(base, pass), 80);
  assert.equal(
    selfStudyNotePercent({ ...base, style: "PLAY", end: "ONCE" }, pass),
    80,
  );
  assert.equal(
    selfStudyNotePercent({ ...base, style: "PLAY", end: "TIME", endMinutes: 10 }, pass),
    null,
  );
  assert.equal(
    selfStudyNotePercent({ ...base, style: "PLAY", end: "POINTS", endPoints: 5000 }, pass),
    null,
  );
  assert.equal(selfStudyNotePercent({ ...base, access: "PUBLIC" }, pass), null);
  assert.equal(selfStudyNotePercent(base, quiz({ passPercent: null })), null);
  assert.equal(selfStudyNotePercent(base, undefined), null);
});

test("repeats is true for TIME and POINTS only", () => {
  assert.equal(repeats(base), false);
  assert.equal(repeats({ ...base, end: "ONCE" }), false);
  assert.equal(repeats({ ...base, end: "TIME" }), true);
  assert.equal(repeats({ ...base, end: "POINTS" }), true);
});

test("withStyle PLAY forces the speed bonus and ONCE", () => {
  const s = withStyle({ ...base, speedBonus: false }, "PLAY");
  assert.equal(s.style, "PLAY");
  assert.equal(s.speedBonus, true);
  assert.equal(s.end, "ONCE");
  assert.equal(s.endMinutes, null);
  assert.equal(s.endPoints, null);
});

test("withStyle CLASSIC resets the end and clears targets", () => {
  const play = withEnd(withStyle(base, "PLAY"), "TIME");
  const s = withStyle(play, "CLASSIC");
  assert.equal(s.style, "CLASSIC");
  assert.equal(s.end, "ONCE");
  assert.equal(s.endMinutes, null);
  assert.equal(s.endPoints, null);
});

test("withStyle CLASSIC after PLAY restores the teacher's Classic speed bonus", () => {
  const classicOff = { ...base, speedBonus: false };
  const play = withStyle(classicOff, "PLAY", classicOff.speedBonus);
  assert.equal(play.speedBonus, true);
  const back = withStyle(play, "CLASSIC", false);
  assert.equal(back.style, "CLASSIC");
  assert.equal(back.speedBonus, false);
  // A teacher who left it on gets it on.
  assert.equal(withStyle(withStyle(base, "PLAY", true), "CLASSIC", true).speedBonus, true);
  // Choosing Classic again while in Classic keeps the switch as it is.
  assert.equal(withStyle(classicOff, "CLASSIC", true).speedBonus, false);
});

test("withStyle PLAY keeps a chosen end", () => {
  const s = withStyle({ ...base, style: "PLAY", end: "POINTS", endPoints: 10000 }, "PLAY");
  assert.equal(s.end, "POINTS");
  assert.equal(s.endPoints, 10000);
});

test("withEnd uses the defaults and nulls the other field", () => {
  const play = withStyle(base, "PLAY");
  const time = withEnd(play, "TIME");
  assert.equal(time.end, "TIME");
  assert.equal(time.endMinutes, 10);
  assert.equal(time.endPoints, null);
  const pts = withEnd(time, "POINTS");
  assert.equal(pts.endPoints, 5000);
  assert.equal(pts.endMinutes, null);
  const once = withEnd(pts, "ONCE");
  assert.equal(once.endMinutes, null);
  assert.equal(once.endPoints, null);
});

test("withEnd keeps a valid earlier choice", () => {
  const s = withEnd({ ...base, style: "PLAY", end: "ONCE", endMinutes: 20 }, "TIME");
  assert.equal(s.endMinutes, 20);
});

test("withEnd does nothing to a Classic game", () => {
  const s = withEnd(base, "TIME");
  assert.equal(s.end, "ONCE");
  assert.equal(s.endMinutes, null);
});

test("setupNote", () => {
  assert.equal(setupNote(base), null);
  assert.equal(setupNote({ ...base, style: "PLAY", end: "ONCE" }), "play-grades");
  assert.equal(setupNote({ ...base, style: "PLAY", end: "TIME", endMinutes: 5 }), "not-saved");
  assert.equal(setupNote({ ...base, style: "PLAY", end: "POINTS", endPoints: 3000 }), "not-saved");
  // Play, once, in a public game: scores are not saved anyway, no grade promise.
  assert.equal(setupNote({ ...base, access: "PUBLIC", style: "PLAY", end: "ONCE" }), null);
});

test("withEnd replaces an invalid stored target with the default", () => {
  const bad = { ...base, style: "PLAY", end: "ONCE", endMinutes: 7, endPoints: 1 } as unknown as typeof base;
  assert.equal(withEnd(bad, "TIME").endMinutes, 10);
  assert.equal(withEnd(bad, "POINTS").endPoints, 5000);
});

test("withStyle PLAY from a Classic game yields a valid Play game and never saves a repeating game", () => {
  const s = withEnd(withStyle({ ...base, speedBonus: false }, "PLAY"), "POINTS");
  assert.equal(s.speedBonus, true);
  assert.equal(s.endPoints, 5000);
  assert.equal(savesGrades(s), false);
  assert.equal(savesGrades(withEnd(s, "ONCE")), true);
});
