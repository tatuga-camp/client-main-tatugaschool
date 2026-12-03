import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type {
  Attendance,
  AttendanceRow,
  AttendanceStatusList,
  AttendanceTable,
} from "../../interfaces";
import { guideProgress, markGuideSeen, stepTargets } from "../guide";
import type { DemoRoute } from "../guide";
import { enterDemo } from "../mode";
import { readySubjectOf } from "../seeds/readySubject";
import { seedTakeAttendance } from "../seeds/take-attendance";
import {
  DemoAttendanceTable,
  DemoStore,
  loadDemoStore,
  resetDemoStore,
  saveDemoStore,
} from "../store";
import { DEMO_UNAVAILABLE_MESSAGE, handleDemoRequest } from "../server/router";
import { getTopic } from "./index";
import { hasChangedStatus, hasTakenAttendance } from "./take-attendance";

const topic = getTopic("take-attendance");
const HEX_ID = /^[0-9a-f]{24}$/;

// ---------- browser stand-ins ----------

type Globals = { window?: unknown; localStorage?: unknown; sessionStorage?: unknown };
const globals = globalThis as unknown as Globals;

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

function useDemo(language: "en" | "th" = "en") {
  const local = memoryStorage();
  const session = memoryStorage();
  globals.window = {
    localStorage: local,
    sessionStorage: session,
    navigator: { language: "en-US" },
  };
  globals.localStorage = local;
  globals.sessionStorage = session;
  enterDemo("take-attendance", language);
  resetDemoStore("take-attendance");
}

beforeEach(() => useDemo("en"));

afterEach(() => {
  delete globals.window;
  delete globals.localStorage;
  delete globals.sessionStorage;
});

function call(
  method: "GET" | "PATCH" | "POST" | "DELETE",
  path: string,
  body: unknown = undefined,
) {
  return handleDemoRequest({ method, path, query: {}, body });
}

const store = () => loadDemoStore("take-attendance");

/** Lets the clock move, so two requests get different times (as in the browser). */
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

function ids() {
  const s = store();
  const ready = readySubjectOf(s);
  const table = s.attendanceTables.find((t) => t.subjectId === ready.subject.id);
  assert.ok(table);
  return { ...ready, table };
}

function today(hours: number): string {
  const date = new Date();
  date.setHours(hours, 0, 0, 0);
  return date.toISOString();
}

/** What AttendanceChecker does on save: create the row, then PATCH every student's status. */
async function takeAttendance(statusOf: (number: number) => string) {
  const { table, studentOnSubjects } = ids();
  const createdRow = call("POST", "/v1/attendance-rows/", {
    startDate: today(8),
    endDate: today(9),
    note: "",
    attendanceTableId: table.id,
    type: "NORMAL",
  });
  assert.equal(createdRow.status, 201);
  const row = createdRow.data as AttendanceRow & { attendances: Attendance[] };
  await tick();
  const saved = call("PATCH", "/v1/attendances/many", {
    data: studentOnSubjects.map((s) => ({
      query: {
        attendanceId: row.attendances.find((a) => a.studentOnSubjectId === s.id)!.id,
      },
      body: { status: statusOf(Number(s.number)), note: "" },
    })),
  });
  assert.equal(saved.status, 200);
  await tick();
  return row;
}

function subjectRoute(menu?: string): DemoRoute {
  const subjectId = store().subjects[0].id;
  return {
    pathname: "/subject/[subjectId]",
    query: menu ? { subjectId, menu } : { subjectId },
  };
}

function progress(route: DemoRoute = subjectRoute()) {
  return guideProgress(topic, store(), route);
}

function markCheckerSeen() {
  const s = store();
  markGuideSeen(s, "attendance-checker");
  saveDemoStore(s);
}

// ---------- registration, strings ----------

