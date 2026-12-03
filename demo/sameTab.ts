// Links that open a new tab (a student's report from the grade table), in a
// browser that cannot keep the demo.
//
// A new tab starts with nothing: when site data is blocked the demo lives in
// this page's memory only, so the new tab would load as a real page and end
// on the sign-in page, and the step it was opened for could never be done.
// The guide (components/demo/DemoGuide.tsx) opens such links in this tab
// instead. Browsers that keep the demo are left alone: the new tab finds it.

/** The parts of an `<a>` this reads. */
export type LinkLike = {
  href: string;
  target: string;
  hasAttribute: (name: string) => boolean;
};

/**
 * The in-app path to open in this tab instead of a new one, or null to leave
 * the click to the browser: only for a `target="_blank"` link to a page of
 * this site that is not a download.
 */
export function sameTabPath(link: LinkLike, origin: string): string | null {
  if (link.target.toLowerCase() !== "_blank") return null;
  if (link.hasAttribute("download")) return null;
  let url: URL;
  try {
    url = new URL(link.href, origin);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.origin !== origin) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** The parts of a click this reads. */
export type ClickLike = {
  defaultPrevented: boolean;
  button: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};

/**
 * True for a plain left click nobody has handled yet. A click with Ctrl,
 * Cmd, Shift or Alt asks the browser for a new tab, a new window or a
 * download: that stays the browser's, even though such a tab cannot keep
 * the demo.
 */
export function isPlainClick(event: ClickLike): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.altKey
  );
}
