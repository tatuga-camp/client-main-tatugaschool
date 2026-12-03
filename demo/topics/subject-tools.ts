// Topic "subject-tools": Subject tools.
// The visitor opens the footer menus of the subject page and tries the wheel,
// Bingo and the stopwatch. These are client-side popups with no server data,
// so every step is a "seen" step: it completes once the tool's root element
// (data-guide="tool-…") has been on screen, and the guide remembers that in
// store.seenGuides. See docs/superpowers/specs/2026-12-02-how-to-topics-2-7.md.
//
// Rings: an open tool covers the footer, and the ring is only drawn on a
// button nobody covers. So the wheel's and Bingo's close buttons carry the
// name "footer-group-tools" too: while a tool is open the ring lands on its
// close button, and once it is closed on the Tools menu button.
// The close buttons of the other full-screen tools of the footer menus carry
// the name as well, and the Pickers steps list it last: a visitor who opened
// another tool first (seen steps count in any order) is shown the way out.
// Last, because wherever the footer is not covered the Pickers button wins.

import { subjectToolsLanguage as t } from "../../data/languages/demo/subject-tools";
import type { DemoStep, DemoTopic } from "../guide";
import { readySubjectUrl } from "../seeds/readySubject";

/** The Tools menu button, and the close button of every full-screen footer tool. */
const TOOL_CLOSE = "footer-group-tools";

const steps: DemoStep[] = [
  {
    id: "open-pickers",
    kind: "seen",
    // The Pickers menu's items exist only while the menu is open.
    seen: "footer-wheel-of-name",
    target: ["footer-group-pickers", TOOL_CLOSE],
    title: t.stepPickersTitle,
    body: t.stepPickersBody,
  },
  {
    id: "open-wheel",
    kind: "seen",
    seen: "tool-wheel",
    // The item while the Pickers menu is open, else the menu's button.
    target: ["footer-wheel-of-name", "footer-group-pickers", TOOL_CLOSE],
    title: t.stepWheelTitle,
    body: t.stepWheelBody,
  },
  {
    id: "pick-student",
    kind: "seen",
    seen: "tool-picked",
    // Inside the wheel; when it is closed the Pickers menu opens it again.
    target: [
      "wheel-spin",
      "footer-wheel-of-name",
      "footer-group-pickers",
      TOOL_CLOSE,
    ],
    title: t.stepPickTitle,
    body: t.stepPickBody,
  },
  {
    id: "open-tools",
    kind: "seen",
    // The Tools menu's items exist only while the menu is open.
    seen: "footer-bingo",
    target: "footer-group-tools",
    title: t.stepToolsTitle,
    body: t.stepToolsBody,
  },
  {
    id: "open-bingo",
    kind: "seen",
    seen: "tool-bingo",
    // The item while the Tools menu is open, else the menu's button.
    target: ["footer-bingo", "footer-group-tools"],
    title: t.stepBingoTitle,
    body: t.stepBingoBody,
  },
  {
    id: "open-stopwatch",
    kind: "seen",
    seen: "tool-stopwatch",
    // The item while the Tools menu is open (the open menu covers its button).
    target: ["footer-stop-watch", "footer-group-tools"],
    title: t.stepStopwatchTitle,
    body: t.stepStopwatchBody,
  },
];

export const subjectToolsTopic: DemoTopic = {
  id: "subject-tools",
  title: t.topicTitle,
  steps,
  startUrl: (store) => readySubjectUrl(store),
  finishTitle: t.finishTitle,
  finishBody: t.finishBody,
};
