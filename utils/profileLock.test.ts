import assert from "node:assert/strict";
import { test } from "node:test";
import { ClassLevelList } from "../data/classLevel";
import { isProfileLocked, isProfileLockedByDefault } from "./profileLock";

test("every listed level up to Primary 6 starts locked, the rest open", () => {
  const locked = ClassLevelList.filter((level) =>
    isProfileLockedByDefault(`${level.title}/1`),
  ).map((level) => level.titleEn);
  assert.deepEqual(locked, [
    "Kindergarten",
    "Primary 1",
    "Primary 2",
    "Primary 3",
    "Primary 4",
    "Primary 5",
    "Primary 6",
  ]);
});

test("levels typed by hand", () => {
  for (const level of ["ป.6/1", "P5", "Grade 6/7", "ห้องเรียนพิเศษ/1", "", undefined]) {
    assert.equal(isProfileLockedByDefault(level), true, String(level));
  }
  for (const level of ["ม.1/3", "ม.๓", "M.4", "Secondary 1", "Grade 7/1", "Year 10"]) {
    assert.equal(isProfileLockedByDefault(level), false, level);
  }
});

test("the teacher's choice wins over the level", () => {
  const young = "ประถมศึกษาปีที่ 1/1";
  const older = "มัธยมศึกษาปีที่ 1/1";
  assert.equal(isProfileLocked({ level: young, isProfileLocked: false }), false);
  assert.equal(isProfileLocked({ level: older, isProfileLocked: true }), true);
  assert.equal(isProfileLocked({ level: older, isProfileLocked: null }), false);
  assert.equal(isProfileLocked({ level: young }), true);
});
