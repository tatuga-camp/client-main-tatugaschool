// Pure progress logic for the demo guide: which steps of a topic are done,
// which one is current, and which real button the ring should point at.
//
// Progress is judged only from the demo data and the current route, never
// from clicks, so it survives a reload and follows the visitor when they work
// out of order or delete what they made. Screens with no server data (the
// subject tools) use "seen" steps instead: what the visitor has had on screen,
// recorded in the store (store.seenGuides).

import type { Language } from "../interfaces";
import type { DemoTopicId } from "./mode";
import type { DemoStore } from "./store";

/** The parts of the Next router the guide reads (`router.pathname` + `router.query`). */
export type DemoRoute = {
  pathname: string;
  query: Record<string, string | string[] | undefined>;
};

export type DemoTarget = string | string[] | null;

type DemoStepBase = {
  id: string;
  /**
   * The `data-guide` name of the real button to ring, or a function choosing
   * one from the page the visitor is on. null: no ring, the panel text guides.
   * A list names several, best first: the first one on screen and not covered
   * is ringed (a menu item while its menu is open, else the menu's button).
   */
  target: DemoTarget | ((route: DemoRoute) => DemoTarget);
  title: (l: Language) => string;
  body: (l: Language) => string;
};

/**
 * - "data": something exists in the store. Counts as done whenever its
 *   condition holds, even if earlier steps are not done.
 * - "route": being on a page. Counts only once every earlier step is done.
 * - "seen": for client-only screens with no server data (the subject tools):
 *   done once an element with `data-guide="<seen>"` has been visible on
 *   screen. The guide (components/demo/DemoGuide.tsx) records the name in
 *   `store.seenGuides`, so it survives a reload and Start over clears it.
 *   Like a data step it counts whatever the order.
 */
export type DemoStep =
  | (DemoStepBase & {
      kind: "data" | "route";
      isDone: (store: DemoStore, route: DemoRoute) => boolean;
    })
  | (DemoStepBase & {
      kind: "seen";
      /** The `data-guide` name whose appearance completes the step. */
      seen: string;
    });

export type DemoTopic = {
  id: DemoTopicId;
  title: (l: Language) => string;
  steps: DemoStep[];
  startUrl: (s: DemoStore) => string;
  /** The finish card's heading and line, once every step is done. */
  finishTitle: (l: Language) => string;
  finishBody: (l: Language) => string;
  /**
   * A panel button shown on one step that does that step's work with sample
   * data (topic 1 has its own "Add 10 sample students" in DemoGuide).
   */
  panelAction?: DemoPanelAction;
};

export type DemoPanelAction = {
  /** The step whose instruction the button sits under, while it is current. */
  stepId: string;
  label: (l: Language) => string;
  /** False hides the button (e.g. nothing on this page to add to). */
  available: (store: DemoStore, route: DemoRoute) => boolean;
  /** Does the work through the fake server (`request` is handleDemoRequest). */
  run: (
    store: DemoStore,
    route: DemoRoute,
    request: (req: DemoPanelRequest) => { status: number; data: unknown },
  ) => void;
};

/** What a panel action sends to the fake server (demo/server/router.ts DemoRequest). */
export type DemoPanelRequest = {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  path: string;
  query: Record<string, string>;
  body: unknown;
};

export type GuideProgress = {
  doneIds: string[];
  currentStep: DemoStep | null;
  finished: boolean;
  doneCount: number;
  total: number;
};

function isStepDone(
  step: DemoStep,
  store: DemoStore,
  route: DemoRoute,
  allEarlierDone: boolean,
): boolean {
  switch (step.kind) {
    case "seen":
      return hasSeenGuide(store, step.seen);
    case "data":
      return step.isDone(store, route);
    case "route":
      return allEarlierDone && step.isDone(store, route);
  }
}

export function guideProgress(
  topic: DemoTopic,
  store: DemoStore,
  route: DemoRoute,
): GuideProgress {
  const doneIds: string[] = [];
  let currentStep: DemoStep | null = null;
  let allEarlierDone = true;
  for (const step of topic.steps) {
    let done = false;
    try {
      done = isStepDone(step, store, route, allEarlierDone);
    } catch {
      // A store damaged in some unforeseen way must not break the page.
      done = false;
    }
    if (done) {
      doneIds.push(step.id);
    } else {
      allEarlierDone = false;
      currentStep ??= step;
    }
  }
  const total = topic.steps.length;
  return {
    doneIds,
    currentStep,
    finished: total > 0 && doneIds.length === total,
    doneCount: doneIds.length,
    total,
  };
}

/**
 * True while everything the topic asks the visitor to make still exists (all
 * its data and seen steps are done), whatever page they are on. The finish
 * card's "keep exploring" holds for as long as this does: walking away from
 * the last page un-ticks its route step, but that is not starting the topic
 * again.
 */
export function dataStepsDone(
  topic: DemoTopic,
  progress: GuideProgress,
): boolean {
  return topic.steps
    .filter((step) => step.kind !== "route")
    .every((step) => progress.doneIds.includes(step.id));
}

/** True once `name` has been recorded as seen in this store. */
export function hasSeenGuide(store: DemoStore, name: string): boolean {
  return (store.seenGuides ?? []).includes(name);
}

/**
 * Records that the element `data-guide="<name>"` was on screen. Changes
 * `store` and returns true when it was not recorded yet; the caller saves.
 */
export function markGuideSeen(store: DemoStore, name: string): boolean {
  if (hasSeenGuide(store, name)) return false;
  store.seenGuides = [...(store.seenGuides ?? []), name];
  return true;
}

/** The `data-guide` names the topic's seen steps still wait for. */
export function pendingSeenGuides(topic: DemoTopic, store: DemoStore): string[] {
  const names = new Set<string>();
  for (const step of topic.steps) {
    if (step.kind === "seen" && !hasSeenGuide(store, step.seen)) {
      names.add(step.seen);
    }
  }
  return Array.from(names);
}

/** The `data-guide` names to ring for `step` on this page, best first; empty for none. */
export function stepTargets(step: DemoStep, route: DemoRoute): string[] {
  const target =
    typeof step.target === "function" ? step.target(route) : step.target;
  if (target === null) return [];
  return typeof target === "string" ? [target] : target;
}

/** The first choice of stepTargets, or null for none. */
export function stepTarget(step: DemoStep, route: DemoRoute): string | null {
  return stepTargets(step, route)[0] ?? null;
}

/** A single query value; arrays and missing values give "". */
export function queryValue(route: DemoRoute, key: string): string {
  const value = route.query[key];
  return typeof value === "string" ? value : "";
}
