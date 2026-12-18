import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_LIVE_SETTINGS,
  hiddenByLive,
  LIVE_END_MINUTES,
  LIVE_END_POINTS,
  playLiveBlock,
  isPlay,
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

test("savesGrades: a class game in Classic style only", () => {
  assert.equal(savesGrades(base), true);
  assert.equal(savesGrades({ ...base, style: "PLAY", end: "TIME", endMinutes: 10 }), false);
  assert.equal(savesGrades({ ...base, style: "PLAY", end: "POINTS", endPoints: 5000 }), false);
  assert.equal(savesGrades({ ...base, access: "PUBLIC" }), false);
});

test("selfStudyNotePercent: only when the game saves grades and the quiz has a pass percent", () => {
  const pass = quiz({ passPercent: 80 });
  assert.equal(selfStudyNotePercent(base, pass), 80);
  assert.equal(
    selfStudyNotePercent({ ...base, style: "PLAY", end: "TIME", endMinutes: 10 }, pass),
    null,
  );
  assert.equal(selfStudyNotePercent({ ...base, access: "PUBLIC" }, pass), null);
  assert.equal(selfStudyNotePercent(base, quiz({ passPercent: null })), null);
  assert.equal(selfStudyNotePercent(base, undefined), null);
});

test("isPlay is true for the Play style only", () => {
  assert.equal(isPlay(base), false);
  assert.equal(isPlay({ ...base, style: "PLAY" }), true);
});

test("withStyle PLAY defaults to TIME 10 minutes and forces speed bonus and phones", () => {
  const s = withStyle({ ...base, speedBonus: false, questionOnPhones: false }, "PLAY");
  assert.equal(s.style, "PLAY");
  assert.equal(s.speedBonus, true);
  assert.equal(s.questionOnPhones, true);
  assert.equal(s.end, "TIME");
  assert.equal(s.endMinutes, 10);
  assert.equal(s.endPoints, null);
});

test("withStyle CLASSIC clears the end fields", () => {
  const play = withEnd(withStyle(base, "PLAY"), "POINTS");
  const s = withStyle(play, "CLASSIC");
  assert.equal(s.style, "CLASSIC");
  assert.equal(s.end, null);
  assert.equal(s.endMinutes, null);
  assert.equal(s.endPoints, null);
});

test("withStyle CLASSIC after PLAY restores both earlier Classic choices", () => {
  const classic = { speedBonus: false, questionOnPhones: false };
  const start = { ...base, ...classic };
  const play = withStyle(start, "PLAY", classic);
  assert.equal(play.speedBonus, true);
  assert.equal(play.questionOnPhones, true);
  const back = withStyle(play, "CLASSIC", classic);
  assert.equal(back.speedBonus, false);
  assert.equal(back.questionOnPhones, false);
  // Choosing Classic again while in Classic keeps the switches as they are.
  const kept = withStyle(start, "CLASSIC", { speedBonus: true, questionOnPhones: true });
  assert.equal(kept.speedBonus, false);
  assert.equal(kept.questionOnPhones, false);
});

test("withStyle PLAY keeps a chosen end", () => {
  const s = withStyle({ ...base, style: "PLAY", end: "POINTS", endPoints: 10000 }, "PLAY");
  assert.equal(s.end, "POINTS");
  assert.equal(s.endPoints, 10000);
});

test("withEnd uses the defaults and nulls the other field", () => {
  const play = withStyle(base, "PLAY");
  const pts = withEnd(play, "POINTS");
  assert.equal(pts.end, "POINTS");
  assert.equal(pts.endPoints, 5000);
  assert.equal(pts.endMinutes, null);
  const time = withEnd(pts, "TIME");
  assert.equal(time.endMinutes, 10);
  assert.equal(time.endPoints, null);
});

test("withEnd keeps a valid earlier choice", () => {
  const s = withEnd({ ...base, style: "PLAY", end: "POINTS", endMinutes: 20 }, "TIME");
  assert.equal(s.endMinutes, 20);
});

test("withEnd does nothing to a Classic game", () => {
  const s = withEnd(base, "TIME");
  assert.equal(s.end, null);
  assert.equal(s.endMinutes, null);
});

test("setupNote: Play always says its scores are not saved, Classic says nothing", () => {
  assert.equal(setupNote(base), null);
  assert.equal(setupNote({ ...base, style: "PLAY", end: "TIME", endMinutes: 5 }), "not-saved");
  assert.equal(setupNote({ ...base, access: "PUBLIC", style: "PLAY", end: "POINTS", endPoints: 3000 }), "not-saved");
});

test("withEnd replaces an invalid stored target with the default", () => {
  const bad = { ...base, style: "PLAY", end: "TIME", endMinutes: 7, endPoints: 1 } as unknown as typeof base;
  assert.equal(withEnd(bad, "TIME").endMinutes, 10);
  assert.equal(withEnd(bad, "POINTS").endPoints, 5000);
});


test("Classic -> Play -> Classic -> Play: end fields start fresh and Classic never carries them", () => {
  const classic = { speedBonus: false, questionOnPhones: false };
  const c0 = { ...base, ...classic };
  const p1 = withEnd(withStyle(c0, "PLAY", classic), "POINTS");
  const pts = withStyle({ ...p1, endPoints: 10000 }, "PLAY", classic);
  assert.equal(pts.end, "POINTS");
  const c1 = withStyle(p1, "CLASSIC", classic);
  assert.deepEqual(
    [c1.end, c1.endMinutes, c1.endPoints],
    [null, null, null],
  );
  const p2 = withStyle(c1, "PLAY", classic);
  assert.deepEqual([p2.end, p2.endMinutes, p2.endPoints], ["TIME", 10, null]);
  // the JSON sent to the server for a Classic game has no stray end value
  assert.equal(JSON.parse(JSON.stringify(c1)).end, null);
});

test("withEnd TIME keeps one of the allowed minutes and never a points value", () => {
  for (const m of LIVE_END_MINUTES) {
    const s = withEnd({ ...withStyle(base, "PLAY"), endMinutes: m }, "TIME");
    assert.equal(s.endMinutes, m);
    assert.equal(s.endPoints, null);
  }
  for (const p of LIVE_END_POINTS) {
    const s = withEnd({ ...withStyle(base, "PLAY"), endPoints: p }, "POINTS");
    assert.equal(s.endPoints, p);
    assert.equal(s.endMinutes, null);
  }
});

test("a public Play game does not save grades either", () => {
  assert.equal(savesGrades({ ...base, access: "PUBLIC", style: "PLAY", end: "TIME", endMinutes: 10 }), false);
});
