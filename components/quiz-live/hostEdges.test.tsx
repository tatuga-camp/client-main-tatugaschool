import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type {
  LivePhase,
  LiveQuestion,
  LiveReveal,
  LiveStanding,
  LiveState,
} from "../../interfaces/LiveQuiz";
import { quizLiveLanguage as t } from "../../data/languages";
import HostBoard from "./HostBoard";
import HostQuestion from "./HostQuestion";
import HostReveal from "./HostReveal";
import HostStage from "./HostStage";

const noop = () => {};

const question = (o: Partial<LiveQuestion> = {}): LiveQuestion => ({
  index: 0,
  type: "SINGLE",
  prompt: "2 + 2 = ?",
  attachment: null,
  choices: [
    { text: "3", imageUrl: null },
    { text: "4", imageUrl: null },
    { text: "5", imageUrl: null },
  ],
  blankCount: 0,
  buttonsOk: true,
  ...o,
});

const choiceItems = (html: string) => [...html.matchAll(/<li[^>]*>/g)].map((m) => m[0]);

test("HostReveal dims nothing until the reveal arrives, then dims only the wrong choices", () => {
  const before = renderToStaticMarkup(
    <HostReveal lang="en" question={question()} reveal={null} onNext={noop} busy={false} />,
  );
  const items = choiceItems(before);
  assert.equal(items.length, 3);
  for (const li of items) {
    assert.ok(!li.includes("opacity:0.3"), `not dimmed before the reveal: ${li}`);
    assert.ok(!li.includes("outline-white"), `no right answer before the reveal: ${li}`);
  }

  const reveal: LiveReveal = {
    questionIndex: 0,
    correctChoices: [1],
    acceptedAnswers: [],
    choiceCounts: [1, 5, 0],
    top: [],
  };
  const after = choiceItems(
    renderToStaticMarkup(
      <HostReveal lang="en" question={question()} reveal={reveal} onNext={noop} busy={false} />,
    ),
  );
  assert.ok(after[0].includes("opacity:0.3"));
  assert.ok(!after[1].includes("opacity:0.3"));
  assert.ok(after[1].includes("outline-white"));
  assert.ok(after[2].includes("opacity:0.3"));
});

test("HostReveal: a MULTIPLE question marks every right choice", () => {
  const reveal: LiveReveal = {
    questionIndex: 0,
    correctChoices: [0, 2],
    acceptedAnswers: [],
    choiceCounts: [4, 1, 4],
    top: [],
  };
  const html = renderToStaticMarkup(
    <HostReveal
      lang="en"
      question={question({ type: "MULTIPLE" })}
      reveal={reveal}
      onNext={noop}
      busy={false}
    />,
  );
  assert.equal((html.match(/outline outline-4 outline-white/g) ?? []).length, 2);
});

test("HostQuestion turns the bar red only in the last 3 seconds", () => {
  const at = (ms: number) =>
    renderToStaticMarkup(
      <HostQuestion
        lang="en"
        question={question()}
        answeredCount={0}
        playerCount={1}
        remainingMs={ms}
        totalMs={20000}
        closed={false}
      />,
    );
  assert.ok(at(3001).includes("bg-warning-color"));
  assert.ok(!at(3001).includes("h-full origin-left rounded-full bg-error-color"));
  assert.ok(at(3000).includes("h-full origin-left rounded-full bg-error-color"));
  // The bar drains with the time left.
  assert.ok(at(10000).includes("scaleX(0.5)"));
});

test("HostQuestion with no choices left and no attachment does not crash", () => {
  const html = renderToStaticMarkup(
    <HostQuestion
      lang="th"
      question={question({ choices: [] })}
      answeredCount={0}
      playerCount={0}
      remainingMs={0}
      totalMs={0}
      closed={false}
    />,
  );
  assert.ok(html.includes("2 + 2 = ?"));
  // No deadline yet: the bar is empty, not NaN.
  assert.ok(html.includes("scaleX(0)"));
});

const st = (playerId: string, place: number, placeChange: number, name = `P ${playerId}`): LiveStanding => ({
  playerId,
  name,
  photo: "",
  gameScore: 1000 - place,
  place,
  placeChange,
});