test("take-attendance: registered with its title and steps in both languages", () => {
  assert.equal(topic.id, "take-attendance");
  assert.equal(topic.title("en"), "Take attendance");
  assert.equal(topic.title("th"), "เช็กชื่อนักเรียน");
  assert.ok(topic.steps.length >= 3 && topic.steps.length <= 6);
  for (const lang of ["en", "th"] as const) {
    assert.ok(topic.finishTitle(lang).length > 0);
    assert.ok(topic.finishBody(lang).length > 0);
    for (const step of topic.steps) {
      assert.ok(step.title(lang).length > 0, step.id);
      assert.ok(step.body(lang).length > 0, step.id);
    }
  }
  assert.notEqual(topic.steps[1].body("en"), topic.steps[1].body("th"));
  // QR check-in is mentioned in a step body, in both languages.
  assert.ok(topic.steps.some((step) => /QR/.test(step.body("en"))));
  assert.ok(topic.steps.some((step) => /QR/.test(step.body("th"))));
});

// ---------- seed ----------

test("take-attendance: the seed is the prepared subject and the topic opens on it", () => {
  for (const lang of ["en", "th"] as const) {
    const s = seedTakeAttendance(lang);
    assert.equal(s.topic, "take-attendance");
    assert.equal(s.language, lang);
    const ready = readySubjectOf(s);
    assert.equal(ready.students.length, 10);
    assert.equal(ready.studentOnSubjects.length, 10);
    assert.ok(topic.startUrl(s).startsWith(`/subject/${ready.subject.id}`));
  }
});

test("seed: one attendance table with its five statuses in the visitor's language", () => {
  const en = seedTakeAttendance("en");
  assert.equal(en.attendanceTables.length, 1);
  assert.equal(en.attendanceTables[0].title, "Default");
  assert.equal(en.attendanceTables[0].description, "Attendance table for Science");
  assert.deepEqual(
    en.attendanceTables[0].statusLists.map((s) => [s.title, s.value]),
    [
      ["Present", 1],
      ["Late", 1],
      ["Sick", 1],
      ["Absent", -1],
      ["Holiday", 1],
    ],
  );
  const th = seedTakeAttendance("th");
  assert.equal(th.attendanceTables[0].title, "ตารางเข้าเรียน");
  assert.deepEqual(
    th.attendanceTables[0].statusLists.map((s) => s.title),
    ["มาเรียน", "มาสาย", "ลาป่วย", "ขาดเรียน", "วันหยุด"],
  );
});

test("seed: three earlier weekday classes, every student recorded with the table's statuses", () => {
  for (const lang of ["en", "th"] as const) {
    const s = seedTakeAttendance(lang);
    const { subject, studentOnSubjects } = readySubjectOf(s);
    const table = s.attendanceTables[0];
    const titles = table.statusLists.map((status) => status.title);
    assert.equal(s.attendanceRows.length, 3);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    let previous = 0;
    for (const row of s.attendanceRows) {
      assert.match(row.id, HEX_ID);
      assert.equal(row.attendanceTableId, table.id);
      assert.equal(row.subjectId, subject.id);
      assert.equal(row.type, "NORMAL");
      const start = new Date(row.startDate);
      assert.ok(start.getTime() < startOfToday.getTime(), "before today");
      assert.ok(start.getTime() > previous, "oldest first");
      previous = start.getTime();
      assert.ok(![0, 6].includes(start.getDay()), "a weekday");
      assert.ok(Date.parse(row.endDate) > start.getTime());
      const records = s.attendances.filter((a) => a.attendanceRowId === row.id);
      assert.equal(records.length, 10);
      assert.deepEqual(
        records.map((a) => a.studentOnSubjectId).sort(),
        studentOnSubjects.map((x) => x.id).sort(),
      );
      for (const a of records) {
        assert.match(a.id, HEX_ID);
        assert.ok(titles.includes(a.status), a.status);
        assert.equal(a.attendanceTableId, table.id);
        assert.equal(
          a.studentId,
          studentOnSubjects.find((x) => x.id === a.studentOnSubjectId)!.studentId,
        );
      }
    }
    // Mostly present, with a few late, sick or absent.
    const notPresent = s.attendances.filter((a) => a.status !== titles[0]);
    assert.equal(notPresent.length, 4);
  }
});

test("seed: nothing is done, and every step is open", () => {
  for (const lang of ["en", "th"] as const) {
    const s = seedTakeAttendance(lang);
    assert.equal(hasTakenAttendance(s), false);
    assert.equal(hasChangedStatus(s), false);
    const p = guideProgress(topic, s, {
      pathname: "/subject/[subjectId]",
      query: { subjectId: s.subjects[0].id },
    });
    assert.equal(p.doneCount, 0);
    assert.equal(p.finished, false);
    assert.equal(p.currentStep?.id, topic.steps[0].id);
  }
});

