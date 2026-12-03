// Demo topics: each one's steps and the page it opens on.

import type { DemoTopic } from "../guide";
import { DEMO_TOPIC_IDS } from "../mode";
import type { DemoTopicId } from "../mode";
import type { DemoStore } from "../store";
import { assignAndGradeTopic } from "./assign-and-grade";
import { firstSubjectTopic } from "./firstSubject";
import { givePointsTopic } from "./give-points";
import { gradesAndReportsTopic } from "./grades-and-reports";
import { makeAQuizTopic } from "./make-a-quiz";
import { subjectToolsTopic } from "./subject-tools";
import { takeAttendanceTopic } from "./take-attendance";

const TOPICS: Record<DemoTopicId, DemoTopic> = {
  "first-subject": firstSubjectTopic,
  "take-attendance": takeAttendanceTopic,
  "assign-and-grade": assignAndGradeTopic,
  "make-a-quiz": makeAQuizTopic,
  "give-points": givePointsTopic,
  "subject-tools": subjectToolsTopic,
  "grades-and-reports": gradesAndReportsTopic,
};

export function getTopic(id: DemoTopicId): DemoTopic {
  return TOPICS[id];
}

/** The page a topic opens on, built from that topic's store. */
export function demoStartUrl(topic: DemoTopicId, store: DemoStore): string {
  return getTopic(topic).startUrl(store);
}

/** The topic after `id` in how-to order (DEMO_TOPIC_IDS), or null after the last. */
export function nextTopicId(id: DemoTopicId): DemoTopicId | null {
  const index = DEMO_TOPIC_IDS.indexOf(id);
  return index >= 0 && index + 1 < DEMO_TOPIC_IDS.length
    ? DEMO_TOPIC_IDS[index + 1]
    : null;
}
