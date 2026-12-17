/**
 * Choice colours and letters for the live game. The order is fixed by the
 * plan: error, primary, a darker warning (white text stays readable), success.
 * Class names are full literals so Tailwind keeps them.
 */
const CHOICE_CLASSES = [
  "bg-error-color",
  "bg-primary-color",
  "bg-[#E0A800]",
  "bg-success-color",
] as const;

/** A, B, ... Z, AA, AB ... (a question may have more than 26 choices). */
function letterFor(index: number): string {
  let n = Math.max(0, Math.floor(index));
  let out = "";
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

export function choiceStyle(index: number): { letter: string; className: string } {
  const i = Math.max(0, Math.floor(index));
  return { letter: letterFor(i), className: CHOICE_CLASSES[i % 4] };
}

/**
 * How the choices fill the projector. Few choices stretch over the free height
 * with large text; many go into up to four tight columns, because the class
 * cannot scroll the teacher's screen. The question and the reveal share this,
 * so a choice stays in the same place.
 */
export function choiceLayout(count: number): { list: string; item: string; badge: string } {
  if (count <= 4)
    return {
      list: "grid max-h-[28rem] flex-1 auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2",
      item: "min-h-[5rem] px-5 py-3 text-2xl lg:text-3xl",
      badge: "h-12 min-w-[3rem]",
    };
  if (count <= 8)
    return {
      list: "grid max-h-[32rem] flex-1 auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2",
      item: "px-4 py-3 text-xl lg:text-2xl",
      badge: "h-9 min-w-[2.25rem]",
    };
  return {
    list: "grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4",
    item: "px-3 py-2 text-base",
    badge: "h-8 min-w-[2rem]",
  };
}

/** "482913" -> "482 913"; anything not six characters is left alone. */
export function formatJoinCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}
