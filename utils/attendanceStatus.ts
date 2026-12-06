type StatusTitle = { id: string; title: string };

/**
 * What happened to a table's status names between two versions of its list:
 * old title → new title for a rename, old title → null for a removed status.
 *
 * Attendance marks are stored by status title, so marks a teacher has already
 * made on screen must follow a rename and be cleared for a deleted status.
 */
export function statusTitleChanges(
  previous: StatusTitle[],
  next: StatusTitle[],
): Map<string, string | null> {
  const changes = new Map<string, string | null>();
  const nextById = new Map(next.map((status) => [status.id, status.title]));
  const nextTitles = new Set(next.map((status) => status.title));
  for (const status of previous) {
    const title = nextById.get(status.id);
    if (title === undefined) {
      // Deleted, unless another status now carries the same name.
      if (!nextTitles.has(status.title)) changes.set(status.title, null);
    } else if (title !== status.title) {
      changes.set(status.title, title);
    }
  }
  return changes;
}

/** A mark after those changes. "UNKNOW" is the app's "not marked" value. */
export function applyStatusTitleChanges(
  mark: string | undefined,
  changes: Map<string, string | null>,
): string | undefined {
  if (mark === undefined || !changes.has(mark)) return mark;
  return changes.get(mark) ?? "UNKNOW";
}