// ---------- reads ----------

test("GET tables and rows answer from the store", () => {
  const { subject, table } = ids();
  const tables = call("GET", `/v1/attendance-tables/subject/${subject.id}`);
  assert.equal(tables.status, 200);
  const list = tables.data as DemoAttendanceTable[];
  assert.equal(list.length, 1);
  assert.equal(list[0].statusLists.length, 5);

  const rows = call("GET", `/v1/attendance-rows/attendance-table/${table.id}`);
  assert.equal(rows.status, 200);
  const data = rows.data as (AttendanceRow & { attendances: Attendance[] })[];
  assert.equal(data.length, 3);
  assert.ok(data.every((row) => row.attendances.length === 10));

  const one = call("GET", `/v1/attendance-rows/${data[0].id}`);
  assert.equal(one.status, 200);
  assert.equal((one.data as { attendances: unknown[] }).attendances.length, 10);

  const record = data[0].attendances[0];
  const got = call("GET", `/v1/attendances/${record.id}`);
  assert.equal(got.status, 200);
  assert.equal((got.data as Attendance).id, record.id);

  const byId = call("GET", `/v1/attendance-tables/${table.id}`);
  assert.equal(byId.status, 200);
  const full = byId.data as AttendanceTable & { rows: unknown[]; students: unknown[] };
  assert.equal(full.rows.length, 3);
  assert.equal(full.students.length, 10);
});

test("reads of unknown ids answer 404 like the server", () => {
  const other = "0123456789abcdef01234567";
  assert.equal(call("GET", `/v1/attendance-tables/subject/${other}`).status, 404);
  assert.equal(call("GET", `/v1/attendance-tables/${other}`).status, 404);
  assert.equal(
    call("GET", `/v1/attendance-rows/attendance-table/${other}`).status,
    404,
  );
  assert.equal(call("GET", `/v1/attendance-rows/${other}`).status, 404);
  assert.equal(call("GET", `/v1/attendances/${other}`).status, 404);
});

// ---------- rows ----------

test("POST row: a column with a blank UNKNOW record for every student", () => {
  const { table, studentOnSubjects } = ids();
  const response = call("POST", "/v1/attendance-rows/", {
    startDate: today(8),
    endDate: today(9),
    note: "<p>Lab day</p>",
    attendanceTableId: table.id,
    type: "NORMAL",
  });
  assert.equal(response.status, 201);
  const row = response.data as AttendanceRow & { attendances: Attendance[] };
  assert.match(row.id, HEX_ID);
  assert.equal(row.note, "<p>Lab day</p>");
  assert.equal(row.subjectId, table.subjectId);
  assert.equal(row.attendances.length, 10);
  assert.ok(row.attendances.every((a) => a.status === "UNKNOW"));
  assert.deepEqual(
    row.attendances.map((a) => a.studentOnSubjectId).sort(),
    studentOnSubjects.map((s) => s.id).sort(),
  );
  assert.equal(store().attendanceRows.length, 4);
  const rows = call("GET", `/v1/attendance-rows/attendance-table/${table.id}`)
    .data as unknown[];
  assert.equal(rows.length, 4);
});

test("POST row: QR check-in is not in the demo, bad input answers like the server", () => {
  const { table } = ids();
  const before = JSON.stringify(store());
  const scan = call("POST", "/v1/attendance-rows/", {
    startDate: today(8),
    endDate: today(9),
    attendanceTableId: table.id,
    type: "SCAN",
    allowScanAt: today(8),
    expireAt: today(9),
    isAllowScanManyTime: false,
  });
  assert.equal(scan.status, 501);
  assert.equal((scan.data as { message: string }).message, DEMO_UNAVAILABLE_MESSAGE);
  const unknownTable = call("POST", "/v1/attendance-rows/", {
    startDate: today(8),
    endDate: today(9),
    attendanceTableId: "0123456789abcdef01234567",
    type: "NORMAL",
  });
  assert.equal(unknownTable.status, 404);
  assert.equal(
    (unknownTable.data as { message: string }).message,
    "Attendance table not found",
  );
  const noDate = call("POST", "/v1/attendance-rows/", {
    attendanceTableId: table.id,
    type: "NORMAL",
  });
  assert.equal(noDate.status, 400);
  assert.equal(JSON.stringify(store()), before, "nothing kept");
});

