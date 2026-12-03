// Fake-server routes owned by topic "take-attendance": attendance tables
// (with their status lists), attendance rows (one per class checked in) and
// attendances (one per student per row). Registered after readOnly.ts
// (demo/server/router.ts), so the two reads registered there are replaced.
// Routes are global: they answer in every topic's demo.
//
// Mirrors server src/attendance-table, src/attendance-row, src/attendance
// and src/attendance-status-list (checked 2026-12-02): the same checks in the
// same order, the same messages, the same side effects (a new row gets a
// blank "UNKNOW" record for every student of the subject; deleting a table
// or row takes its records with it; renaming a status renames the records
// that use it).
//
// One deliberate difference: a record's updateAt only moves when the teacher
// changes its status or note (Prisma moves it on every update, and when a
// status is renamed). Nothing in the app shows it, and it lets the guide
// tell the checker's first save from a change made afterwards
// (demo/topics/take-attendance.ts).
//
// Unavailable (501): QR check-in (creating a SCAN row needs students'
// phones), the Excel export.

import type {
  Attendance,
  AttendanceRow,
  AttendanceStatusList,
  AttendanceTable,
  StudentOnSubject,
  Subject,
} from "../../../../interfaces";
// Type-only: the services load axios and the API client at run time.
import type {
  RequestCreateAttendanceTableService,
  RequestUpdateAttendanceTableService,
  ResponseGetAttendanceTablesService,
} from "../../../../services/attendance-table";
import type {
  RequestCreateAttendanceRowService,
  RequestUpdateAttendanceRowService,
  ResponseCreateAttendanceRowService,
  ResponseGetAttendanceRowByIdService,
} from "../../../../services/attendance-row";
import type {
  RequestCreateAttendanceService,
  RequestUpdateAttendanceService,
  RequestUpdateManyAttendanceService,
} from "../../../../services/attendance";
import type {
  RequestCreateAttendanceStatusListService,
  RequestUpdateAttendanceStatusListService,
} from "../../../../services/attendance-status";
import type { DemoAttendanceTable, DemoStore } from "../../../store";
import type { DemoResponse, RouteFn } from "../../router";
import {
  badRequest,
  bodyOf,
  created,
  forbidden,
  newDemoId,
  notFound,
  ok,
  pick,
  timestamp,
  unavailable,
} from "../../responses";

const SUBJECT_NOT_FOUND = "Subject not found";
const SUBJECT_INVALID = "Subject is invaild";
const SUBJECT_LOCKED = "Subject is locked. Cannot make any changes!";
const SUBJECT_ARCHIVED = "Subject is archived. It is read-only.";
const TABLE_NOT_FOUND = "Attendance table not found";
const ROW_NOT_FOUND = "Attendance row not found";
const ATTENDANCE_NOT_FOUND = "Attendance not found";
const STATUS_NOT_FOUND = "Status not found";
const UNMARKED = "UNKNOW";

// server src/common/limits.ts COUNT_LIMIT
const TABLES_PER_SUBJECT = 50;
const ROWS_PER_TABLE = 2_000;
const STATUSES_PER_TABLE = 30;

const limitReached = (what: string, limit: number) =>
  badRequest(
    `Limit reached: ${what} (maximum ${limit.toLocaleString("en-US")})`,
  );

// What POST /v1/attendance-tables gives every new table, whatever the
// school's country (attendance-table.service.ts createAttendanceTable).
const NEW_TABLE_STATUSES = [
  { title: "Present", value: 1, color: "#22c55e" },
  { title: "Late", value: 1, color: "#eab308" },
  { title: "Sick", value: 1, color: "#f97316" },
  { title: "Absent", value: -1, color: "#ef4444" },
  { title: "Holiday", value: 1, color: "#0ea5e9" },
];

type RowWithAttendances = AttendanceRow & { attendances: Attendance[] };

const now = () => timestamp() as unknown as string;

