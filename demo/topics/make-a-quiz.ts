// Topic "make-a-quiz": Make a quiz.
//
// Classwork -> Create Classwork -> Quiz -> add a question (or the panel's
// sample questions) -> set a time limit -> Publish -> watch the monitor as the
// simulated class (demo/quizClass.ts) takes it -> open a student who handed in.
//
// Steps are judged from the demo data or the page, never from clicks (see
// demo/guide.ts). The monitor and the student panel are screens over data the
// fake server computes on request, so "seen with a student handed in" is a
// "seen" step on names the monitor gives only to handed-in students.
//
// The seed has no quiz, so every quiz in the store is one the visitor made.

import { makeAQuizLanguage as t } from "../../data/languages/demo/make-a-quiz";
import type { Assignment } from "../../interfaces";
import type { DemoRoute, DemoStep, DemoTopic } from "../guide";
import { queryValue } from "../guide";
import { readySubjectUrl } from "../seeds/readySubject";
import { sampleQuizQuestions } from "../seeds/make-a-quiz";
import {
  findQuiz,
  isQuizLockedAt,
  liveQuizzes,
  questionsOf,
  validateQuestionShape,
} from "../server/handlers/topics/make-a-quiz";
import type { DemoRequest, DemoResponse } from "../server/router";
import { DemoStore, peekDemoStore } from "../store";

const SUBJECT_PAGE = "/subject/[subjectId]";
const QUIZ_PAGE = "/subject/[subjectId]/quiz/[assignmentId]";

/** `data-guide` on a monitor row of a student who has handed in (components/quiz/QuizMonitor.tsx). */
export const MONITOR_SUBMITTED_ROW = "quiz-monitor-row-submitted";
/** `data-guide` on the student panel of a handed-in attempt (components/quiz/QuizStudentPanel.tsx). */
export const STUDENT_PANEL_SUBMITTED = "quiz-student-panel-submitted";

const subjectMenu = (route: DemoRoute) => queryValue(route, "menu") || "Subject";
/** The quiz editor's tab: ?tab= once the visitor has switched, Questions before. */
const quizTab = (route: DemoRoute) => queryValue(route, "tab") || "questions";

function hasValidQuestion(store: DemoStore, quiz: Assignment): boolean {
  return questionsOf(store, quiz.id).some(
    (question) => validateQuestionShape(question) === null,
  );
}

function hasTimeLimit(quiz: Assignment): boolean {
  const limit = quiz.quizSettings?.timeLimitMinutes;
  return typeof limit === "number" && limit > 0;
}

/** The quiz in the URL, while it is in the store. */
function routeQuiz(store: DemoStore, route: DemoRoute): Assignment | undefined {
  if (route.pathname !== QUIZ_PAGE) return undefined;
  return findQuiz(store, queryValue(route, "assignmentId"));
}

// Ring targets get only the route, so the page's quiz is looked up in the
// stored demo data. Read-only; null outside the browser or without a store.
function storedDemo(): DemoStore | null {
  try {
    return peekDemoStore("make-a-quiz");
  } catch {
    return null;
  }
}

/** On the quiz editor of a quiz in the store. */
function onQuizPage(route: DemoRoute): boolean {
  const store = storedDemo();
  return !!store && !!routeQuiz(store, route);
}

/**
 * The way to a quiz tab: the tab itself on the quiz page, else the way back
 * to a quiz from the subject page (Classwork, then the quiz's card).
 */
function towardsQuizTab(tab: string, inTab: string | string[] | null) {
  return (route: DemoRoute): string | string[] | null => {
    if (route.pathname === QUIZ_PAGE) {
      if (!onQuizPage(route)) return null;
      return quizTab(route) === tab ? inTab : `quiz-tab-${tab}`;
    }
    if (route.pathname === SUBJECT_PAGE) {
      return subjectMenu(route) === "Classwork" ? "classwork-card" : "menu-classwork";
    }
    return null;
  };
}

const steps: DemoStep[] = [
  {
    id: "create-quiz",
    kind: "data",
    target: (route) => {
      if (route.pathname !== SUBJECT_PAGE) return null;
      if (subjectMenu(route) !== "Classwork") return "menu-classwork";
      // The Quiz item while the type list is open, the list while the form
      // is open, else the Create Classwork button.
      return ["classwork-type-quiz", "classwork-type", "create-classwork"];
    },
    title: t.stepCreateQuizTitle,
    body: t.stepCreateQuizBody,
    // The seed has no quiz, so any quiz is the visitor's. It stays done when
    // they leave an empty quiz: step 2 leads back to its card.
    isDone: (store) => liveQuizzes(store).length > 0,
  },
  {
    id: "add-question",
    kind: "data",
    target: towardsQuizTab("questions", ["quiz-question-type", "quiz-add-question"]),
    title: t.stepAddQuestionTitle,
    body: t.stepAddQuestionBody,
    isDone: (store) => liveQuizzes(store).some((quiz) => hasValidQuestion(store, quiz)),
  },
  {
    id: "time-limit",
    kind: "data",
    // Save settings carries its name only while a typed time limit is unsaved
    // (components/quiz/QuizSettingsPanel.tsx); the input is ringed before that.
    target: towardsQuizTab("settings", ["quiz-save-settings", "quiz-time-limit"]),
    title: t.stepTimeLimitTitle,
    body: t.stepTimeLimitBody,
    isDone: (store) => liveQuizzes(store).some(hasTimeLimit),
  },
  {
    id: "publish",
    kind: "data",
    target: (route) =>
      route.pathname === QUIZ_PAGE
        ? onQuizPage(route)
          ? "quiz-publish"
          : null
        : towardsQuizTab("questions", null)(route),
    title: t.stepPublishTitle,
    body: t.stepPublishBody,
    isDone: (store) =>
      liveQuizzes(store).some(
        (quiz) => quiz.status === "Published" && hasValidQuestion(store, quiz),
      ),
  },
  {
    id: "watch-monitor",
    kind: "seen",
    seen: MONITOR_SUBMITTED_ROW,
    target: towardsQuizTab("monitor", null),
    title: t.stepMonitorTitle,
    body: t.stepMonitorBody,
  },
  {
    id: "open-student",
    kind: "seen",
    seen: STUDENT_PANEL_SUBMITTED,
    target: towardsQuizTab("monitor", MONITOR_SUBMITTED_ROW),
    title: t.stepOpenStudentTitle,
    body: t.stepOpenStudentBody,
  },
];

/** How many sample questions the panel adds. */
export const SAMPLE_QUESTION_COUNT = 3;

export const makeAQuizTopic: DemoTopic = {
  id: "make-a-quiz",
  title: t.topicTitle,
  steps,
  startUrl: (store) => readySubjectUrl(store, "Classwork"),
  finishTitle: t.finishTitle,
  finishBody: t.finishBody,
  panelAction: {
    stepId: "add-question",
    label: t.addSampleQuestions,
    // On the editor of a quiz whose questions can still change.
    available: (store, route) => {
      const quiz = routeQuiz(store, route);
      return !!quiz && !isQuizLockedAt(store, quiz, Date.now());
    },
    run: (store, route, request) => {
      const quiz = routeQuiz(store, route);
      if (!quiz) return;
      for (const question of sampleQuizQuestions(store.language)) {
        const response: DemoResponse = request({
          method: "POST",
          path: "/v1/quiz/questions",
          query: {},
          body: { assignmentId: quiz.id, ...question },
        } satisfies DemoRequest);
        if (response.status >= 300) break;
      }
    },
  },
};