test("PATCH and DELETE row", () => {
  const { table } = ids();
  const row = store().attendanceRows[0];
  const updated = call("PATCH", "/v1/attendance-rows", {
    query: { attendanceRowId: row.id },
    body: { note: "moved", startDate: today(10), endDate: today(11) },
  });
  assert.equal(updated.status, 200);
  assert.equal((updated.data as AttendanceRow).note, "moved");
  assert.equal(store().attendanceRows[0].startDate, today(10));
  assert.equal(
    call("PATCH", "/v1/attendance-rows", {
      query: { attendanceRowId: "0123456789abcdef01234567" },
      body: { note: "x" },
    }).status,
    404,
  );

  assert.equal(call("DELETE", `/v1/attendance-rows/${row.id}`).status, 200);
  assert.equal(store().attendanceRows.length, 2);
  assert.ok(store().attendances.every((a) => a.attendanceRowId !== row.id));
  assert.equal(store().attendances.length, 20);
  assert.equal(call("DELETE", `/v1/attendance-rows/${row.id}`).status, 404);
  const rows = call("GET", `/v1/attendance-rows/attendance-table/${table.id}`)
    .data as unknown[];
  assert.equal(rows.length, 2);
});

// ---------- attendances ----------

test("PATCH many: saves the checker's statuses, UNKNOW unmarks, unknown statuses are left out", () => {
  const { table } = ids();
  const created = call("POST", "/v1/attendance-rows/", {
    startDate: today(8),
    endDate: today(9),
    attendanceTableId: table.id,
    type: "NORMAL",
  }).data as AttendanceRow & { attendances: Attendance[] };
  const [a, b, c] = created.attendances;
  const response = call("PATCH", "/v1/attendances/many", {
    data: [
      { query: { attendanceId: a.id }, body: { status: "Late", note: "bus" } },
      { query: { attendanceId: b.id }, body: { status: "UNKNOW", note: "" } },
      { query: { attendanceId: c.id }, body: { status: "Napping", note: "" } },
    ],
  });
  assert.equal(response.status, 200);
  const data = response.data as Attendance[];
  assert.deepEqual(
    data.map((x) => x.id),
    [a.id, b.id],
  );
  const after = store().attendances;
  assert.equal(after.find((x) => x.id === a.id)!.status, "Late");
  assert.equal(after.find((x) => x.id === a.id)!.note, "bus");
  assert.equal(after.find((x) => x.id === c.id)!.status, "UNKNOW");

  assert.equal(call("PATCH", "/v1/attendances/many", { data: [] }).status, 400);
  assert.equal(
    call("PATCH", "/v1/attendances/many", {
      data: [
        {
          query: { attendanceId: "0123456789abcdef01234567" },
          body: { status: "Late" },
        },
      ],
    }).status,
    404,
  );
});

test("PATCH one record: only the table's statuses", () => {
  const record = store().attendances[0];
  const response = call("PATCH", "/v1/attendances", {
    query: { attendanceId: record.id },
    body: { status: "Absent", note: "<p>called home</p>" },
  });
  assert.equal(response.status, 200);
  assert.equal((response.data as Attendance).status, "Absent");
  assert.equal(store().attendances[0].status, "Absent");

  const bad = call("PATCH", "/v1/attendances", {
    query: { attendanceId: record.id },
    body: { status: "UNKNOW" },
  });
  assert.equal(bad.status, 403);
  assert.equal((bad.data as { message: string }).message, "Status not found");
  assert.equal(
    call("PATCH", "/v1/attendances", {
      query: { attendanceId: "0123456789abcdef01234567" },
      body: { status: "Late" },
    }).status,
    404,
  );
});

