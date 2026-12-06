import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyStatusTitleChanges,
  statusTitleChanges,
} from "./attendanceStatus";

const base = [
  { id: "1", title: "Present" },
  { id: "2", title: "Late" },
  { id: "3", title: "Absent" },
];

test("nothing changes when the list is the same or only grows", () => {
  assert.equal(statusTitleChanges(base, base).size, 0);
  assert.equal(
    statusTitleChanges(base, [...base, { id: "4", title: "Sick" }]).size,
    0,
  );
});

test("a renamed status carries its marks to the new name", () => {
  const next = [{ id: "1", title: "Here" }, base[1], base[2]];
  const changes = statusTitleChanges(base, next);
  assert.deepEqual([...changes], [["Present", "Here"]]);
  assert.equal(applyStatusTitleChanges("Present", changes), "Here");
  assert.equal(applyStatusTitleChanges("Late", changes), "Late");
});

test("a deleted status clears its marks", () => {
  const changes = statusTitleChanges(base, [base[0], base[2]]);
  assert.deepEqual([...changes], [["Late", null]]);
  assert.equal(applyStatusTitleChanges("Late", changes), "UNKNOW");
  assert.equal(applyStatusTitleChanges("UNKNOW", changes), "UNKNOW");
  assert.equal(applyStatusTitleChanges(undefined, changes), undefined);
});

test("deleting a status and adding one with the same name keeps the marks", () => {
  const next = [base[0], base[2], { id: "9", title: "Late" }];
  assert.equal(statusTitleChanges(base, next).size, 0);
});