function findSubject(store: DemoStore, subjectId: string | undefined) {
  return store.subjects.find((subject) => subject.id === subjectId);
}

function findTable(store: DemoStore, tableId: string | undefined) {
  return store.attendanceTables.find((table) => table.id === tableId);
}

function findRow(store: DemoStore, rowId: string | undefined) {
  return store.attendanceRows.find((row) => row.id === rowId);
}

function findAttendance(store: DemoStore, attendanceId: string | undefined) {
  return store.attendances.find((attendance) => attendance.id === attendanceId);
}

/** The table without its status list, as the API answers writes on a table. */
function plainTable(table: DemoAttendanceTable): AttendanceTable {
  const { statusLists: _statusLists, ...rest } = table;
  return rest;
}

function withAttendances(store: DemoStore, row: AttendanceRow): RowWithAttendances {
  return {
    ...row,
    attendances: store.attendances.filter((a) => a.attendanceRowId === row.id),
  };
}

/**
 * The checks every write makes on the subject it touches, in the server's
 * order: missing (`missing` message), locked, archived. null when allowed.
 */
function subjectWriteError(
  subject: Subject | undefined,
  missing: string,
): DemoResponse | null {
  if (!subject) return notFound(missing);
  if (subject.isLocked === true) return forbidden(SUBJECT_LOCKED);
  if (subject.isAchieved === true) return forbidden(SUBJECT_ARCHIVED);
  return null;
}

/** Status titles a record of `tableId` may take. */
function statusTitles(store: DemoStore, tableId: string): string[] {
  return (findTable(store, tableId)?.statusLists ?? []).map((s) => s.title);
}

/**
 * Applies a status/note change. updateAt moves only when something changed
 * (see the note at the top). Changes `attendance`.
 */
function applyAttendanceChange(
  attendance: Attendance,
  change: { status?: string; note?: string },
  at: string,
): void {
  const next = pick(change, ["status", "note"]);
  const changed = Object.entries(next).some(
    ([key, value]) => attendance[key as "status" | "note"] !== value,
  );
  if (!changed) return;
  Object.assign(attendance, next);
  attendance.updateAt = at as unknown as Date;
}

