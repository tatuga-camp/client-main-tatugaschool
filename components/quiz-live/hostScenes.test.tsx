import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type {
  LiveQuestion,
  LiveReveal,
  LiveStanding,
} from "../../interfaces/LiveQuiz";
import { quizLiveLanguage as t } from "../../data/languages";
import HostQuestion from "./HostQuestion";
import HostReveal from "./HostReveal";
import HostBoard from "./HostBoard";
import HostIntro from "./HostIntro";
import HostWatch from "./HostWatch";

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

const letters = (html: string) =>
  [...html.matchAll(/rounded-lg bg-white\/25 px-1\.5[^"]*">([A-Z]+)</g)].map((m) => m[1]);

test("HostQuestion shows every choice of a 20-choice question with letters A..T", () => {
  const choices = Array.from({ length: 20 }, (_, i) => ({ text: `c${i}`, imageUrl: null }));
  const html = renderToStaticMarkup(
    <HostQuestion
      lang="en"
      question={question({ choices })}
      answeredCount={0}
      playerCount={3}
      remainingMs={20000}
      totalMs={20000}
      closed={false}
    />,
  );
  assert.deepEqual(letters(html), "ABCDEFGHIJKLMNOPQRST".split(""));
  // The fifth choice takes the first colour again.
  assert.match(html, /bg-error-color[^"]*"[^>]*>(?:(?!<li).)*>E</s);
});

test("HostQuestion keeps a 5000-character Thai prompt in a scrolling box", () => {
  const prompt = "ก่อนเริ่มทำแบบทดสอบ ".repeat(250).slice(0, 5000);
  const html = renderToStaticMarkup(
    <HostQuestion
      lang="th"
      question={question({ prompt })}
      answeredCount={1}
      playerCount={2}
      remainingMs={5000}
      totalMs={20000}
      closed={false}
    />,
  );
  assert.ok(html.includes(prompt));
  assert.match(html, /max-h-\[30vh\] overflow-y-auto[^"]*break-words/);
  assert.ok(html.includes(t.answeredCount("th", 1, 2)));
});

test("HostQuestion: seconds round up, time's up shows 0 and the label", () => {
  const open = renderToStaticMarkup(
    <HostQuestion
      lang="en"
      question={question()}
      answeredCount={0}
      playerCount={1}
      remainingMs={4001}
      totalMs={20000}
      closed={false}
    />,
  );
  assert.match(open, />5<\/span>/);
  const timeUp = t.timeUp("en").replace(/'/g, "&#x27;");
  assert.ok(!open.includes(timeUp));
  const closed = renderToStaticMarkup(
    <HostQuestion
      lang="en"
      question={question()}
      answeredCount={0}
      playerCount={1}
      remainingMs={0}
      totalMs={20000}
      closed
    />,
  );
  assert.ok(closed.includes(timeUp));
  assert.match(closed, />0<\/span>/);
});

test("HostQuestion: fill-in shows one box per blank and no choices", () => {
  const html = renderToStaticMarkup(
    <HostQuestion
      lang="en"
      question={question({ type: "FILL_BLANK", choices: [], blankCount: 3 })}
      answeredCount={0}
      playerCount={1}
      remainingMs={1000}
      totalMs={20000}
      closed={false}
    />,
  );
  assert.equal((html.match(/border-dashed/g) ?? []).length, 3);
  assert.deepEqual(letters(html), []);
});

test("HostQuestion: a fill-in prompt draws its {{id}} tokens as gaps numbered by first appearance", () => {
  const prompt = "She {{b2}} in Bangkok, {{a1}} there, and {{b2}} again.";
  const fill = question({ type: "FILL_BLANK", prompt, choices: [], blankCount: 2 });
  const open = renderToStaticMarkup(
    <HostQuestion
      lang="en"
      question={fill}
      answeredCount={0}
      playerCount={1}
      remainingMs={1000}
      totalMs={20000}
      closed={false}
    />,
  );
  const reveal = renderToStaticMarkup(
    <HostReveal lang="en" question={fill} reveal={null} onNext={noop} busy={false} />,
  );
  for (const html of [open, reveal]) {
    assert.ok(!html.includes("{{"), "no raw blank token on the projector");
    assert.deepEqual(
      [...html.matchAll(/>\((\d+)\)</g)].map((m) => m[1]),
      ["1", "2", "1"],
    );
    assert.ok(html.includes("She "));
    assert.ok(html.includes(" again."));
  }
});

test("HostQuestion: a choice prompt with braces is shown as written", () => {
  const html = renderToStaticMarkup(
    <HostQuestion
      lang="en"
      question={question({ prompt: "Is {{x}} a set?" })}
      answeredCount={0}
      playerCount={1}
      remainingMs={1000}
      totalMs={20000}
      closed={false}
    />,
  );
  assert.ok(html.includes("Is {{x}} a set?"));
});

test("HostQuestion: a PDF is a button, a picture sits beside the question", () => {
  const pdf = renderToStaticMarkup(
    <HostQuestion
      lang="en"
      question={question({
        attachment: { url: "https://x/a.pdf", name: "a.pdf", kind: "PDF", mimeType: "application/pdf" },
      })}
      answeredCount={0}
      playerCount={1}
      remainingMs={1000}
      totalMs={20000}
      closed={false}
    />,
  );
  assert.ok(pdf.includes(t.openPdf("en")));
  const img = renderToStaticMarkup(
    <HostQuestion
      lang="en"
      question={question({
        attachment: { url: "https://x/a.png", name: "a.png", kind: "IMAGE", mimeType: "image/png" },
      })}
      answeredCount={0}
      playerCount={1}
      remainingMs={1000}
      totalMs={20000}
      closed={false}
    />,
  );
  assert.ok(img.includes('src="https://x/a.png"'));
  assert.ok(img.includes(t.zoomPicture("en")));
});

test("HostReveal marks only the right choices and shows how many picked each", () => {
  const reveal: LiveReveal = {
    questionIndex: 0,
    correctChoices: [1],
    acceptedAnswers: [],
    choiceCounts: [2, 7, 0],
    top: [],
  };
  const html = renderToStaticMarkup(
    <HostReveal lang="en" question={question()} reveal={reveal} onNext={noop} busy={false} />,
  );
  assert.equal((html.match(/outline outline-4 outline-white/g) ?? []).length, 1);
  // The outlined choice is B.
  assert.match(html, /outline-white"[^>]*>(?:(?!<li).)*>B</s);
  assert.match(html, />7<svg/);
});

test("HostReveal: fill-in lists the accepted answers per blank", () => {
  const reveal: LiveReveal = {
    questionIndex: 0,
    correctChoices: [],
    acceptedAnswers: [["แมว", "cat"], ["dog"]],
    choiceCounts: [],
    top: [],
  };
  const html = renderToStaticMarkup(
    <HostReveal
      lang="th"
      question={question({ type: "FILL_BLANK", choices: [], blankCount: 2 })}
      reveal={reveal}
      onNext={noop}
      busy={false}
    />,
  );
  assert.ok(html.includes("แมว / cat"));
  assert.ok(html.includes(t.blankLabel("th", 2)));
});

const st = (playerId: string, place: number, placeChange: number, gameScore: number): LiveStanding => ({
  playerId,
  name: `P ${playerId}`,
  photo: "",
  gameScore,
  place,
  placeChange,
});

test("HostBoard starts rows at their old places (placeChange > 0 = moved up)", () => {
  // b moved from 2nd to 1st, a from 1st to 2nd.
  const top = [st("b", 1, 1, 1800), st("a", 2, -1, 1500), st("c", 3, 0, 900)];
  const html = renderToStaticMarkup(
    <HostBoard lang="en" questionNumber={2} top={top} onNext={noop} busy={false} />,
  );
  const order = [...html.matchAll(/>P ([abc])</g)].map((m) => m[1]);
  assert.deepEqual(order, ["a", "b", "c"]);
});

test("HostBoard with no standings says so and still offers Next", () => {
  const html = renderToStaticMarkup(
    <HostBoard lang="th" questionNumber={1} top={[]} onNext={noop} busy={false} />,
  );
  assert.ok(html.includes(t.noScoresYet("th")));
  assert.ok(html.includes(t.afterQuestion("th", 1)));
});

test("HostIntro shows 'Question n of m' and starts at 3", () => {
  const html = renderToStaticMarkup(
    <HostIntro lang="en" questionNumber={4} questionCount={12} paused={false} />,
  );
  assert.ok(html.includes(t.questionOf("en", 4, 12)));
  assert.match(html, />3<\/span>/);
});

test("HostWatch plays a video with Start answering and Play again", () => {
  const html = renderToStaticMarkup(
    <HostWatch
      lang="en"
      question={question({
        attachment: { url: "https://x/v.mp4", name: "v.mp4", kind: "VIDEO", mimeType: "video/mp4" },
      })}
      paused={false}
      onDone={noop}
    />,
  );
  assert.ok(html.includes("<video"));
  assert.ok(html.includes(t.startAnswering("en")));
  assert.ok(html.includes(t.playAgain("en")));
});

test("HostWatch: a fill-in prompt draws its {{id}} tokens as numbered gaps", () => {
  const html = renderToStaticMarkup(
    <HostWatch
      lang="en"
      question={question({
        type: "FILL_BLANK",
        prompt: "Listen, then fill {{a1}} and {{b2}}.",
        choices: [],
        blankCount: 2,
        attachment: { url: "https://x/a.mp3", name: "a.mp3", kind: "AUDIO", mimeType: "audio/mpeg" },
      })}
      paused={false}
      onDone={noop}
    />,
  );
  assert.ok(!html.includes("{{"), "no raw blank token on the projector");
  assert.deepEqual(
    [...html.matchAll(/>\((\d+)\)</g)].map((m) => m[1]),
    ["1", "2"],
  );
});

test("HostWatch with no attachment left still offers Start answering", () => {
  const html = renderToStaticMarkup(
    <HostWatch lang="en" question={question({ attachment: null })} paused={false} onDone={noop} />,
  );
  assert.ok(html.includes(t.startAnswering("en")));
});

test("HostQuestion offers Play again for a video or sound clip, not for a picture", () => {
  const render = (kind: "VIDEO" | "AUDIO" | "IMAGE") =>
    renderToStaticMarkup(
      <HostQuestion
        lang="en"
        question={question({
          attachment: { url: "https://x/f", name: "f", kind, mimeType: "x/y" },
        })}
        answeredCount={0}
        playerCount={3}
        remainingMs={20000}
        totalMs={20000}
        closed={false}
      />,
    );
  assert.ok(render("VIDEO").includes(t.playAgain("en")));
  assert.ok(render("AUDIO").includes(t.playAgain("en")));
  assert.ok(!render("IMAGE").includes(t.playAgain("en")));
});

test("HostWatch takes a paused flag", () => {
  const html = renderToStaticMarkup(
    <HostWatch
      lang="en"
      question={question({
        attachment: { url: "https://x/a.mp3", name: "a.mp3", kind: "AUDIO", mimeType: "audio/mpeg" },
      })}
      paused
      onDone={noop}
    />,
  );
  assert.ok(html.includes("<audio"));
});

test("every quiz-live string has English and Thai text", () => {
  // "Play" is the name of a game style, kept as is in Thai.
  const sameInBoth = new Set(["stylePlay"]);
  for (const [key, fn] of Object.entries(t)) {
    if (sameInBoth.has(key)) continue;
    const f = fn as (...a: unknown[]) => string;
    const en = f("en", 2, 5);
    const th = f("th", 2, 5);
    assert.ok(typeof en === "string" && en.trim().length > 0, `${key} en`);
    assert.ok(typeof th === "string" && th.trim().length > 0, `${key} th`);
    assert.match(th, /[฀-๿]|^[\d\s/·:]+$/, `${key} th has Thai text: ${th}`);
  }
});

test("codeEntryPlace: the student app's code box without the protocol", async () => {
  const { codeEntryPlace } = await import("./HostLobby");
  assert.equal(codeEntryPlace("https://student.tatugaschool.com/"), "student.tatugaschool.com/live");
  assert.equal(codeEntryPlace("http://localhost:8181"), "localhost:8181/live");
  assert.equal(codeEntryPlace(undefined), null);
  assert.equal(codeEntryPlace(""), null);
});

test("HostLobby tells a student who cannot scan where to type the code", async () => {
  const { default: HostLobby } = await import("./HostLobby");
  const before = process.env.NEXT_PUBLIC_STUDENT_CLIENT_URL;
  process.env.NEXT_PUBLIC_STUDENT_CLIENT_URL = "https://student.tatugaschool.com";
  try {
    const html = renderToStaticMarkup(
      <HostLobby lang="en" title="Quiz" code="482913" token="tok" players={[]} onStart={noop} starting={false} onKick={noop} />,
    );
    assert.ok(html.includes(t.orTypeCodeAt("en", "student.tatugaschool.com/live")));
  } finally {
    if (before === undefined) delete process.env.NEXT_PUBLIC_STUDENT_CLIENT_URL;
    else process.env.NEXT_PUBLIC_STUDENT_CLIENT_URL = before;
  }
});

test("HostLobby shows the code as 482 913 and Start waits for a player", async () => {
  const { default: HostLobby } = await import("./HostLobby");
  const empty = renderToStaticMarkup(
    <HostLobby lang="en" title="Quiz" code="482913" token="tok" players={[]} onStart={noop} starting={false} onKick={noop} />,
  );
  assert.ok(empty.includes("482 913"));
  assert.match(empty, /<button type="button" disabled=""[^>]*>Start</);
  assert.ok(empty.includes(t.needOnePlayer("en")));
  const one = renderToStaticMarkup(
    <HostLobby
      lang="th"
      title="แบบทดสอบ"
      code="482913"
      token="tok"
      players={[{ id: "p1", name: "นิดา", photo: "", kind: "phone", connected: true }]}
      onStart={noop}
      starting={false}
      onKick={noop}
    />,
  );
  assert.ok(one.includes("นิดา"));
  assert.ok(one.includes(`${t.kick("th")}: นิดา`));
  assert.doesNotMatch(one, /disabled=""[^>]*>เริ่ม/);
});

test("HostFinal says whether scores reached the Grade table, and links to it only when saved", async () => {
  const { default: HostFinal } = await import("./HostFinal");
  const st = (n: number): LiveStanding => ({
    playerId: `p${n}`, name: `P${n}`, photo: "", gameScore: 100 - n, place: n, placeChange: 0,
  });
  const mk = (access: "SUBJECT" | "PUBLIC", gradesSaved: boolean) =>
    renderToStaticMarkup(
      <HostFinal
        lang="en"
        title="Quiz"
        final={{ standings: [st(1), st(2), st(3), st(4)], playedAll: true, gradesSaved }}
        access={access}
        subjectId="sub1"
        assignmentId="as1"
      />,
    );
  const saved = mk("SUBJECT", true);
  assert.ok(saved.includes("Scores were saved to the Grade table"));
  assert.ok(saved.includes("/subject/sub1?menu=Grade"));
  const notSaved = mk("SUBJECT", false);
  assert.ok(notSaved.includes("Scores were not saved"));
  assert.ok(!notSaved.includes("menu=Grade"));
  const pub = mk("PUBLIC", false);
  assert.ok(pub.includes("Public game: scores are not saved to the Grade table"));
  assert.ok(!pub.includes("menu=Grade"));
  assert.ok(pub.includes("P4"));
  assert.ok(!saved.includes(" kept a higher score"));
});

test("HostFinal shows how many class scores were written, kept or not graded", async () => {
  const { default: HostFinal } = await import("./HostFinal");
  const grades = { written: 3, kept: 2, notGraded: 1 };
  const mk = (access: "SUBJECT" | "PUBLIC") =>
    renderToStaticMarkup(
      <HostFinal
        lang="th"
        title="Quiz"
        final={{ standings: [], playedAll: true, gradesSaved: true, grades }}
        access={access}
        subjectId="sub1"
        assignmentId="as1"
      />,
    );
  assert.ok(mk("SUBJECT").includes(t.gradeCounts("th", 3, 2, 1)));
  assert.ok(!mk("PUBLIC").includes(t.gradeCounts("th", 3, 2, 1)));
});

test("HostFinal offers Save only for an unsaved class game when the page passes onSave", async () => {
  const { default: HostFinal } = await import("./HostFinal");
  const mk = (access: "SUBJECT" | "PUBLIC", gradesSaved: boolean, onSave?: () => void) =>
    renderToStaticMarkup(
      <HostFinal
        lang="en"
        title="Quiz"
        final={{ standings: [], playedAll: false, gradesSaved }}
        access={access}
        subjectId="sub1"
        assignmentId="as1"
        onSave={onSave}
      />,
    );
  assert.ok(mk("SUBJECT", false, noop).includes(t.saveScores("en")));
  assert.ok(!mk("SUBJECT", false).includes(t.saveScores("en")));
  assert.ok(!mk("SUBJECT", true, noop).includes(t.saveScores("en")));
  assert.ok(!mk("PUBLIC", false, noop).includes(t.saveScores("en")));
});

test("HostIntro without a total says 'Question n' only", () => {
  const html = renderToStaticMarkup(
    <HostIntro lang="en" questionNumber={15} questionCount={null} paused={false} />,
  );
  assert.ok(html.includes(t.questionN("en", 15)));
  assert.ok(!html.includes(" of "));
});

test("HostFinal of a repeating game says its scores are not in the Grade table and offers no save", async () => {
  const { default: HostFinal } = await import("./HostFinal");
  const html = renderToStaticMarkup(
    <HostFinal
      lang="en"
      title="Quiz"
      final={{ standings: [], playedAll: false, gradesSaved: false }}
      access="SUBJECT"
      repeating
      subjectId="sub1"
      assignmentId="as1"
      onSave={noop}
    />,
  );
  assert.ok(html.includes(t.gradesNotInTable("en")));
  assert.ok(!html.includes(t.saveScores("en")));
  assert.ok(!html.includes("menu=Grade"));
});