test("POST record: creates a missing one, updates an existing pair", () => {
  const { studentOnSubjects } = ids();
  const row = store().attendanceRows[0];
  const student = studentOnSubjects[0];
  // Drop the student's record, as for a student who joined after the class.
  const s = store();
  s.attendances = s.attendances.filter(
    (a) => !(a.attendanceRowId === row.id && a.studentOnSubjectId === student.id),
  );
  saveDemoStore(s);

  const made = call("POST", "/v1/attendances", {
    attendanceRowId: row.id,
    studentOnSubjectId: student.id,
    status: "Sick",
  });
  assert.equal(made.status, 201);
  const record = made.data as Attendance;
  assert.match(record.id, HEX_ID);
  assert.equal(record.studentId, student.studentId);
  assert.equal(record.attendanceTableId, row.attendanceTableId);

  const again = call("POST", "/v1/attendances", {
    attendanceRowId: row.id,
    studentOnSubjectId: student.id,
    status: "Late",
  });
  assert.equal(again.status, 201);
  assert.equal((again.data as Attendance).id, record.id);
  assert.equal(
    store().attendances.filter(
      (a) => a.attendanceRowId === row.id && a.studentOnSubjectId === student.id,
    ).length,
    1,
  );

  assert.equal(
    call("POST", "/v1/attendances", {
      attendanceRowId: row.id,
      studentOnSubjectId: student.id,
      status: "Napping",
    }).status,
    403,
  );
  assert.equal(
    call("POST", "/v1/attendances", {
      attendanceRowId: row.id,
      studentOnSubjectId: "0123456789abcdef01234567",
      status: "Late",
    }).status,
    404,
  );
});

test("Excel export is not in the demo", () => {
  const response = call("GET", "/v1/attendances/export-excel");
  assert.equal(response.status, 501);
  assert.equal(
    (response.data as { message: string }).message,
    DEMO_UNAVAILABLE_MESSAGE,
  );
});

test("an archived or locked subject is read-only", () => {
  const { table } = ids();
  const record = store().attendances[0];
  for (const flag of ["isAchieved", "isLocked"] as const) {
    useDemo("en");
    const s = store();
    s.subjects[0][flag] = true;
    saveDemoStore(s);
    const tableId = s.attendanceTables[0].id;
    const recordId = s.attendances[0].id;
    const attempts = [
      call("POST", "/v1/attendance-rows/", {
        startDate: today(8),
        endDate: today(9),
        attendanceTableId: tableId,
        type: "NORMAL",
      }),
      call("PATCH", "/v1/attendances", {
        query: { attendanceId: recordId },
        body: { status: "Late" },
      }),
      call("PATCH", "/v1/attendances/many", {
        data: [{ query: { attendanceId: recordId }, body: { status: "Late" } }],
      }),
      call("DELETE", `/v1/attendance-tables/${tableId}`),
    ];
    for (const response of attempts) assert.equal(response.status, 403, flag);
    assert.equal(store().attendanceRows.length, 3);
  }
  assert.ok(table && record);
});

// ---------- tables and statuses ----------

test("attendance tables: create with the server's default statuses, rename, delete with everything in it", () => {
  const { subject, table } = ids();
  const made = call("POST", "/v1/attendance-tables/", {
    title: "Club",
    description: "After school",
    subjectId: subject.id,
  });
  assert.equal(made.status, 201);
  const club = made.data as DemoAttendanceTable;
  assert.deepEqual(
    club.statusLists.map((s) => s.title),
    ["Present", "Late", "Sick", "Absent", "Holiday"],
  );
  assert.ok(club.statusLists.every((s) => s.attendanceTableId === club.id));
  assert.equal(
    call("POST", "/v1/attendance-tables/", {
      title: "X",
      subjectId: "0123456789abcdef01234567",
    }).status,
    404,
  );

  const renamed = call("PATCH", "/v1/attendance-tables", {
    query: { attendanceTableId: club.id },
    body: { title: "Clubs" },
  });
  assert.equal(renamed.status, 200);
  assert.equal((renamed.data as AttendanceTable).title, "Clubs");
  assert.equal("statusLists" in (renamed.data as object), false);

  assert.equal(call("DELETE", `/v1/attendance-tables/${table.id}`).status, 200);
  const s = store();
  assert.deepEqual(
    s.attendanceTables.map((t) => t.id),
    [club.id],
  );
  assert.equal(s.attendanceRows.length, 0);
  assert.equal(s.attendances.length, 0);
  assert.equal(call("DELETE", `/v1/attendance-tables/${table.id}`).status, 404);
});

