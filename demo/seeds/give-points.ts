// Seed for topic "give-points": the prepared sample subject
// (seedReadySubject): Room 1 with 10 students, Science with the server's
// default point items, and nobody has points yet, so every total reads 0 and
// the cards visibly change as the visitor gives points.

import type { DemoStore } from "../store";
import { seedReadySubject } from "./readySubject";

export function seedGivePoints(language: "en" | "th"): DemoStore {
  return seedReadySubject("give-points", language);
}
