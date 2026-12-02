import { shuffleIds } from "./card-deck";

/**
 * Pure logic for the Bingo generator. A card is `size * size` cells in row
 * order; `null` is the free space in the middle. Randomness arrives as an
 * argument so the same seed always gives the same cards (the preview and the
 * printed sheets must match).
 */
export type BingoSize = 3 | 4 | 5;
export type BingoCell = string | null;
export type BingoCard = BingoCell[];

export const BINGO_SIZES: BingoSize[] = [3, 4, 5];
export const MAX_BINGO_CARDS = 200;

/**
 * One item per line. A single line with commas ("cat, dog, bird") is split on
 * the commas instead, so a pasted list works too. Blank and repeated items
 * (ignoring case and extra spaces) are dropped; the first spelling is kept.
 */
export function parseBingoItems(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const raw = lines.length === 1 ? lines[0].split(/[,，]/) : lines;
  const seen = new Set<string>();
  const items: string[] = [];
  for (const entry of raw) {
    const item = entry.trim().replace(/\s+/g, " ");
    const key = item.toLocaleLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }
  return items;
}

/** "1\n2\n3…" for the quick-fill buttons. */
export function numberItemsText(from: number, to: number): string {
  const numbers: string[] = [];
  for (let n = from; n <= to; n++) numbers.push(String(n));
  return numbers.join("\n");
}

/** Only a grid with an odd side has a middle cell. */
export const hasFreeCell = (size: BingoSize, freeCenter: boolean) =>
  freeCenter && size % 2 === 1;

/** How many different items one card needs. */
export const cellsNeeded = (size: BingoSize, freeCenter: boolean) =>
  size * size - (hasFreeCell(size, freeCenter) ? 1 : 0);

export function makeBingoCard(
  items: string[],
  size: BingoSize,
  freeCenter: boolean,
  random: () => number = Math.random,
): BingoCard {
  const picked: BingoCell[] = shuffleIds(items, random).slice(
    0,
    cellsNeeded(size, freeCenter),
  );
  if (hasFreeCell(size, freeCenter)) {
    picked.splice((size * size - 1) / 2, 0, null);
  }
  return picked;
}

/**
 * `count` cards, each a fresh shuffle. Returns [] when there are too few items
 * to fill one card. Two cards are made different whenever a few reshuffles can
 * manage it; with very few items and many cards, repeats cannot be avoided.
 */
export function makeBingoCards(
  items: string[],
  size: BingoSize,
  freeCenter: boolean,
  count: number,
  random: () => number = Math.random,
): BingoCard[] {
  if (items.length < cellsNeeded(size, freeCenter)) return [];
  const total = Math.max(0, Math.min(MAX_BINGO_CARDS, Math.floor(count)));
  const seen = new Set<string>();
  const cards: BingoCard[] = [];
  for (let i = 0; i < total; i++) {
    let card = makeBingoCard(items, size, freeCenter, random);
    for (let tries = 0; tries < 20 && seen.has(card.join("\u0000")); tries++) {
      card = makeBingoCard(items, size, freeCenter, random);
    }
    seen.add(card.join("\u0000"));
    cards.push(card);
  }
  return cards;
}

/** Every row, column and both diagonals, as cell indexes. */
export function bingoLines(size: BingoSize): number[][] {
  const lines: number[][] = [];
  const range = Array.from({ length: size }, (_, i) => i);
  for (const r of range) lines.push(range.map((c) => r * size + c));
  for (const c of range) lines.push(range.map((r) => r * size + c));
  lines.push(range.map((i) => i * size + i));
  lines.push(range.map((i) => i * size + (size - 1 - i)));
  return lines;
}

/** True when a full row, column or diagonal is called (the free cell counts). */
export function hasBingo(
  card: BingoCard,
  size: BingoSize,
  called: ReadonlySet<string>,
): boolean {
  return bingoLines(size).some((line) =>
    line.every((index) => {
      const cell = card[index];
      return cell === null || called.has(cell);
    }),
  );
}

/** Which cards go on which printed page: card indexes, in order. */
export function bingoPages(cardCount: number, perPage: number): number[][] {
  const pages: number[][] = [];
  for (let start = 0; start < cardCount; start += perPage) {
    const page: number[] = [];
    for (let i = start; i < Math.min(start + perPage, cardCount); i++) {
      page.push(i);
    }
    pages.push(page);
  }
  return pages;
}

/** Keeps a 0-based page number on a page that exists; 0 when there are none. */
export function clampPage(page: number, pageCount: number): number {
  return Math.max(0, Math.min(page, pageCount - 1));
}
