// Load auth before api-service: the two import each other, and under CommonJS (tsx --test)
// only this order resolves (webpack's ESM build hoists either way).
import "../../services/auth";
import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Assignment } from "../../interfaces";
import QuizSettingsPanel, { SaveSettings } from "./QuizSettingsPanel";

const quiz = {
  id: "quiz1",
  type: "Quiz",
  status: "Draft",
  title: "Quiz",
  description: "",
  beginDate: "2026-12-03T14:20:00.000Z",
  dueDate: null,
  allowStudentViewScore: true,
  quizSettings: null,
} as unknown as Assignment;

function render(saveRef: React.MutableRefObject<SaveSettings | null>) {
  const client = new QueryClient();
  client.setQueryData(["language"], "en");
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <QuizSettingsPanel assignment={quiz} saveRef={saveRef} />
    </QueryClientProvider>,
  );
}

test("the settings tab has no save button of its own: the page header saves", () => {
  const html = render({ current: null });
  assert.ok(html.includes("Self-study"), "the panel rendered");
  assert.ok(!/save/i.test(html), "no save button in the panel");
});

test("the header gets a save that is a no-op while nothing changed", async () => {
  const saveRef = { current: null as SaveSettings | null };
  render(saveRef);
  assert.equal(await saveRef.current?.(), "clean");
});
