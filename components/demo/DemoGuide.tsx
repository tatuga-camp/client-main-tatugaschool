import { useQueryClient } from "@tanstack/react-query";
import { MotionConfig, useReducedMotion } from "framer-motion";
import { useRouter } from "next/router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DemoRoute,
  dataStepsDone,
  guideProgress,
  markGuideSeen,
  pendingSeenGuides,
  stepTargets,
} from "../../demo/guide";
import { DEMO_EXIT_PATH } from "../../demo/leave";
import { DemoTopicId, getDemoTopic } from "../../demo/mode";
import { isPlainClick, sameTabPath } from "../../demo/sameTab";
import { handleDemoRequest } from "../../demo/server/router";
import {
  DemoStore,
  isDemoStorePersistent,
  loadDemoStore,
  resetDemoStore,
  sampleStudents,
  saveDemoStore,
  subscribeDemoStore,
} from "../../demo/store";
import { getTopic, nextTopicId } from "../../demo/topics";
import { useGetLanguage } from "../../react-query";
import DemoBar from "./DemoBar";
import DemoPanel, { DEMO_PANEL_WIDTH } from "./DemoPanel";
import FinishCard from "./FinishCard";
import GuideRing from "./GuideRing";

const DESKTOP_QUERY = "(min-width: 1024px)"; // Tailwind `lg`
const PANEL_CLASS = "demo-guide-panel";
const BAR_CLASS = "demo-guide-bar";

// The app gives up the panel's width on desktop (body and full-width fixed
// bars such as the subject footer), and the bar's height on phones, so the
// guide never covers the page. The guide's own pieces opt out.
const LAYOUT_CSS = `
@media ${DESKTOP_QUERY} {
  html.${PANEL_CLASS} body { padding-right: ${DEMO_PANEL_WIDTH}px; }
  html.${PANEL_CLASS} .fixed.right-0:not([data-demo-guide]),
  html.${PANEL_CLASS} .fixed.inset-0:not([data-demo-guide]),
  html.${PANEL_CLASS} .fixed.inset-x-0:not([data-demo-guide]) { right: ${DEMO_PANEL_WIDTH}px; }
  html.${PANEL_CLASS} .fixed.top-20.md\\:right-5 { right: ${DEMO_PANEL_WIDTH + 20}px; }
  /* Full-screen tools sized by the viewport (Face Picker, Noise Detector, the
     pickers) and buttons pinned near its right edge (Face Picker's close,
     Stop Watch, the report's Download) stay clear of the panel too. */
  html.${PANEL_CLASS} .w-screen:not([data-demo-guide]) { width: calc(100vw - ${DEMO_PANEL_WIDTH}px); }
  html.${PANEL_CLASS} .fixed.right-3:not([data-demo-guide]) { right: calc(${DEMO_PANEL_WIDTH}px + 0.75rem); }
  html.${PANEL_CLASS} .fixed.right-4:not([data-demo-guide]) { right: calc(${DEMO_PANEL_WIDTH}px + 1rem); }
  html.${PANEL_CLASS} .fixed.right-5:not([data-demo-guide]) { right: calc(${DEMO_PANEL_WIDTH}px + 1.25rem); }
  html.${PANEL_CLASS} .fixed.right-8:not([data-demo-guide]) { right: calc(${DEMO_PANEL_WIDTH}px + 2rem); }
  /* The app's toasts (primereact, unstyled: placed by an inline style at the
     top right) open beside the panel. */
  html.${PANEL_CLASS} [style*="position: fixed"][style*="top: 20px"][style*="right: 20px"]:not([data-demo-guide]) { right: calc(${DEMO_PANEL_WIDTH}px + 20px) !important; }
}
@media not all and ${DESKTOP_QUERY} {
  html.${BAR_CLASS} body { padding-bottom: var(--demo-bar-space, 0px); }
  /* The bar sits at the very bottom. The subject page's footer moves up onto
     it (the bar carries the safe-area padding then), so the footer's menus
     open clear of the bar, and so does what floats above the footer: the
     multi-select bar, the quiz editor's button. */
  html.${BAR_CLASS} [data-guide="subject-footer"] { bottom: var(--demo-bar-space, 0px); padding-bottom: 0; }
  html.${BAR_CLASS} .fixed.bottom-24:not([data-demo-guide]) { bottom: calc(6rem + var(--demo-bar-space, 0px)); }
  html.${BAR_CLASS} .fixed.bottom-5:not([data-demo-guide]) { bottom: calc(1.25rem + var(--demo-bar-space, 0px)); }
  /* The student report's Download PDF button. */
  html.${BAR_CLASS} .fixed.bottom-8:not([data-demo-guide]) { bottom: calc(2rem + var(--demo-bar-space, 0px)); }
}
`;

