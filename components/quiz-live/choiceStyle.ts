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

/** "482913" -> "482 913"; anything not six characters is left alone. */
export function formatJoinCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}