test("HostBoard keeps a very long Thai name on one truncated line", () => {
  const name = "ณัฐพงศ์ศักดิ์สิทธิ์".repeat(20);
  const html = renderToStaticMarkup(
    <HostBoard lang="th" questionNumber={1} top={[st("a", 1, 0, name)]} onNext={noop} busy={false} />,
  );
  assert.ok(html.includes(`<span class="min-w-0 flex-1 truncate">${name}</span>`));
});

test("HostBoard shows players level on points (shared place) without dropping a row", () => {
  const top = [st("a", 1, 0), st("b", 1, 0), st("c", 3, 0), st("d", 4, 0), st("e", 5, 0)];
  const html = renderToStaticMarkup(
    <HostBoard lang="en" questionNumber={3} top={top} onNext={noop} busy={false} />,
  );
  const names = [...html.matchAll(/>P ([a-e])</g)].map((m) => m[1]);
  assert.deepEqual([...names].sort(), ["a", "b", "c", "d", "e"]);
});

const state = (phase: LivePhase, o: Partial<LiveState> = {}): LiveState => ({
  gameId: "g",
  title: "แบบทดสอบวิทยาศาสตร์",
  phase,
  settings: {
    access: "SUBJECT",
    questionOnPhones: true,
    speedBonus: true,
    sound: true,
    secondsPerQuestion: 20,
    style: "CLASSIC",
  },
  questionIndex: phase === "lobby" ? -1 : 4,
  questionCount: 12,
  question: null,
  openedAt: null,
  deadlineAt: null,
  serverNow: 0,
  playerCount: 18,
  answeredCount: 0,
  paused: false,
  hostConnected: true,
  waitingCount: 0,
  seq: 1,
  ...o,
});

const stage = (s: LiveState, soundOn = true, status: "live" | "reconnecting" = "live") =>
  renderToStaticMarkup(
    <HostStage
      lang="th"
      state={s}
      status={status}
      sceneKey="k"
      soundOn={soundOn}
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

test("HostStage top bar: question n of m while playing, the title in the lobby, and the player count", () => {
  const playing = stage(state("open"));
  assert.ok(playing.includes(t.questionOf("th", 5, 12)));
  assert.ok(playing.includes(t.playersCount("th", 18)));
  const lobby = stage(state("lobby"));
  assert.ok(lobby.includes("แบบทดสอบวิทยาศาสตร์"));
  assert.ok(!lobby.includes(t.questionOf("th", 0, 12)));
});

test("HostStage: sound toggle label follows the setting; End is gone once the game ended", () => {
  assert.ok(stage(state("board"), true).includes(`aria-label="${t.soundOn("th")}"`));
  assert.ok(stage(state("board"), false).includes(`aria-label="${t.soundOff("th")}"`));
  assert.ok(stage(state("final")).includes(`aria-label="${t.endGame("th")}"`));
  assert.ok(!stage(state("ended")).includes(`aria-label="${t.endGame("th")}"`));
});

test("HostStage shows the paused cover only in game, and the reconnecting strip", () => {
  const cover = `<span class="text-5xl font-bold">${t.paused("th")}</span>`;
  assert.ok(stage(state("board", { paused: true })).includes(cover));
  assert.ok(!stage(state("board")).includes(cover));
  // Paused flag outside the game (lobby) draws no cover.
  assert.ok(!stage(state("lobby", { paused: true })).includes(cover));
  assert.ok(stage(state("board"), true, "reconnecting").includes(t.reconnecting("th")));
  assert.ok(!stage(state("board")).includes(t.reconnecting("th")));
});

test("HostStage in a repeating game shows 'Question n' without a total, plus the target pill", () => {
  const base = state("open");
  const pts = stage({
    ...base,
    settings: { ...base.settings, style: "PLAY", end: "POINTS", endPoints: 5000 },
  });
  assert.ok(pts.includes(t.questionN("th", 5)));
  assert.ok(!pts.includes(t.questionOf("th", 5, 12)));
  assert.ok(pts.includes(t.firstTo("th", 5000)));
  const timed = stage({
    ...base,
    settings: { ...base.settings, style: "PLAY", end: "TIME", endMinutes: 10 },
    endsAt: Date.now() - 5000,
  });
  assert.ok(timed.includes(t.lastRound("th")));
});
