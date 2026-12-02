import React, { memo } from "react";
import { BingoCard, BingoSize } from "../../../utils/bingo";
import BingoCardView from "./BingoCardView";

export type CardsPerPage = 1 | 2 | 4;
export type CardOwner = { name?: string; tag: string };

/** Everything a page needs besides which cards are on it. */
export type SheetContent = {
  cards: BingoCard[];
  owners: CardOwner[];
  size: BingoSize;
  title: string;
  freeText: string;
  nameLabel: string;
  perPage: CardsPerPage;
};

// A4 portrait with a 10 mm margin leaves 190 x 277 mm for the cards.
export const PAGE_WIDTH_MM = 210;
export const PAGE_HEIGHT_MM = 297;
export const PAGE_MARGIN_MM = 10;
/** How wide one card is, for each "cards per page" choice. */
export const SLOT_MM: Record<CardsPerPage, number> = { 1: 178, 2: 106, 4: 88 };

/**
 * Layout of a sheet, written once and used twice: on paper (`unit` gives mm)
 * and in the on-screen page preview (`unit` gives a share of the preview's
 * width). Because both come from the same numbers, the preview is what prints.
 */
export function sheetCss(unit: (mm: number) => string, scope: string): string {
  return `
${scope} .bingo-sheet{display:grid;place-items:center}
${scope} .bingo-sheet-1{grid-template:1fr/1fr}
${scope} .bingo-sheet-2{grid-template:1fr 1fr/1fr}
${scope} .bingo-sheet-4{grid-template:1fr 1fr/1fr 1fr}
${scope} .bingo-sheet-1 .bingo-slot{width:${unit(SLOT_MM[1])}}
${scope} .bingo-sheet-2 .bingo-slot{width:${unit(SLOT_MM[2])}}
${scope} .bingo-sheet-4 .bingo-slot{width:${unit(SLOT_MM[4])}}
`;
}

type Props = SheetContent & {
  /** The cards on this page. */
  indexes: number[];
};

/** One page of cards. A short last page fills its first slots. */
function BingoSheet({
  indexes,
  cards,
  owners,
  size,
  title,
  freeText,
  nameLabel,
  perPage,
}: Props) {
  return (
    <div className={`bingo-sheet bingo-sheet-${perPage}`}>
      {indexes.map((index) => (
        <div key={index} className="bingo-slot">
          <BingoCardView
            card={cards[index]}
            size={size}
            title={title}
            freeText={freeText}
            nameLabel={nameLabel}
            name={owners[index]?.name}
            tag={owners[index]?.tag ?? ""}
          />
        </div>
      ))}
    </div>
  );
}

export default memo(BingoSheet);