test("status lists: create, duplicate title, rename renames records, delete", () => {
  const { table } = ids();
  const made = call("POST", "/v1/attendance-status-lists", {
    title: "Field trip",
    value: 1,
    color: "#123456",
    attendanceTableId: table.id,
  });
  assert.equal(made.status, 201);
  const status = made.data as AttendanceStatusList;
  assert.equal(store().attendanceTables[0].statusLists.length, 6);
  assert.equal(
    call("POST", "/v1/attendance-status-lists", {
      title: "Late",
      value: 1,
      color: "#123456",
      attendanceTableId: table.id,
    }).status,
    400,
  );

  const late = table.statusLists.find((s) => s.title === "Late")!;
  const lateRecords = store().attendances.filter((a) => a.status === "Late").length;
  assert.ok(lateRecords > 0);
  const renamed = call("PATCH", "/v1/attendance-status-lists", {
    query: { id: late.id },
    body: { title: "Tardy" },
  });
  assert.equal(renamed.status, 200);
  assert.equal(store().attendances.filter((a) => a.status === "Tardy").length, lateRecords);
  assert.equal(
    call("PATCH", "/v1/attendance-status-lists", {
      query: { id: late.id },
      body: { title: "Present" },
    }).status,
    400,
  );
  // Renaming is not changing a student's status.
  assert.equal(hasChangedStatus(store()), false);

  assert.equal(call("DELETE", `/v1/attendance-status-lists/${status.id}`).status, 200);
  assert.equal(store().attendanceTables[0].statusLists.length, 5);
  assert.equal(call("DELETE", `/v1/attendance-status-lists/${status.id}`).status, 404);
});

// ---------- steps ----------

test("steps: the whole topic in order, to the finish", async () => {
  assert.equal(progress().currentStep?.id, "open-attendance");

  let p = progress(subjectRoute("Attendance"));
  assert.deepEqual(p.doneIds, ["open-attendance"]);
  assert.equal(p.currentStep?.id, "open-checker");

  markCheckerSeen();
  p = progress(subjectRoute("Attendance"));
  assert.equal(p.currentStep?.id, "take-attendance");

  const row = await takeAttendance((n) => (n === 3 ? "Late" : "Present"));
  p = progress(subjectRoute("Attendance"));
  assert.deepEqual(p.doneIds, [
    "open-attendance",
    "open-checker",
    "take-attendance",
    "see-column",
  ]);
  assert.equal(p.currentStep?.id, "change-status");

  // The record popup on one student's cell.
  const record = store().attendances.find(
    (a) => a.attendanceRowId === row.id && a.status === "Present",
  )!;
  assert.equal(
    call("PATCH", "/v1/attendances", {
      query: { attendanceId: record.id },
      body: { status: "Absent", note: "" },
    }).status,
    200,
  );
  p = progress(subjectRoute("Attendance"));
  assert.equal(p.finished, true);
  assert.equal(p.doneCount, 5);
  // Walking to another tab keeps the finish: the change proves the column was seen.
  assert.equal(progress(subjectRoute()).finished, true);
});

test("steps: Thai statuses count too", async () => {
  useDemo("th");
  markCheckerSeen();
  await takeAttendance((n) => (n === 5 ? "ขาดเรียน" : "มาเรียน"));
  assert.equal(hasTakenAttendance(store()), true);
  assert.equal(hasChangedStatus(store()), false);
});

test("steps: everyone present, or nobody marked, does not count as taking attendance", async () => {
  await takeAttendance(() => "Present");
  assert.equal(hasTakenAttendance(store()), false);
  await takeAttendance(() => "UNKNOW");
  assert.equal(hasTakenAttendance(store()), false);
  // Saving the checker is one save: not a change afterwards.
  assert.equal(hasChangedStatus(store()), false);
});

