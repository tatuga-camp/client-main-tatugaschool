import { test } from "node:test";
import assert from "node:assert/strict";
import { choiceLayout, choiceStyle, formatJoinCode } from "./choiceStyle";

test("choiceStyle letters run A, B, C...", () => {
  assert.equal(choiceStyle(0).letter, "A");
  assert.equal(choiceStyle(1).letter, "B");
  assert.equal(choiceStyle(5).letter, "F");
  assert.equal(choiceStyle(19).letter, "T");
});

test("choiceStyle colours cycle every 4", () => {
  assert.equal(choiceStyle(4).className, choiceStyle(0).className);
  assert.equal(choiceStyle(7).className, choiceStyle(3).className);
  const four = new Set([0, 1, 2, 3].map((i) => choiceStyle(i).className));
  assert.equal(four.size, 4);
});

test("choiceStyle colours follow the global order", () => {
  assert.match(choiceStyle(0).className, /bg-error-color/);
  assert.match(choiceStyle(1).className, /bg-primary-color/);
  assert.match(choiceStyle(2).className, /bg-\[#E0A800\]/);
  assert.match(choiceStyle(3).className, /bg-success-color/);
});

test("choiceStyle letters past Z keep going", () => {
  assert.equal(choiceStyle(26).letter, "AA");
  assert.equal(choiceStyle(27).letter, "AB");
});

test("formatJoinCode splits six digits in two groups", () => {
  assert.equal(formatJoinCode("482913"), "482 913");
  assert.equal(formatJoinCode("12"), "12");
});

test("choiceLayout: few choices stretch, many go into four columns", () => {
  // The class cannot scroll the projector, so 20 choices must not be 10 rows.
  assert.match(choiceLayout(4).list, /flex-1 auto-rows-fr/);
  assert.match(choiceLayout(8).list, /sm:grid-cols-2/);
  assert.match(choiceLayout(9).list, /lg:grid-cols-4/);
  assert.match(choiceLayout(20).list, /lg:grid-cols-4/);
});
