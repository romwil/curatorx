/**
 * The bell panel ("Updates", design/specs/system.md §1): what each inbox
 * notification looks like under "For you", and how running work groups under
 * "Activity". Pure, so the panel only renders.
 */

export type BellTab = "for-you" | "activity";

export type BellNotification = {
  id: string;
  kind?: string;
  title?: string;
  body?: string | null;
  message?: string | null;
  payload?: Record<string, unknown> | null;
  poster_url?: string | null;
  created_at?: number | null;
  read_at?: number | null;
  seen_at?: number | null;
  related_id?: string | number | null;
  from_display_name?: string | null;
};

export type BellAction = "approve-access" | "decline-access" | "open";

export type BellItemView = {
  id: string;
  icon: string;
  /** An initial in a round accent chip (a person or the curator) instead of an icon. */
  initial: string | null;
  posterUrl: string | null;
  title: string;
  body: string;
  unread: boolean;
  createdAt: number | null;
  actions: BellAction[];
  href: string | null;
};

const KIND_ICONS: Record<string, string> = {
  arrival: "movie",
  "access-request": "person_add",
  account: "shield_person",
  digest: "auto_awesome",
  nudge: "auto_awesome",
  recommendation: "thumb_up",
  "library-share": "share",
  "year-in-review": "calendar_month",
};

export function isUnread(item: Pick<BellNotification, "read_at" | "seen_at">): boolean {
  return !item.read_at && !item.seen_at;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** One notification as a row under "For you". */
export function bellItemView(item: BellNotification, { isOwner = false }: { isOwner?: boolean } = {}): BellItemView {
  const kind = text(item.kind);
  const payload = (item.payload || {}) as Record<string, unknown>;
  const from = text(item.from_display_name);
  const person = kind === "recommendation" || kind === "library-share";
  const actions: BellAction[] = [];
  if (kind === "access-request" && isOwner && item.related_id != null && !item.read_at) {
    actions.push("approve-access", "decline-access");
  }
  const path = text(payload.path) || null;
  return {
    id: String(item.id),
    icon: KIND_ICONS[kind] || "notifications",
    initial: person && from ? from.charAt(0).toUpperCase() : null,
    posterUrl: kind === "arrival" ? item.poster_url || null : null,
    title: text(item.title) || "Update",
    body: text(item.body) || text(item.message),
    unread: isUnread(item),
    createdAt: item.created_at ?? null,
    actions,
    href: path && path.startsWith("/") ? path : null,
  };
}

export type BellJob = {
  id: string;
  label: string;
  detail: string;
  percent: number | null;
  state: "running" | "failed" | "done";
  finishedAt: number | null;
  /** A scheduled task's name, for Retry now / View log. */
  taskName: string | null;
};

export type ActivityGroups = { running: BellJob[]; needsYou: BellJob[]; done: BellJob[] };

const DAY_SECONDS = 24 * 60 * 60;

/** Running first, then failures (Needs you), then the last day's finished work. */
export function groupActivity(jobs: BellJob[], nowSeconds: number = Date.now() / 1000): ActivityGroups {
  const recent = (job: BellJob) => job.finishedAt == null || nowSeconds - job.finishedAt <= DAY_SECONDS;
  const byNewest = (a: BellJob, b: BellJob) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0);
  return {
    running: jobs.filter((job) => job.state === "running"),
    needsYou: jobs.filter((job) => job.state === "failed" && recent(job)).sort(byNewest),
    done: jobs.filter((job) => job.state === "done" && recent(job)).sort(byNewest).slice(0, 5),
  };
}

type ScheduledTask = {
  name?: string;
  description?: string;
  running?: boolean;
  progress?: { current?: number; total?: number; percent?: number; message?: string } | null;
  last_status?: string;
  last_finished_at?: number | null;
  last_run_summary_line?: string;
  quarantine?: { last_error?: string } | null;
};

function percentOf(progress: ScheduledTask["progress"]): number | null {
  if (!progress) return null;
  if (typeof progress.percent === "number") return Math.max(0, Math.min(100, progress.percent));
  if (progress.total && progress.current != null) return Math.round((progress.current / progress.total) * 100);
  return null;
}

/** A scheduled task (owner only) as an Activity row, or null when it has nothing to show. */
export function taskToJob(task: ScheduledTask): BellJob | null {
  const name = text(task.name);
  if (!name) return null;
  const label = text(task.description) || name.replace(/[_-]+/g, " ");
  const finishedAt = typeof task.last_finished_at === "number" ? task.last_finished_at : null;
  if (task.running) {
    const counts =
      task.progress?.total != null ? `${task.progress.current ?? 0} of ${task.progress.total}` : text(task.progress?.message);
    return { id: `task:${name}`, label, detail: counts, percent: percentOf(task.progress), state: "running", finishedAt: null, taskName: name };
  }
  const status = text(task.last_status).toLowerCase();
  if (status === "failed" || status === "error") {
    const error = text(task.quarantine?.last_error) || text(task.last_run_summary_line) || "It didn't finish.";
    return { id: `task:${name}`, label, detail: error, percent: null, state: "failed", finishedAt, taskName: name };
  }
  if (status === "ok" || status === "success" || status === "completed") {
    return { id: `task:${name}`, label, detail: text(task.last_run_summary_line), percent: null, state: "done", finishedAt, taskName: name };
  }
  return null;
}

/** The progress ring's share, 0–1, from what this person started; null hides the ring. */
export function ringShare(jobs: Pick<BellJob, "state" | "percent">[]): number | null {
  const running = jobs.filter((job) => job.state === "running");
  if (!running.length) return null;
  const known = running.map((job) => job.percent).filter((p): p is number => typeof p === "number");
  if (!known.length) return 0.25;
  return Math.max(0.05, Math.min(1, known.reduce((a, b) => a + b, 0) / known.length / 100));
}
