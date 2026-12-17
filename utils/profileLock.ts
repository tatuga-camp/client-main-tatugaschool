import type { Classroom } from "../interfaces";
import { splitLevel } from "./classLevel";

// Keep in step with src/class/profile-lock.ts in the main server, which is
// what decides; this copy only shows the switch in the right position.
const ABOVE_GRADE_6 =
  /มัธยม|^ม\.?\s*[\d๐-๙]|ปวช|ปวส|อุดม|มหาวิทยาลัย|secondary|high|vocational|university|^m\.?\s*\d/i;
const NUMBERED_GRADE = /^(?:grade|year|g|y)\.?\s*(\d+)/i;

/** Young classes start locked; only a level clearly above grade 6 does not. */
export function isProfileLockedByDefault(
  level: string | null | undefined,
): boolean {
  const { grade } = splitLevel(level);
  if (ABOVE_GRADE_6.test(grade)) return false;
  const numbered = NUMBERED_GRADE.exec(grade);
  return !(numbered && Number(numbered[1]) > 6);
}

/** The teacher's choice, or the default for the level until they choose. */
export function isProfileLocked(
  classroom: Pick<Classroom, "level" | "isProfileLocked">,
): boolean {
  return classroom.isProfileLocked ?? isProfileLockedByDefault(classroom.level);
}
