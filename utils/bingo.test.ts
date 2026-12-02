import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bingoLines,
  bingoPages,
  clampPage,
  cellsNeeded,
  hasBingo,
  hasFreeCell,
  makeBingoCard,
  makeBingoCards,
  MAX_BINGO_CARDS,
  numberItemsText,
  parseBingoItems,
} from "./bingo";
import { seededRandom } from "./card-deck";

const numbers = (to: number) => parseBingoItems(numberItemsText(1, to));

test("parseBingoItems: one per line, trimmed, blanks and repeats dropped", () => {
  assert.deepEqual(
    parseBingoItems("  cat \n\ndog\r\nCAT\n  big   red  bus \n"),
    ["cat", "dog", "big red bus"],
  );
  assert.deepEqual(parseBingoItems("   \n \n"), []);
});

test("parseBingoItems: a single line splits on commas, many lines do not", () => {
  assert.deepEqual(parseBingoItems("cat, dog ,bird,"), ["cat", "dog", "bird"]);
  assert.deepEqual(parseBingoItems("แมว，หมา"), ["แมว", "หมา"]);
  assert.deepEqual(parseBingoItems("Hello, world\nBye"), [
    "Hello, world",
    "Bye",
  ]);
});

test("cellsNeeded: free centre only exists on odd grids", () => {
  assert.equal(cellsNeeded(3, true), 8);
  assert.equal(cellsNeeded(3, false), 9);
  assert.equal(cellsNeeded(4, true), 16);
  assert.equal(cellsNeeded(5, true), 24);
  assert.equal(hasFreeCell(4, true), false);
  assert.equal(hasFreeCell(5, false), false);
});

test("makeBingoCard: right size, no repeats, free cell in the middle", () => {
  const items = numbers(75);
  const card = makeBingoCard(items, 5, true, seededRandom(1));
  assert.equal(card.length, 25);
  assert.equal(card[12], null);
  const filled = card.filter((cell) => cell !== null);
  assert.equal(filled.length, 24);
  assert.equal(new Set(filled).size, 24);
  assert.ok(filled.every((cell) => items.includes(cell as string)));

  const noFree = makeBingoCard(items, 4, true, seededRandom(1));
  assert.equal(noFree.length, 16);
  assert.ok(noFree.every((cell) => cell !== null));
});

test("makeBingoCards: same seed gives the same cards, and cards differ", () => {
  const items = numbers(30);
  const a = makeBingoCards(items, 5, true, 40, seededRandom(7));
  const b = makeBingoCards(items, 5, true, 40, seededRandom(7));
  assert.deepEqual(a, b);
  assert.equal(a.length, 40);
  assert.equal(new Set(a.map((card) => card.join("|"))).size, 40);
  assert.notDeepEqual(a, makeBingoCards(items, 5, true, 40, seededRandom(8)));
});

test("makeBingoCards: too few items gives no cards; count is clamped", () => {
  assert.deepEqual(makeBingoCards(numbers(23), 5, true, 3), []);
  assert.equal(makeBingoCards(numbers(24), 5, true, 3).length, 3);
  assert.equal(makeBingoCards(numbers(9), 3, false, -2).length, 0);
  assert.equal(
    makeBingoCards(numbers(30), 3, true, 9999).length,
    MAX_BINGO_CARDS,
  );
});

test("makeBingoCards: still returns every card when repeats are unavoidable", () => {
  // A random source that never changes makes every shuffle the same card.
  const cards = makeBingoCards(numbers(9), 3, false, 50, () => 0.5);
  assert.equal(cards.length, 50);
});

test("bingoLines: rows, columns and two diagonals", () => {
  const lines = bingoLines(3);
  assert.equal(lines.length, 8);
  assert.deepEqual(lines[0], [0, 1, 2]);
  assert.deepEqual(lines[3], [0, 3, 6]);
  assert.deepEqual(lines[6], [0, 4, 8]);
  assert.deepEqual(lines[7], [2, 4, 6]);
});

test("hasBingo: a full line wins, the free cell counts as called", () => {
  const card = ["a", "b", "c", "d", null, "f", "g", "h", "i"];
  assert.equal(hasBingo(card, 3, new Set()), false);
  assert.equal(hasBingo(card, 3, new Set(["a", "b"])), false);
  assert.equal(hasBingo(card, 3, new Set(["a", "b", "c"])), true);
  assert.equal(hasBingo(card, 3, new Set(["d", "f"])), true);
  assert.equal(hasBingo(card, 3, new Set(["a", "i"])), true);
  assert.equal(hasBingo(card, 3, new Set(["c", "g"])), true);
  assert.equal(hasBingo(card, 3, new Set(["a", "f", "h"])), false);
});

test("bingoPages: cards split into pages in order, last page may be short", () => {
  assert.deepEqual(bingoPages(5, 2), [[0, 1], [2, 3], [4]]);
  assert.deepEqual(bingoPages(0, 2), []);
  assert.deepEqual(bingoPages(4, 4), [[0, 1, 2, 3]]);
  assert.deepEqual(bingoPages(3, 1), [[0], [1], [2]]);
});

test("clampPage: stays on an existing page, 0 when there are none", () => {
  assert.equal(clampPage(9, 3), 2);
  assert.equal(clampPage(-1, 3), 0);
  assert.equal(clampPage(1, 3), 1);
  assert.equal(clampPage(2, 0), 0);
});