test("steps: changing a status with the checker again counts; saving it unchanged does not", async () => {
  const row = await takeAttendance((n) => (n === 1 ? "Absent" : "Present"));
  const records = store().attendances.filter((a) => a.attendanceRowId === row.id);
  const resave = (statusOf: (a: Attendance) => string) =>
    call("PATCH", "/v1/attendances/many", {
      data: records.map((a) => ({
        query: { attendanceId: a.id },
        body: { status: statusOf(a), note: "" },
      })),
    });
  assert.equal(resave((a) => a.status).status, 200);
  assert.equal(hasChangedStatus(store()), false);
  await tick();
  assert.equal(
    resave((a) => (a.id === records[4].id ? "Late" : a.status)).status,
    200,
  );
  assert.equal(hasChangedStatus(store()), true);
});

test("steps: out of order — a changed status on an earlier class before anything else", async () => {
  const record = store().attendances[0];
  await tick();
  call("PATCH", "/v1/attendances", {
    query: { attendanceId: record.id },
    body: { status: "Sick" },
  });
  const p = progress();
  // The change proves the visitor opened Attendance and saw the table.
  assert.deepEqual(p.doneIds, ["open-attendance", "change-status"]);
  assert.equal(p.currentStep?.id, "open-checker");
  assert.equal(p.finished, false);

  markCheckerSeen();
  await takeAttendance((n) => (n === 2 ? "Late" : "Present"));
  assert.equal(progress().finished, true);
});

test("steps: deleting the class un-ticks what it proved; a reload keeps progress", async () => {
  markCheckerSeen();
  const row = await takeAttendance((n) => (n === 3 ? "Late" : "Present"));
  const record = store().attendances.find(
    (a) => a.attendanceRowId === row.id && a.status === "Present",
  )!;
  call("PATCH", "/v1/attendances", {
    query: { attendanceId: record.id },
    body: { status: "Absent" },
  });
  assert.equal(progress(subjectRoute("Attendance")).finished, true);

  // A reload reads the same store again.
  const reloaded: DemoStore = JSON.parse(JSON.stringify(store()));
  assert.equal(guideProgress(topic, reloaded, subjectRoute("Attendance")).finished, true);

  assert.equal(call("DELETE", `/v1/attendance-rows/${row.id}`).status, 200);
  const p = progress(subjectRoute());
  assert.deepEqual(p.doneIds, ["open-checker"]);
  assert.equal(p.currentStep?.id, "open-attendance");
  // Back on Attendance the column step waits for a new class.
  const onMenu = progress(subjectRoute("Attendance"));
  assert.equal(onMenu.currentStep?.id, "take-attendance");
});

test("steps: deleting the subject leaves nothing done and nothing crashes", async () => {
  markCheckerSeen();
  await takeAttendance((n) => (n === 3 ? "Late" : "Present"));
  const subjectId = store().subjects[0].id;
  assert.equal(call("DELETE", `/v1/subjects/${subjectId}`).status, 200);
  const s = store();
  assert.equal(hasTakenAttendance(s), false);
  assert.equal(hasChangedStatus(s), false);
  const p = guideProgress(topic, s, {
    pathname: "/school/[schoolId]",
    query: { schoolId: s.school.id },
  });
  assert.equal(p.currentStep?.id, "open-attendance");
  assert.equal(topic.startUrl(s), `/school/${s.school.id}`);
});

test("steps: a ring target on the subject page for every step", () => {
  for (const menu of [undefined, "Attendance"]) {
    for (const step of topic.steps) {
      const targets = stepTargets(step, subjectRoute(menu));
      assert.ok(targets.length > 0, `${step.id} on ${menu ?? "Students"}`);
    }
  }
});

test("steps: the checker steps ring the footer item while its menu is open, else the group", () => {
  const byId = Object.fromEntries(topic.steps.map((step) => [step.id, step]));
  // The first name on screen and not covered is ringed (GuideRing).
  assert.deepEqual(stepTargets(byId["open-checker"], subjectRoute("Attendance")), [
    "footer-attendance",
    "footer-group-attendance",
  ]);
  // Changing a status ends in the record popup, which covers the table.
  assert.deepEqual(stepTargets(byId["change-status"], subjectRoute("Attendance")), [
    "attendance-record-save",
    "attendance-latest-cell",
  ]);
  // Saving is inside the checker; closed or cancelled, the footer opens it again.
  assert.deepEqual(stepTargets(byId["take-attendance"], subjectRoute("Attendance")), [
    "attendance-checker-save",
    "footer-attendance",
    "footer-group-attendance",
  ]);
});
