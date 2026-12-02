import React, { memo } from "react";
import { BingoCard, BingoSize } from "../../../utils/bingo";

/**
 * One bingo card. Every measurement is in `cqw` (a share of the card's own
 * width), so the same markup is a small preview on screen and a full card on
 * paper. Grid lines are borders, not backgrounds: browsers leave backgrounds
 * out when printing unless the teacher turns them on.
 *
 * Colours come from the Tailwind theme: icon-color #383767, primary-color #2C7CD1.
 */
export const BINGO_CARD_CSS = `
.bingo-card{container-type:inline-size;width:100%}
.bingo-card-inner{display:flex;flex-direction:column;gap:2.5cqw;padding:4.5cqw;border:max(1.5px,.7cqw) solid #383767;border-radius:5cqw;background:#fff;color:#383767}
.bingo-card-title{-webkit-print-color-adjust:exact;print-color-adjust:exact;font-weight:700;letter-spacing:.1em;text-align:center;line-height:1.15;color:#2C7CD1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bingo-card-label{display:flex;align-items:flex-end;gap:2cqw;font-size:10px;font-size:4.2cqw;line-height:1.3;min-height:5.5cqw}
.bingo-card-label-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.bingo-card-label-line{flex:1;border-bottom:max(1px,.3cqw) solid #383767;margin-bottom:.8cqw}
.bingo-card-label-tag{flex-shrink:0;opacity:.7}
.bingo-card-grid{display:grid;aspect-ratio:1;border:max(1px,.4cqw) solid #383767;border-radius:2.5cqw;overflow:hidden}
.bingo-card-cell{display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;overflow:hidden;padding:1cqw;text-align:center;font-size:10px;font-weight:600;line-height:1.15;overflow-wrap:anywhere;border-right:max(1px,.3cqw) solid #383767;border-bottom:max(1px,.3cqw) solid #383767}
.bingo-card-cell-free{color:#2C7CD1;font-weight:700;background:rgba(44,124,209,.1);-webkit-print-color-adjust:exact;print-color-adjust:exact}
`;

// Rough width of one character, in em, for a bold face. Thai letters are wider
// than Latin lowercase; Thai vowel and tone marks sit above or below a letter
// and take no width, so they are removed before measuring.
function textWidth(text: string): number {
  let width = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= 0x0e00 && code <= 0x0e7f) width += 0.66;
    else if (/[A-Z0-9]/.test(char)) width += 0.64;
    else width += 0.54;
  }
  return width;
}

/**
 * Font size for one cell, in cqw. The text has to fit two ways: its longest
 * word on one line (so a word is not cut in half), and the whole text inside
 * the square.
 */
function cellFontSize(text: string, size: BingoSize): number {
  const cell = 90 / size; // the grid is the card minus its own padding
  const inner = cell - 3; // cell padding and grid lines
  const plain = text.replace(/\p{M}/gu, "");
  const longestWord = Math.max(0.6, ...plain.split(/\s+/).map(textWidth));
  const fitsWord = inner / longestWord;
  const fitsCell = inner / Math.sqrt(2.3 * Math.max(0.6, textWidth(plain)));
  return Math.max(cell * 0.07, Math.min(cell * 0.44, fitsWord, fitsCell));
}

type Props = {
  card: BingoCard;
  size: BingoSize;
  title: string;
  freeText: string;
  /** A student's name. Without one the card shows a line to write a name on. */
  name?: string;
  nameLabel: string;
  /** Student number, or "#3" for a card that belongs to no one yet. */
  tag: string;
};

function BingoCardView({
  card,
  size,
  title,
  freeText,
  name,
  nameLabel,
  tag,
}: Props) {
  const titleLength = Math.max(1, Array.from(title).length);
  return (
    <div className="bingo-card font-Anuphan">
      <div className="bingo-card-inner">
        {title && (
          <div
            className="bingo-card-title"
            style={{ fontSize: `${Math.min(11, 85 / titleLength)}cqw` }}
          >
            {title}
          </div>
        )}
        <div className="bingo-card-label">
          {name ? (
            <>
              <span className="bingo-card-label-tag">{tag}</span>
              <span className="bingo-card-label-name">{name}</span>
            </>
          ) : (
            <>
              <span>{nameLabel}</span>
              <span className="bingo-card-label-line" />
              <span className="bingo-card-label-tag">{tag}</span>
            </>
          )}
        </div>
        <div
          className="bingo-card-grid"
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {card.map((cell, index) => {
            const text = cell ?? freeText;
            return (
              <div
                key={index}
                className={`bingo-card-cell ${cell === null ? "bingo-card-cell-free" : ""}`}
                style={{
                  fontSize: `${cellFontSize(text, size)}cqw`,
                  borderRightWidth: index % size === size - 1 ? 0 : undefined,
                  borderBottomWidth: index >= size * (size - 1) ? 0 : undefined,
                }}
              >
                {text}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default memo(BingoCardView);
