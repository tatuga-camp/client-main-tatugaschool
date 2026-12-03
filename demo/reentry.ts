// A demo page opened without the demo flag (a new tab, a pasted link) would
// ask the real API for a demo id and bounce to sign-in. demoTopicForPath
// spots such a URL: one whose ids belong to a demo store kept in this
// browser. Read-only; it never seeds or changes a store.

import { DEMO_TOPIC_IDS, DemoTopicId } from "./mode";

const MONGO_ID = /^[0-9a-f]{24}$/;

type StoredIds = {
  language?: unknown;
  school?: { id?: unknown };
  classrooms?: Array<{ id?: unknown }>;
  subjects?: Array<{ id?: unknown }>;
  retiredIds?: unknown;
};

/** Ids the demo used to have: deleted, or replaced by Start over. */
function retiredIdsOf(store: StoredIds): Set<string> {
  const ids = new Set<string>();
  if (Array.isArray(store.retiredIds)) {
    for (const id of store.retiredIds) {
      if (typeof id === "string") ids.add(id);
    }
  }
  return ids;
}

function idsOf(store: StoredIds): Set<string> {
  const ids = new Set<string>();
  const add = (value: unknown) => {
    if (typeof value === "string") ids.add(value);
  };
  add(store.school?.id);
  for (const list of [store.classrooms, store.subjects]) {
    if (!Array.isArray(list)) continue;
    for (const item of list) add(item?.id);
  }
  return ids;
}

/** The topic whose stored demo data owns an id in `path`, with that store's language. */
export function demoTopicForPath(
  path: string,
  getItem: (key: string) => string | null,
): { topic: DemoTopicId; language: "en" | "th" | null } | null {
  const pathname = path.split(/[?#]/)[0];
  const pathIds = pathname
    .split("/")
    .filter((segment) => MONGO_ID.test(segment));
  if (pathIds.length === 0) return null;

  for (const topic of DEMO_TOPIC_IDS) {
    let raw: string | null = null;
    try {
      raw = getItem(`demo:${topic}`);
    } catch {
      raw = null;
    }
    if (!raw) continue;
    let store: StoredIds;
    try {
      store = JSON.parse(raw) as StoredIds;
    } catch {
      continue;
    }
    if (typeof store !== "object" || store === null) continue;
    const ids = idsOf(store);
    // An id the demo used to have counts too: the tab enters the demo and
    // demoPathCheck then sends it to the topic's start page.
    const retired = retiredIdsOf(store);
    if (pathIds.some((id) => ids.has(id) || retired.has(id))) {
      const language =
        store.language === "en" || store.language === "th"
          ? store.language
          : null;
      return { topic, language };
    }
  }
  return null;
}

/**
 * What to do with a full page load while the tab is in demo mode:
 * - "stay": a demo page (or a page with no ids, such as /account);
 * - "leave": the path names a school, classroom or subject that is not in the
 *   demo store, so it is a real one (a bookmark, a typed URL, the homepage's
 *   "my school" link), or it is the app root "/" (the homepage's "go to app"
 *   link; the demo's own links to "/" are client-side navigations and never
 *   get here): the demo must end and the real app load;
 * - "restart": the path names something the demo no longer has (deleted, or
 *   replaced by Start over), or the demo store itself is gone (it was kept in
 *   memory only): open the topic again at its start page.
 */
export function demoPathCheck(
  path: string,
  store: StoredIds | null,
): "stay" | "leave" | "restart" {
  const pathname = path.split(/[?#]/)[0];
  const pathIds = pathname
    .split("/")
    .filter((segment) => MONGO_ID.test(segment));
  if (pathname === "/") return "leave";
  if (pathIds.length === 0) return "stay";
  if (!store) return "restart";
  const ids = idsOf(store);
  if (pathIds.some((id) => ids.has(id))) return "stay";
  const retired = retiredIdsOf(store);
  return pathIds.some((id) => retired.has(id)) ? "restart" : "leave";
}

/**
 * demoPathCheck for a tab in demo mode, with one more answer. A path that is
 * not the tab's topic's may still be a demo page: another topic's (Back after
 * "Next topic", or after picking another topic on the how-to page). Leaving
 * the demo there would send that page's requests, which carry demo ids, to
 * the real API and bounce a signed-out visitor to sign-in. "switch": the tab
 * must go over to the topic whose stored demo owns the path.
 */
export function demoLoadCheck(
  path: string,
  topic: DemoTopicId,
  store: StoredIds | null,
  getItem: (key: string) => string | null,
):
  | { action: "stay" | "leave" | "restart" }
  | { action: "switch"; topic: DemoTopicId; language: "en" | "th" | null } {
  const action = demoPathCheck(path, store);
  if (action !== "leave") return { action };
  const owner = demoTopicForPath(path, getItem);
  // The tab's own topic can only come back when its kept store and the one
  // read here disagree; switching to it would reload for ever.
  if (!owner || owner.topic === topic) return { action };
  return { action: "switch", topic: owner.topic, language: owner.language };
}

// True once _app has checked the page this tab loaded (demoPathCheck). Until
// then pages/index.tsx cannot tell a full page load of "/" (which leaves the
// demo) from the demo's own links to "/" (which lead to the demo school).
let firstLoadChecked = false;

export function markFirstLoadChecked(): void {
  firstLoadChecked = true;
}

export function isFirstLoadChecked(): boolean {
  return firstLoadChecked;
}

/**
 * A page the browser brings back from its back/forward cache runs no mount
 * effects, so it may no longer match the tab: a demo page restored after the
 * demo ended (Exit, Sign up, Logout, then Back) would ask the real API for
 * demo ids, and a real page restored inside the demo would ask the demo for
 * real ids. The same goes for a demo page restored after Start over replaced
 * the demo's data: the topic is unchanged, but the page shows a school the
 * demo no longer has. True when such a page must be reloaded so the checks
 * run again.
 * `topicWhenHidden` is the tab's demo topic at the moment the page was put
 * away (pagehide). `path` is the restored page's path and `peekStore` reads
 * the demo store as it is kept now; it is called only inside the demo.
 */
export function isStaleRestoredPage(
  persisted: boolean,
  topicWhenHidden: DemoTopicId | null,
  topicNow: DemoTopicId | null,
  path: string,
  peekStore: (topic: DemoTopicId) => StoredIds | null,
): boolean {
  if (!persisted) return false;
  if (topicWhenHidden !== topicNow) return true;
  if (topicNow === null) return false;
  return demoPathCheck(path, peekStore(topicNow)) !== "stay";
}