const FINISH_DISMISSED_KEY = "tatuga-demo-finish-dismissed";

function readTabFlag(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeTabFlag(key: string, value: string | null): void {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
  } catch {
    // storage blocked: the card simply shows again after a reload
  }
}

function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return desktop;
}

/** True when an element `data-guide="<name>"` outside the guide itself takes up room on the page. */
function isGuideOnScreen(name: string): boolean {
  const selector = `[data-guide="${CSS.escape(name)}"]`;
  return Array.from(document.querySelectorAll(selector)).some(
    (element) =>
      element.getClientRects().length > 0 &&
      !element.closest("[data-demo-guide]"),
  );
}

// Set once this page starts leaving (Start over, next topic, exit, sign up).
// The page stays mounted until the browser unloads it; without this, a tool
// still open on screen would be recorded as seen again in the store Start
// over has just reset, and the new sample would open with a step done.
let leavingPage = false;

/**
 * Completes the topic's "seen" steps: watches the page for their elements
 * and records each name in the store the first time it is on screen.
 */
function useSeenGuides(topicId: DemoTopicId, names: string[]): void {
  // A string, so the effect restarts only when the waiting names change.
  const key = names.join(" ");
  useEffect(() => {
    // Back from the page left to (back-forward cache): watch again.
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) leavingPage = false;
    };
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);
  useEffect(() => {
    const waiting = key === "" ? [] : key.split(" ");
    if (waiting.length === 0) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      if (leavingPage) return;
      const found = waiting.filter(isGuideOnScreen);
      if (found.length === 0) return;
      const store = loadDemoStore(topicId);
      let changed = false;
      for (const name of found) changed = markGuideSeen(store, name) || changed;
      if (changed) saveDemoStore(store);
    };
    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(check);
    };
    check();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "open", "data-guide"],
    });
    return () => {
      observer.disconnect();
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, [topicId, key]);
}

/**
 * The demo guide: checklist panel (desktop) or bar (phone), the ring on the
 * real button, and the finish card. Renders nothing outside demo mode.
 */
function DemoGuide() {
  const [topicId, setTopicId] = useState<DemoTopicId | null>(null);
  const router = useRouter();

  // Read after mount only: the server render and first paint never show it.
  useEffect(() => {
    setTopicId(getDemoTopic());
  }, [router.asPath]);

  if (!topicId) return null;
  return <ActiveGuide topicId={topicId} />;
}

