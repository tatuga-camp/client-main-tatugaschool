import test from "node:test";
import assert from "node:assert/strict";
import { LuArrowLeftRight, LuHand, LuSmile } from "react-icons/lu";
import { ITEM_STYLE } from "./itemStyle";

test("item colours match the spec", () => {
  assert.deepEqual(
    [ITEM_STYLE.meme.color, ITEM_STYLE.meme.bg],
    ["#27AE60", "#E5F6EC"],
  );
  assert.deepEqual(
    [ITEM_STYLE.swap.color, ITEM_STYLE.swap.bg],
    ["#2C7CD1", "#E3EEFB"],
  );
  assert.deepEqual(
    [ITEM_STYLE.steal.color, ITEM_STYLE.steal.bg],
    ["#F04438", "#FDE4E1"],
  );
  for (const k of ["meme", "swap", "steal"] as const) {
    assert.equal(typeof ITEM_STYLE[k].Icon, "function");
  }
});

test("item icons are the same Lucide glyphs the phone app uses", () => {
  assert.equal(ITEM_STYLE.meme.Icon, LuSmile);
  assert.equal(ITEM_STYLE.swap.Icon, LuArrowLeftRight);
  assert.equal(ITEM_STYLE.steal.Icon, LuHand);
});
