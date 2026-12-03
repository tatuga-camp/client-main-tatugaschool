// Pages show a SweetAlert with the API's error `message` when a request
// fails. In the demo, a feature the demo server does not have answers 501
// with the "Not available in the demo" message (the adapter hands it over in
// the visitor's language); this guard turns such an alert into a calm notice
// instead of an error with a "Code Error: 501" footer. Outside demo mode it
// changes nothing.

import { demoLanguageData } from "../data/languages/demo";
import { Language } from "../interfaces";
import { demoDisplayLanguage, isDemoUnavailableText } from "./language";
import { isDemoMode } from "./mode";

type SwalLike = { fire: (...args: any[]) => Promise<any> };

const mentionsUnavailable = isDemoUnavailableText;

/**
 * The arguments to fire instead, or null when the alert is not about a
 * feature missing from the demo. Covers Swal.fire(options) and
 * Swal.fire(title, text, icon).
 */
export function localizeDemoAlert(
  args: unknown[],
  language: Language,
): unknown[] | null {
  const [first] = args;
  const options =
    typeof first === "object" && first !== null
      ? (first as Record<string, unknown>)
      : null;
  const hit = options
    ? mentionsUnavailable(options.title) ||
      mentionsUnavailable(options.text) ||
      mentionsUnavailable(options.html)
    : args.slice(0, 2).some(mentionsUnavailable);
  if (!hit) return null;
  return [
    {
      icon: "info",
      title: demoLanguageData.unavailable(language),
      text: demoLanguageData.unavailableBody(language),
    },
  ];
}

let installed = false;

export function installSwalDemoGuard(swal: SwalLike): void {
  if (installed) return;
  installed = true;
  const originalFire = swal.fire.bind(swal);
  swal.fire = (...args: any[]) => {
    if (isDemoMode()) {
      const replacement = localizeDemoAlert(args, demoDisplayLanguage());
      if (replacement) return originalFire(...replacement);
    }
    return originalFire(...args);
  };
}
