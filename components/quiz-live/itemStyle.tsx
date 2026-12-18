import type { IconType } from "react-icons";
import { LuArrowLeftRight, LuHand, LuSmile } from "react-icons/lu";
import type { LiveItemKind } from "../../interfaces/LiveQuiz";

/** Item colours and icons; the phone app (client-student-tatugaschool,
 *  components/live-quiz/itemStyle.tsx) uses the same ones: keep them in step. */
export const ITEM_STYLE: Record<
  LiveItemKind,
  { color: string; bg: string; Icon: IconType }
> = {
  meme: { color: "#27AE60", bg: "#E5F6EC", Icon: LuSmile },
  swap: { color: "#2C7CD1", bg: "#E3EEFB", Icon: LuArrowLeftRight },
  steal: { color: "#F04438", bg: "#FDE4E1", Icon: LuHand },
};
