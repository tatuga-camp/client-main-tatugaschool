// The language the demo's own messages are shown in, and the "Not available
// in the demo" text in that language.

import { demoLanguageData } from "../data/languages/demo";
import { Language } from "../interfaces";
import { getDemoLanguage } from "./mode";
import { DEMO_UNAVAILABLE_MESSAGE } from "./server/responses";

const LANGUAGES: Language[] = ["en", "th"];

/** Demo language, then the saved preference, then the browser. Read-only. */
export function demoDisplayLanguage(): Language {
  const demoLanguage = getDemoLanguage();
  if (demoLanguage) return demoLanguage;
  if (typeof window === "undefined") return "en";
  try {
    const stored = window.localStorage.getItem("language");
    if (stored === "en" || stored === "th") return stored;
  } catch {
    // fall through to the browser language
  }
  try {
    const browser = (window.navigator?.language ?? "").toLowerCase();
    return browser.startsWith("th") ? "th" : "en";
  } catch {
    return "en";
  }
}

/** "Not available in the demo" in the language the visitor is reading. */
export function demoUnavailableText(): string {
  return demoLanguageData.unavailable(demoDisplayLanguage());
}

/** True for text carrying the demo server's 501 message, in any language. */
export function isDemoUnavailableText(value: unknown): boolean {
  if (typeof value !== "string") return false;
  if (value.includes(DEMO_UNAVAILABLE_MESSAGE)) return true;
  return LANGUAGES.some((language) =>
    value.includes(demoLanguageData.unavailable(language)),
  );
}