function ActiveGuide({ topicId }: { topicId: DemoTopicId }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const language = useGetLanguage();
  const lang = language.data ?? "en";
  const reduceMotion = useReducedMotion();
  const isDesktop = useIsDesktop();
  const topic = getTopic(topicId);

  const [store, setStore] = useState<DemoStore>(() => loadDemoStore(topicId));
  const [persistent, setPersistent] = useState(true);
  useEffect(() => {
    const refresh = () => {
      setStore(loadDemoStore(topicId));
      setPersistent(isDemoStorePersistent());
    };
    refresh();
    // Another tab of the demo writes the same store (a student's report
    // opens in a tab of its own): read it again when this tab is back.
    const returned = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", returned);
    window.addEventListener("focus", returned);
    const unsubscribe = subscribeDemoStore(refresh);
    return () => {
      document.removeEventListener("visibilitychange", returned);
      window.removeEventListener("focus", returned);
      unsubscribe();
    };
  }, [topicId]);

  // A browser that cannot keep the demo holds it in this page only, and a new
  // tab would load as a real page (the sign-in page). Links that ask for one
  // (a student's report) open here instead; see demo/sameTab.ts.
  useEffect(() => {
    const openHere = (event: MouseEvent) => {
      // Ctrl, Cmd, Shift and Alt clicks stay the browser's own.
      if (!isPlainClick(event)) return;
      if (isDemoStorePersistent()) return;
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      const path = link && sameTabPath(link, window.location.origin);
      if (!path) return;
      event.preventDefault();
      void router.push(path);
    };
    // Capture: before the link's own handler, which leaves new-tab links alone.
    document.addEventListener("click", openHere, true);
    return () => document.removeEventListener("click", openHere, true);
  }, [router]);

  const route: DemoRoute = useMemo(
    () => ({ pathname: router.pathname, query: router.query }),
    [router.pathname, router.query],
  );
  const progress = useMemo(
    () => guideProgress(topic, store, route),
    [topic, store, route],
  );
  useSeenGuides(topicId, pendingSeenGuides(topic, store));

  // Ticks draw in only for steps that became done while the guide is open.
  const knownDone = useRef<Set<string> | null>(null);
  const freshDoneIds = knownDone.current
    ? progress.doneIds.filter((id) => !knownDone.current?.has(id))
    : [];
  useEffect(() => {
    knownDone.current = new Set(progress.doneIds);
  }, [progress.doneIds]);

  // A dismissed finish card stays closed for this tab, also across reloads
  // and while the visitor looks around other pages. It comes back only after
  // something the topic had them make is gone and made again.
  const madeEverything = dataStepsDone(topic, progress);
  const [finishDismissed, setFinishDismissed] = useState(
    () => readTabFlag(FINISH_DISMISSED_KEY) === topicId,
  );
  useEffect(() => {
    if (madeEverything) return;
    setFinishDismissed(false);
    writeTabFlag(FINISH_DISMISSED_KEY, null);
  }, [madeEverything]);

  // Make room for the guide.
  const [barHeight, setBarHeight] = useState(0);
  useEffect(() => {
    const html = document.documentElement;
    const className = isDesktop ? PANEL_CLASS : BAR_CLASS;
    html.classList.add(className);
    return () => html.classList.remove(className);
  }, [isDesktop]);
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--demo-bar-space",
      `${Math.ceil(barHeight)}px`,
    );
    return () => {
      document.documentElement.style.removeProperty("--demo-bar-space");
    };
  }, [barHeight]);

  // Classroom the sample students go to: the one open on screen, else the first.
  const sampleClassroom = useMemo(() => {
    const open = store.classrooms.find(
      (classroom) =>
        classroom.id === route.query.classroomId && !classroom.isAchieved,
    );
    return open ?? store.classrooms.find((classroom) => !classroom.isAchieved);
  }, [store.classrooms, route.query.classroomId]);
  const [addingSamples, setAddingSamples] = useState(false);

  const addSamples = useCallback(() => {
    if (!sampleClassroom || addingSamples) return;
    setAddingSamples(true);
    try {
      const already = store.students.filter(
        (student) => student.classId === sampleClassroom.id,
      ).length;
      const samples = sampleStudents(
        store.language,
        sampleClassroom.id,
        sampleClassroom.schoolId,
      );
      // Through the fake server, so the students join the class's subjects
      // exactly as ones typed in by hand do.
      samples.forEach((student, index) => {
        handleDemoRequest({
          method: "POST",
          path: "/v1/students",
          query: {},
          body: {
            title: student.title,
            firstName: student.firstName,
            lastName: student.lastName,
            photo: student.photo,
            blurHash: student.blurHash,
            number: String(already + index + 1),
            classId: sampleClassroom.id,
          },
        });
      });
      void queryClient.invalidateQueries();
    } finally {
      setAddingSamples(false);
    }
  }, [sampleClassroom, addingSamples, store, queryClient]);

  // A topic's own panel button (e.g. "Add 3 sample questions").
  const panelAction = topic.panelAction;
  let showPanelAction = false;
  try {
    showPanelAction =
      !!panelAction &&
      progress.currentStep?.id === panelAction.stepId &&
      panelAction.available(store, route);
  } catch {
    showPanelAction = false;
  }
  const runPanelAction = useCallback(() => {
    if (!panelAction || addingSamples) return;
    setAddingSamples(true);
    try {
      panelAction.run(loadDemoStore(topicId), route, handleDemoRequest);
      void queryClient.invalidateQueries();
    } finally {
      setAddingSamples(false);
    }
  }, [panelAction, addingSamples, topicId, route, queryClient]);

  // All three leave with a full page load, and none clears the demo flag
  // here: this page stays mounted with demo data until the browser has
  // unloaded it, and a request fired in that gap with the flag already off
  // would go to the real API. The destination ends the demo instead.
  const startOver = useCallback(() => {
    leavingPage = true;
    resetDemoStore(topicId);
    // Through the entry page, which opens the start page of whatever store
    // the next page load finds. When the browser cannot keep the store that
    // is a new sample with new ids, not the one made here.
    window.location.href = `/demo/${topicId}?lang=${lang}`;
  }, [topicId, lang]);
  const exit = useCallback(() => {
    // /demo/exit ends the demo, then opens the homepage's how-to page.
    leavingPage = true;
    window.location.href = DEMO_EXIT_PATH;
  }, []);
  const signUp = useCallback(() => {
    // Every /auth/* page ends the demo (see _app).
    leavingPage = true;
    window.location.href = "/auth/sign-up";
  }, []);
  const nextId = nextTopicId(topicId);
  const goToNextTopic = useCallback(() => {
    if (!nextId) return;
    leavingPage = true;
    // Through the next topic's entry page, with a full page load like Start
    // over: it switches the tab's demo to that topic and opens its start page.
    window.location.href = `/demo/${nextId}?lang=${lang}`;
  }, [nextId, lang]);
  const dismissFinish = useCallback(() => {
    setFinishDismissed(true);
    writeTabFlag(FINISH_DISMISSED_KEY, topicId);
  }, [topicId]);

  const targets = progress.currentStep
    ? stepTargets(progress.currentStep, route)
    : [];
  // Sidebar menus hide behind the toggle on phones: ring the toggle then.
  const ringTargets = targets.flatMap((target) =>
    target.startsWith("menu-") ? [target, "menu-toggle"] : [target],
  );
  const showFinish = progress.finished && !finishDismissed;

  const viewProps = {
    language: lang,
    topic,
    progress,
    freshDoneIds,
    persistent,
    showSampleButton:
      showPanelAction ||
      (progress.currentStep?.id === "add-students" && !!sampleClassroom),
    sampleLabel: showPanelAction ? panelAction?.label(lang) : undefined,
    addingSamples,
    onAddSamples: showPanelAction ? runPanelAction : addSamples,
    onStartOver: startOver,
    onExit: exit,
    onSignUp: signUp,
  };

  return (
    <MotionConfig
      reducedMotion="user"
      transition={reduceMotion ? { duration: 0 } : undefined}
    >
      <style>{LAYOUT_CSS}</style>
      {isDesktop ? (
        <DemoPanel {...viewProps} />
      ) : (
        <DemoBar {...viewProps} onHeight={setBarHeight} />
      )}
      {!showFinish && (
        <GuideRing
          targets={ringTargets}
          caption={progress.currentStep?.title(lang)}
        />
      )}
      {showFinish && (
        <FinishCard
          language={lang}
          title={topic.finishTitle(lang)}
          body={topic.finishBody(lang)}
          nextTopicTitle={nextId ? getTopic(nextId).title(lang) : null}
          onNextTopic={goToNextTopic}
          onSignUp={signUp}
          onBackToHowTo={exit}
          onDismiss={dismissFinish}
        />
      )}
    </MotionConfig>
  );
}

export default DemoGuide;
