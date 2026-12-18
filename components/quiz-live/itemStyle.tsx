import type { IconType } from "react-icons";
import { MdEmojiEmotions, MdPanTool, MdSwapHoriz } from "react-icons/md";
import type { LiveItemKind } from "../../interfaces/LiveQuiz";

/** Item colours and icons; the phone app uses the same ones. */
export const ITEM_STYLE: Record<
  LiveItemKind,
  { color: string; bg: string; Icon: IconType }
> = {
  meme: { color: "#27AE60", bg: "#E5F6EC", Icon: MdEmojiEmotions },
  swap: { color: "#2C7CD1", bg: "#E3EEFB", Icon: MdSwapHoriz },
  steal: { color: "#F04438", bg: "#FDE4E1", Icon: MdPanTool },
};
