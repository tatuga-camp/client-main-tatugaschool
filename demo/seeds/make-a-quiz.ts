// Seed for topic "make-a-quiz": the prepared sample subject
// (seedReadySubject) with no classwork yet. The visitor makes the quiz.
//
// Also the three sample questions the panel's "Add 3 sample questions" button
// adds (through the fake server, POST /v1/quiz/questions): one of each type,
// so the monitor shows both scoring rules at work.

import type { Language, QuizQuestionInput } from "../../interfaces";
import type { DemoStore } from "../store";
import { seedReadySubject } from "./readySubject";

export function seedMakeAQuiz(language: "en" | "th"): DemoStore {
  return seedReadySubject("make-a-quiz", language);
}

const QUESTIONS: Record<Language, QuizQuestionInput[]> = {
  en: [
    {
      type: "SINGLE",
      prompt: "Which planet is closest to the Sun?",
      points: 1,
      options: [
        { id: "mercury", text: "Mercury", isCorrect: true },
        { id: "venus", text: "Venus", isCorrect: false },
        { id: "earth", text: "Earth", isCorrect: false },
        { id: "mars", text: "Mars", isCorrect: false },
      ],
      blanks: [],
    },
    {
      type: "MULTIPLE",
      prompt: "Which of these are states of matter? Choose every right answer.",
      points: 2,
      options: [
        { id: "solid", text: "Solid", isCorrect: true },
        { id: "liquid", text: "Liquid", isCorrect: true },
        { id: "gas", text: "Gas", isCorrect: true },
        { id: "energy", text: "Energy", isCorrect: false },
      ],
      blanks: [],
    },
    {
      type: "FILL_BLANK",
      prompt: "Plants take in {{co2}} and give off {{o2}}.",
      points: 2,
      options: [],
      blanks: [
        { id: "co2", acceptedAnswers: ["carbon dioxide", "CO2"] },
        { id: "o2", acceptedAnswers: ["oxygen", "O2"] },
      ],
    },
  ],
  th: [
    {
      type: "SINGLE",
      prompt: "ดาวเคราะห์ดวงใดอยู่ใกล้ดวงอาทิตย์ที่สุด",
      points: 1,
      options: [
        { id: "mercury", text: "ดาวพุธ", isCorrect: true },
        { id: "venus", text: "ดาวศุกร์", isCorrect: false },
        { id: "earth", text: "โลก", isCorrect: false },
        { id: "mars", text: "ดาวอังคาร", isCorrect: false },
      ],
      blanks: [],
    },
    {
      type: "MULTIPLE",
      prompt: "ข้อใดคือสถานะของสสาร (เลือกได้หลายข้อ)",
      points: 2,
      options: [
        { id: "solid", text: "ของแข็ง", isCorrect: true },
        { id: "liquid", text: "ของเหลว", isCorrect: true },
        { id: "gas", text: "แก๊ส", isCorrect: true },
        { id: "energy", text: "พลังงาน", isCorrect: false },
      ],
      blanks: [],
    },
    {
      type: "FILL_BLANK",
      prompt: "พืชดูดซับ {{co2}} และปล่อย {{o2}} ออกมา",
      points: 2,
      options: [],
      blanks: [
        { id: "co2", acceptedAnswers: ["คาร์บอนไดออกไซด์", "CO2"] },
        { id: "o2", acceptedAnswers: ["ออกซิเจน", "O2"] },
      ],
    },
  ],
};

/** The panel's sample questions, in the visitor's language (fresh copies). */
export function sampleQuizQuestions(language: Language): QuizQuestionInput[] {
  return JSON.parse(JSON.stringify(QUESTIONS[language])) as QuizQuestionInput[];
}
