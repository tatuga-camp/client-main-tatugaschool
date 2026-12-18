import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { LiveItemEvent, LiveScores, LiveStanding } from "../../interfaces/LiveQuiz";
import { quizLiveLanguage as t } from "../../data/languages";
import HostPlay from "./HostPlay";

const row = (n: number, gameScore: number): LiveStanding => ({
  playerId: `p${n}`,
  name: `Player ${n}`,
  photo: "",
  gameScore,
  place: n,
  placeChange: 0,
});

const scores = (rows: LiveStanding[], playerCount = rows.length): LiveScores => ({
  top: rows,
  playerCount,
  serverNow: 0,
});

const party = (name: string) => ({ playerId: name, name, photo: "", before: 900, after: 700 });
const prank = (id: string, by: string, to: string): LiveItemEvent => ({
  id,
  kind: "steal",
  by: party(by),
  to: party(to),
  amount: 200,
  at: 0,
});

test("HostPlay, TIME: the countdown, every row best first, no question", () => {
  const html = renderToStaticMarkup(
    <HostPlay
      lang="en"
      end="TIME"
      endPoints={null}
      clockLabel="06:12"
      scores={scores([row(1, 3200), row(2, 2100), row(3, 900)])}
      items={[]}
    />,
  );
  assert.ok(html.includes(t.timeLeft("en", "06:12")));
  const names = [...html.matchAll(/Player (\d)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(names)], ["1", "2", "3"]);
  assert.ok(html.includes("3,200"));
  assert.ok(!html.includes('role="progressbar"'), "no bars in a TIME game");
  assert.ok(!html.includes(t.playMore("en", 1)));
});

test("HostPlay, POINTS: the target and a bar per row filling towards it", () => {
  const html = renderToStaticMarkup(
    <HostPlay
      lang="en"
      end="POINTS"
      endPoints={5000}
      clockLabel={null}
      scores={scores([row(1, 2500), row(2, 0)])}
      items={[]}
    />,
  );
  assert.ok(html.includes(t.firstTo("en", 5000)));
  const bars = [...html.matchAll(/role="progressbar"[^>]*aria-valuenow="(\d+)"/g)].map((m) => m[1]);
  assert.deepEqual(bars, ["50", "0"]);
});

test("HostPlay: '+ N more' when more players than rows", () => {
  const rows = Array.from({ length: 30 }, (_, i) => row(i + 1, 3000 - i));
  const html = renderToStaticMarkup(
    <HostPlay
      lang="en"
      end="TIME"
      endPoints={null}
      clockLabel="10:00"
      scores={scores(rows, 42)}
      items={[]}
    />,
  );
  assert.ok(html.includes(t.playMore("en", 12)));
});

test("HostPlay: before the first score list, the waiting line", () => {
  const html = renderToStaticMarkup(
    <HostPlay
      lang="th"
      end="TIME"
      endPoints={null}
      clockLabel="10:00"
      scores={null}
      items={[]}
    />,
  );
  assert.ok(html.includes(t.playScoresWaiting("th")));
  // Nothing about players "more" than an empty list before it arrives.
  assert.ok(!html.includes(t.playMore("th", 4)));
  assert.ok(!/\+ \d|และอีก/.test(html));
});

test("HostPlay: right after Start the list shows every player at 0, with no '+ N more'", () => {
  const html = renderToStaticMarkup(
    <HostPlay
      lang="en"
      end="TIME"
      endPoints={null}
      clockLabel="10:00"
      scores={scores([row(1, 0), row(2, 0), row(3, 0)])}
      items={[]}
    />,
  );
  const names = [...html.matchAll(/Player (\d)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(names)], ["1", "2", "3"]);
  assert.ok(!html.includes(t.playScoresWaiting("en")));
  assert.ok(!html.includes("more"));
});

test("HostPlay: the latest pranks, newest first, at most 5", () => {
  const items = ["a", "b", "c", "d", "e", "f"].map((id, i) => prank(id, `By${i}`, `To${i}`));
  const html = renderToStaticMarkup(
    <HostPlay
      lang="en"
      end="TIME"
      endPoints={null}
      clockLabel="10:00"
      scores={scores([row(1, 10)])}
      items={items}
    />,
  );
  assert.ok(html.includes(t.latestPranks("en")));
  assert.ok(html.includes("By5"));
  assert.ok(!html.includes("By0"), "only the last 5");
  assert.ok(html.indexOf("By5") < html.indexOf("By1"), "newest first");
});

test("HostPlay: no pranks yet says so", () => {
  const html = renderToStaticMarkup(
    <HostPlay
      lang="en"
      end="TIME"
      endPoints={null}
      clockLabel="10:00"
      scores={null}
      items={[]}
    />,
  );
  assert.ok(html.includes(t.noPranksYet("en")));
});

test("HostPlay sorts rows by place even when the list arrives out of order", () => {
  const html = renderToStaticMarkup(
    <HostPlay
      lang="en"
      end="TIME"
      endPoints={null}
      clockLabel="05:00"
      scores={scores([row(3, 10), row(1, 300), row(2, 200)])}
      items={[]}
    />,
  );
  const names = [...html.matchAll(/Player (\d)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(names)], ["1", "2", "3"]);
});

test("HostPlay: the last minute turns the clock yellow, otherwise not", () => {
  const render = (urgent: boolean) =>
    renderToStaticMarkup(
      <HostPlay
        lang="en"
        end="TIME"
        endPoints={null}
        clockLabel="00:30"
        clockUrgent={urgent}
        scores={null}
        items={[]}
      />,
    );
  assert.ok(render(true).includes("text-warning-color"));
  assert.ok(!/role="timer"[^>]*text-warning-color/.test(render(false)));
});

test("HostPlay: a TIME game without a clock label, and a POINTS game without a target, still render", () => {
  const a = renderToStaticMarkup(
    <HostPlay lang="en" end="TIME" endPoints={null} clockLabel={null}
      scores={scores([row(1, 5)])} items={[]} />,
  );
  assert.ok(!a.includes('role="timer"'));
  const b = renderToStaticMarkup(
    <HostPlay lang="en" end="POINTS" endPoints={null} clockLabel={null}
      scores={scores([row(1, 5)])} items={[]} />,
  );
  assert.ok(!b.includes('role="progressbar"'));
  assert.ok(b.includes("Player 1"));
});

test("HostPlay: '+ N more' uses the score list's player count over the page's", () => {
  const html = renderToStaticMarkup(
    <HostPlay lang="en" end="TIME" endPoints={null} clockLabel="01:00"
      scores={scores([row(1, 5)], 8)} items={[]} />,
  );
  assert.ok(html.includes(t.playMore("en", 7)));
});
