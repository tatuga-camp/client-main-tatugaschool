import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { LivePhase, LiveState } from "../../interfaces/LiveQuiz";
import { quizLiveLanguage as t } from "../../data/languages";
import HostStage from "./HostStage";

const noop = () => {};

const state = (phase: LivePhase, paused = false): LiveState => ({
  gameId: "g",
  title: "Quiz",
  phase,
  settings: {
    access: "SUBJECT",
    questionOnPhones: true,
    speedBonus: true,
    sound: true,
    secondsPerQuestion: 20,
    style: "CLASSIC",
  },
  questionIndex: phase === "lobby" ? -1 : 0,
  questionCount: 3,
  question: null,
  openedAt: null,
  deadlineAt: null,
  serverNow: 0,
  playerCount: 2,
  answeredCount: 0,
  paused,
  hostConnected: true,
  waitingCount: 0,
  seq: 1,
});

const render = (s: LiveState) =>
  renderToStaticMarkup(
    <HostStage
      lang="en"
      state={s}
      status="live"
      sceneKey="k"
      soundOn
      onToggleSound={noop}
      onPause={noop}
      onResume={noop}
      onSkip={noop}
      onEnd={noop}
      players={[]}
      onKick={noop}
    >
      <div />
    </HostStage>,
  );

const has = (html: string, label: string) => html.includes(`aria-label="${label}"`);

test("HostStage offers Skip in intro, watch, open and closed, and nowhere else", () => {
  for (const phase of ["intro", "watch", "open", "closed"] as LivePhase[]) {
    assert.ok(has(render(state(phase)), t.skip("en")), phase);
  }
  for (const phase of ["lobby", "reveal", "board", "final", "ended"] as LivePhase[]) {
    assert.ok(!has(render(state(phase)), t.skip("en")), phase);
  }
});

test("HostStage hides Pause while a question is open", () => {
  assert.ok(!has(render(state("open")), t.pause("en")));
  for (const phase of ["intro", "watch", "closed", "reveal", "board"] as LivePhase[]) {
    assert.ok(has(render(state(phase)), t.pause("en")), phase);
  }
});

test("HostStage shows Resume instead of Pause while paused", () => {
  const html = render(state("board", true));
  assert.ok(has(html, t.resume("en")));
  assert.ok(!has(html, t.pause("en")));
});

test("HostStage shows no target pill on a Classic scene, even with stale end settings", () => {
  const s = state("open");
  const html = render({ ...s, settings: { ...s.settings, end: "POINTS", endPoints: 5000 } as LiveState["settings"] });
  assert.ok(!html.includes(t.firstTo("en", 5000)));
  assert.ok(!html.includes("left"));
});

test("HostStage in play: title, players, sound, End game and fullscreen; no Skip, Pause or Next", () => {
  const s = state("play");
  const html = render({
    ...s,
    questionIndex: -1,
    settings: { ...s.settings, style: "PLAY", end: "TIME", endMinutes: 10, endPoints: null },
  });
  assert.ok(!has(html, t.skip("en")));
  assert.ok(!has(html, t.pause("en")));
  assert.ok(!has(html, t.resume("en")));
  assert.ok(!html.includes(`>${t.next("en")}<`));
  assert.ok(has(html, t.endGame("en")));
  assert.ok(has(html, t.soundOn("en")));
  assert.ok(has(html, t.fullscreen("en")));
  assert.ok(html.includes(">Quiz<"), "the title, not a question number");
  assert.ok(html.includes(t.playersCount("en", 2)));
});
