// Agency operations: onboarding template and task input validation.

export const ONBOARDING_TEMPLATE = [
  "Signed brief received",
  "Brand knowledge filled in",
  "Logo and brand assets collected",
  "Meta ad account access granted",
  "Instagram and Facebook page access granted",
  "WhatsApp number confirmed",
  "Kickoff call scheduled",
  "First project tasks created",
];

export const TASK_STATUSES = ["todo", "doing", "review", "done"] as const;

export type TaskInput = { client_id: number; title: string; status: string; assignee: string | null; due_date: string | null; start_date: string | null; project_id: number | null; owner_user_id: number | null; };

function isRealDate(d: unknown): d is string {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}

/** Validates a task body. `partial` allows omitted fields (PUT); POST requires client_id and title. */
export function parseTaskInput(body: any, partial: boolean): { error: string } | { value: Partial<TaskInput> } {
  const b = body ?? {};
  const out: Partial<TaskInput> = {};
  if (!partial || b.client_id !== undefined) {
    if (!Number.isInteger(b.client_id)) return { error: "client_id is required" };
    out.client_id = b.client_id;
  }
  if (!partial || b.title !== undefined) {
    if (typeof b.title !== "string" || !b.title.trim() || b.title.length > 200) return { error: "Title is required (max 200 characters)" };
    out.title = b.title.trim();
  }
  if (b.status !== undefined) {
    if (!(TASK_STATUSES as readonly string[]).includes(b.status)) return { error: "Unknown status" };
    out.status = b.status;
  }
  if (b.assignee !== undefined) {
    if (b.assignee !== null && (typeof b.assignee !== "string" || b.assignee.length > 60)) return { error: "Assignee must be under 60 characters" };
    out.assignee = b.assignee ? b.assignee.trim() || null : null;
  }
  if (b.due_date !== undefined) {
    if (b.due_date !== null && !isRealDate(b.due_date)) return { error: "Due date must be YYYY-MM-DD" };
    out.due_date = b.due_date;
  }
  if (b.start_date !== undefined) {
    if (b.start_date !== null && !isRealDate(b.start_date)) return { error: "Start date must be YYYY-MM-DD" };
    out.start_date = b.start_date;
  }
  if (out.start_date && out.due_date && out.start_date > out.due_date) return { error: "A task cannot start after it is due" };
  for (const key of ["project_id", "owner_user_id"] as const) {
    if (b[key] !== undefined) {
      if (b[key] !== null && !(Number.isInteger(b[key]) && b[key] > 0)) return { error: `Invalid ${key}` };
      out[key] = b[key];
    }
  }
  return { value: out };
}