export function registerTakeAttendanceRoutes(route: RouteFn): void {
  // ---------- attendance tables (services/attendance-table.ts) ----------

  // GetAttendanceTablesService: every table of the subject with its statuses.
  route("GET", "/v1/attendance-tables/subject/:subjectId", (_req, params, store) => {
    if (!findSubject(store, params.subjectId)) return notFound(SUBJECT_NOT_FOUND);
    const data: ResponseGetAttendanceTablesService = store.attendanceTables.filter(
      (table) => table.subjectId === params.subjectId,
    );
    return ok(data);
  });

  // GetAttendanceTableByIdService: the server adds the rows and the roster.
  route("GET", "/v1/attendance-tables/:attendanceTableId", (_req, params, store) => {
    const table = findTable(store, params.attendanceTableId);
    if (!table) return notFound("attendanceTableId not found");
    const data: AttendanceTable & {
      rows: RowWithAttendances[];
      students: StudentOnSubject[];
    } = {
      ...plainTable(table),
      rows: store.attendanceRows
        .filter((row) => row.attendanceTableId === table.id)
        .map((row) => withAttendances(store, row)),
      students: store.studentOnSubjects.filter(
        (s) => s.subjectId === table.subjectId,
      ),
    };
    return ok(data);
  });

  // CreateAttendanceTableService
  route("POST", "/v1/attendance-tables", (req, _params, store) => {
    const body = bodyOf<RequestCreateAttendanceTableService>(req.body);
    if (typeof body.title !== "string" || body.title.trim() === "") {
      return badRequest("title should not be empty");
    }
    const subject = findSubject(store, body.subjectId);
    const error = subjectWriteError(subject, SUBJECT_NOT_FOUND);
    if (error || !subject) return error ?? notFound(SUBJECT_NOT_FOUND);
    const count = store.attendanceTables.filter(
      (table) => table.subjectId === subject.id,
    ).length;
    if (count >= TABLES_PER_SUBJECT) {
      return limitReached("this subject is full of attendance tables", TABLES_PER_SUBJECT);
    }
    const at = now() as unknown as Date;
    const tableId = newDemoId();
    const owner = { subjectId: subject.id, schoolId: subject.schoolId };
    const statusLists: AttendanceStatusList[] = NEW_TABLE_STATUSES.map((status) => ({
      id: newDemoId(),
      createAt: at,
      updateAt: at,
      ...status,
      isHidden: false,
      attendanceTableId: tableId,
      ...owner,
    }));
    const table: DemoAttendanceTable = {
      id: tableId,
      createAt: at,
      updateAt: at,
      title: body.title,
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...owner,
      statusLists,
    };
    store.attendanceTables.push(table);
    return created(table);
  });

  // UpdateAttendanceTableService: { query: { attendanceTableId }, body }
  route("PATCH", "/v1/attendance-tables", (req, _params, store) => {
    const input = bodyOf<RequestUpdateAttendanceTableService>(req.body);
    const table = findTable(store, input.query?.attendanceTableId);
    if (!table) return notFound(TABLE_NOT_FOUND);
    const error = subjectWriteError(findSubject(store, table.subjectId), SUBJECT_INVALID);
    if (error) return error;
    Object.assign(table, pick(input.body, ["title", "description"]));
    table.updateAt = now() as unknown as Date;
    const data: AttendanceTable = plainTable(table);
    return ok(data);
  });

  // DeleteAttendanceTableService: its records, statuses and rows go too.
  route("DELETE", "/v1/attendance-tables/:attendanceTableId", (_req, params, store) => {
    const table = findTable(store, params.attendanceTableId);
    if (!table) return notFound(TABLE_NOT_FOUND);
    const error = subjectWriteError(findSubject(store, table.subjectId), SUBJECT_INVALID);
    if (error) return error;
    store.attendances = store.attendances.filter(
      (a) => a.attendanceTableId !== table.id,
    );
    store.attendanceRows = store.attendanceRows.filter(
      (row) => row.attendanceTableId !== table.id,
    );
    store.attendanceTables = store.attendanceTables.filter((t) => t.id !== table.id);
    const data: AttendanceTable = plainTable(table);
    return ok(data);
  });

  // ---------- attendance rows (services/attendance-row.ts) ----------

  // GetAttendanceRowByTabelIdService: the table's columns with their records.
  route(
    "GET",
    "/v1/attendance-rows/attendance-table/:attendanceTableId",
    (_req, params, store) => {
      if (!findTable(store, params.attendanceTableId)) {
        return notFound(TABLE_NOT_FOUND);
      }
      const data: RowWithAttendances[] = store.attendanceRows
        .filter((row) => row.attendanceTableId === params.attendanceTableId)
        .map((row) => withAttendances(store, row));
      return ok(data);
    },
  );

  // GetAttendanceRowByIdService
  route("GET", "/v1/attendance-rows/:attendanceRowId", (_req, params, store) => {
    const row = findRow(store, params.attendanceRowId);
    if (!row) return notFound("attendancerowId is not found");
    const data: ResponseGetAttendanceRowByIdService = withAttendances(store, row);
    return ok(data);
  });

  // CreateAttendanceRowService: a column, with a blank record per student.
  route("POST", "/v1/attendance-rows", (req, _params, store) => {
    const body = bodyOf<RequestCreateAttendanceRowService>(req.body);
    // QR check-in: students scan the code on their own phones.
    if (body.type === "SCAN") return unavailable();
    if (body.type !== undefined && body.type !== "NORMAL") {
      return badRequest("type must be one of the following values: NORMAL, SCAN");
    }
    const start = Date.parse(String(body.startDate));
    const end = Date.parse(String(body.endDate));
    if (Number.isNaN(start) || Number.isNaN(end)) {
      return badRequest("startDate must be a valid ISO 8601 date string");
    }
    const table = findTable(store, body.attendanceTableId);
    if (!table) return notFound(TABLE_NOT_FOUND);
    const subject = findSubject(store, table.subjectId);
    const error = subjectWriteError(subject, SUBJECT_INVALID);
    if (error || !subject) return error ?? notFound(SUBJECT_INVALID);
    const count = store.attendanceRows.filter(
      (row) => row.attendanceTableId === table.id,
    ).length;
    if (count >= ROWS_PER_TABLE) {
      return limitReached("this attendance table is full of rows", ROWS_PER_TABLE);
    }

    const at = now();
    const startDate = new Date(start).toISOString();
    const endDate = new Date(end).toISOString();
    const row: AttendanceRow = {
      id: newDemoId(),
      createAt: at,
      updateAt: at,
      startDate,
      endDate,
      ...(typeof body.note === "string" ? { note: body.note } : {}),
      attendanceTableId: table.id,
      subjectId: subject.id,
      schoolId: subject.schoolId,
      type: "NORMAL",
    };
    store.attendanceRows.push(row);
    // Every student of the subject, active or not, like the server.
    const attendances: Attendance[] = store.studentOnSubjects
      .filter((s) => s.subjectId === subject.id)
      .map((s) => ({
        id: newDemoId(),
        createAt: at as unknown as Date,
        updateAt: at as unknown as Date,
        startDate: startDate as unknown as Date,
        endDate: endDate as unknown as Date,
        status: UNMARKED,
        attendanceTableId: table.id,
        studentId: s.studentId,
        attendanceRowId: row.id,
        studentOnSubjectId: s.id,
        schoolId: row.schoolId,
        subjectId: row.subjectId,
      }));
    store.attendances.push(...attendances);
    const data: ResponseCreateAttendanceRowService = { ...row, attendances };
    return created(data);
  });

  // UpdateAttendanceRowService: { query: { attendanceRowId }, body }
  route("PATCH", "/v1/attendance-rows", (req, _params, store) => {
    const input = bodyOf<RequestUpdateAttendanceRowService>(req.body);
    const row = findRow(store, input.query?.attendanceRowId);
    if (!row) return notFound(ROW_NOT_FOUND);
    const error = subjectWriteError(findSubject(store, row.subjectId), SUBJECT_INVALID);
    if (error) return error;
    const changes = pick(input.body, [
      "startDate",
      "endDate",
      "note",
      "expireAt",
      "allowScanAt",
      "isAllowScanManyTime",
    ]);
    for (const key of ["startDate", "endDate", "expireAt", "allowScanAt"] as const) {
      const value = changes[key];
      if (value === undefined) continue;
      const parsed = Date.parse(String(value));
      if (Number.isNaN(parsed)) {
        return badRequest(`${key} must be a valid ISO 8601 date string`);
      }
      changes[key] = new Date(parsed).toISOString();
    }
    Object.assign(row, changes);
    row.updateAt = now();
    const data: AttendanceRow = row;
    return ok(data);
  });

  // DeleteAttendanceRowService: the column and its records.
  route("DELETE", "/v1/attendance-rows/:attendanceRowId", (_req, params, store) => {
    const row = findRow(store, params.attendanceRowId);
    if (!row) return notFound(ROW_NOT_FOUND);
    const error = subjectWriteError(findSubject(store, row.subjectId), SUBJECT_INVALID);
    if (error) return error;
    store.attendances = store.attendances.filter((a) => a.attendanceRowId !== row.id);
    store.attendanceRows = store.attendanceRows.filter((r) => r.id !== row.id);
    const data: AttendanceRow = row;
    return ok(data);
  });

  // ---------- attendances (services/attendance.ts) ----------

  // ExportAttendanceService: a file download, not in the demo. Registered so
  // ":attendanceId" below does not take "export-excel" for an id.
  route("GET", "/v1/attendances/export-excel", () => unavailable());

  // GetAttendanceByIdService
  route("GET", "/v1/attendances/:attendanceId", (_req, params, store) => {
    const attendance = findAttendance(store, params.attendanceId);
    if (!attendance) return notFound(ATTENDANCE_NOT_FOUND);
    const data: Attendance = attendance;
    return ok(data);
  });

  // CreateAttendanceService: one student's record in a column. A record that
  // already exists for the pair is updated instead (as the server does).
  route("POST", "/v1/attendances", (req, _params, store) => {
    const body = bodyOf<RequestCreateAttendanceService>(req.body);
    if (typeof body.status !== "string" || body.status === "") {
      return badRequest("status should not be empty");
    }
    const row = findRow(store, body.attendanceRowId);
    const studentOnSubject = store.studentOnSubjects.find(
      (s) => s.id === body.studentOnSubjectId,
    );
    if (!studentOnSubject) return notFound("Student not found");
    if (!row) return notFound(ROW_NOT_FOUND);
    const error = subjectWriteError(findSubject(store, row.subjectId), SUBJECT_INVALID);
    if (error) return error;
    if (!statusTitles(store, row.attendanceTableId).includes(body.status)) {
      return forbidden(STATUS_NOT_FOUND);
    }
    const at = now();
    const existing = store.attendances.find(
      (a) =>
        a.attendanceRowId === row.id && a.studentOnSubjectId === studentOnSubject.id,
    );
    if (existing) {
      applyAttendanceChange(existing, { status: body.status, note: body.note }, at);
      const data: Attendance = existing;
      return created(data);
    }
    const attendance: Attendance = {
      id: newDemoId(),
      createAt: at as unknown as Date,
      updateAt: at as unknown as Date,
      startDate: row.startDate as unknown as Date,
      endDate: row.endDate as unknown as Date,
      status: body.status,
      ...(typeof body.note === "string" ? { note: body.note } : {}),
      attendanceTableId: row.attendanceTableId,
      studentId: studentOnSubject.studentId,
      attendanceRowId: row.id,
      studentOnSubjectId: studentOnSubject.id,
      schoolId: studentOnSubject.schoolId,
      subjectId: studentOnSubject.subjectId,
    };
    store.attendances.push(attendance);
    return created(attendance);
  });

  // UpdateAttendanceService: { query: { attendanceId }, body: { status, note } }
  route("PATCH", "/v1/attendances", (req, _params, store) => {
    const input = bodyOf<RequestUpdateAttendanceService>(req.body);
    const attendance = findAttendance(store, input.query?.attendanceId);
    if (!attendance) return notFound(ATTENDANCE_NOT_FOUND);
    const error = subjectWriteError(
      findSubject(store, attendance.subjectId),
      SUBJECT_INVALID,
    );
    if (error) return error;
    const change = input.body ?? {};
    // The status must be one of the table's, even when only the note changes.
    if (!statusTitles(store, attendance.attendanceTableId).includes(String(change.status))) {
      return forbidden(STATUS_NOT_FOUND);
    }
    applyAttendanceChange(attendance, change, now());
    const data: Attendance = attendance;
    return ok(data);
  });

  // UpdateManyAttendanceService: { data: [{ query, body }] }, what the
  // checker saves. "UNKNOW" unmarks a student. A record that fails is left
  // out of the answer; the others are still saved (Promise.allSettled).
  route("PATCH", "/v1/attendances/many", (req, _params, store) => {
    const list = bodyOf<{ data: RequestUpdateManyAttendanceService }>(req.body).data;
    if (!Array.isArray(list) || list.length === 0) {
      return badRequest("data must contain at least 1 elements");
    }
    const first = findAttendance(store, list[0]?.query?.attendanceId);
    if (!first) return notFound(ATTENDANCE_NOT_FOUND);
    const error = subjectWriteError(findSubject(store, first.subjectId), SUBJECT_INVALID);
    if (error) return error;
    const titles = statusTitles(store, first.attendanceTableId);
    // One request, one time: everything this save changes shares it.
    const at = now();
    const data: Attendance[] = [];
    for (const item of list) {
      const attendance = findAttendance(store, item?.query?.attendanceId);
      if (!attendance) continue;
      const status = item.body?.status;
      if (status !== UNMARKED && !titles.includes(String(status))) continue;
      applyAttendanceChange(attendance, item.body ?? {}, at);
      data.push(attendance);
    }
    return ok(data);
  });

  // ---------- status lists (services/attendance-status-list.ts) ----------

  // CreateAttendanceStatusListService
  route("POST", "/v1/attendance-status-lists", (req, _params, store) => {
    const body = bodyOf<RequestCreateAttendanceStatusListService>(req.body);
    if (typeof body.title !== "string" || body.title.trim() === "") {
      return badRequest("title should not be empty");
    }
    if (typeof body.value !== "number" || Number.isNaN(body.value)) {
      return badRequest("value must be a number conforming to the specified constraints");
    }
    if (typeof body.color !== "string" || !/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(body.color)) {
      return badRequest("color must be a hexadecimal color");
    }
    const table = findTable(store, body.attendanceTableId);
    if (!table) return notFound("Attendance Table not found");
    const error = subjectWriteError(findSubject(store, table.subjectId), SUBJECT_INVALID);
    if (error) return error;
    if (table.statusLists.length >= STATUSES_PER_TABLE) {
      return limitReached("this attendance table is full of statuses", STATUSES_PER_TABLE);
    }
    if (table.statusLists.some((s) => s.title === body.title)) {
      return badRequest("Duplicate title");
    }
    const at = now() as unknown as Date;
    const status: AttendanceStatusList = {
      id: newDemoId(),
      createAt: at,
      updateAt: at,
      title: body.title,
      value: body.value,
      color: body.color,
      isHidden: false,
      attendanceTableId: table.id,
      schoolId: table.schoolId,
      subjectId: table.subjectId,
    };
    table.statusLists.push(status);
    return created(status);
  });

  // UpdateAttendanceStatusListService: a new title renames the records too.
  route("PATCH", "/v1/attendance-status-lists", (req, _params, store) => {
    const input = bodyOf<RequestUpdateAttendanceStatusListService>(req.body);
    const table = store.attendanceTables.find((t) =>
      t.statusLists.some((s) => s.id === input.query?.id),
    );
    const status = table?.statusLists.find((s) => s.id === input.query?.id);
    if (!table || !status) return notFound(STATUS_NOT_FOUND);
    const error = subjectWriteError(findSubject(store, status.subjectId), SUBJECT_INVALID);
    if (error) return error;
    const changes = pick(input.body, ["title", "color", "value"]);
    if (
      changes.title &&
      table.statusLists.some((s) => s.id !== status.id && s.title === changes.title)
    ) {
      return badRequest("Duplicate title");
    }
    const oldTitle = status.title;
    const at = now();
    Object.assign(status, changes);
    status.updateAt = at as unknown as Date;
    if (changes.title) {
      // updateAt stays: the student's status is the same, only its name changed.
      for (const attendance of store.attendances) {
        if (attendance.attendanceTableId === table.id && attendance.status === oldTitle) {
          attendance.status = status.title;
        }
      }
    }
    const data: AttendanceStatusList = status;
    return ok(data);
  });

  // DeleteAttendanceStatusListService: records keep the old title.
  route("DELETE", "/v1/attendance-status-lists/:id", (_req, params, store) => {
    const table = store.attendanceTables.find((t) =>
      t.statusLists.some((s) => s.id === params.id),
    );
    const status = table?.statusLists.find((s) => s.id === params.id);
    if (!table || !status) return notFound(STATUS_NOT_FOUND);
    const error = subjectWriteError(findSubject(store, status.subjectId), SUBJECT_INVALID);
    if (error) return error;
    table.statusLists = table.statusLists.filter((s) => s.id !== status.id);
    const data: AttendanceStatusList = status;
    return ok(data);
  });
}
