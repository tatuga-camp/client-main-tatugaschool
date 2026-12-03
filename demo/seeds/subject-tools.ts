// Seed for topic "subject-tools": the prepared sample subject
// (seedReadySubject) as it is. The tools are client-side popups: the wheel
// and Bingo draw from the subject's 10 active students, and what the visitor
// has had on screen is recorded in store.seenGuides, which starts empty.

import type { DemoStore } from "../store";
import { seedReadySubject } from "./readySubject";

export function seedSubjectTools(language: "en" | "th"): DemoStore {
  return { ...seedReadySubject("subject-tools", language), seenGuides: [] };
}
