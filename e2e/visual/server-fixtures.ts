/**
 * Fixed answers for the server routes whose real answers change while the e2e server runs.
 *
 * The visual baseline talks to the real mocked-e2e server for most routes. A few answers
 * change between runs: the app log, scheduled-task state (the idle scheduler runs tasks in
 * the background), knowledge telemetry (each page view adds a signal), request timings
 * notifications and the holiday calendar (dated from the real today).
 * These routes get one fixed answer, recorded from a fresh server.
 */
import type { Page, Route } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

const scheduledTasks = JSON.parse(
  readFileSync(path.join(__dirname, "fixtures", "scheduled-tasks.json"), "utf8"),
) as unknown;
const EPISODE = JSON.parse(
  readFileSync(path.join(__dirname, "fixtures", "episode.json"), "utf8"),
) as unknown;

// Holidays & seasons: the server dates each observance and the 60-day schedule from
// the real today, so the page changed as holiday windows opened. Recorded on a fresh
// database at the frozen date (2026-06-15 in New York).
const adminHolidays = JSON.parse(
  readFileSync(path.join(__dirname, "fixtures", "admin-holidays.json"), "utf8"),
) as unknown;

const LOG_LINES = [
  ["projectionist.web.app", "Startup: job manager ready"],
  ["projectionist.web.app", "Startup: seed data done"],
  ["projectionist.web.jobs", "Library sync scheduler started"],
  ["projectionist.web.app", "Startup: idle task scheduler ready (35 tasks)"],
  ["projectionist.web.app", "Startup: watch live-session poller ready"],
].map(([logger, message], index) => ({
  id: 100 + index,
  timestamp: "2026-06-15 20:00:00",
  level: "INFO",
  logger,
  message,
  raw: `2026-06-15 20:00:00 INFO ${logger}: ${message}`,
}));

const KNOWLEDGE_SUMMARY = {
  pending_facet_candidates: 0,
  pending_all_augmentations: 0,
  signals_7d: 0,
  signals_30d: 0,
  approve_rate_30d: null,
  reject_rate_30d: null,
  funnel: {
    min_hit_count: 3,
    observed: 0,
    at_threshold: 0,
    staged_total: 0,
    staged_pending: 0,
    staged_approved: 0,
    staged_rejected: 0,
  },
  staged: { by_task: {}, by_tier: {}, by_status: {}, pending_total: 0 },
  registry: {
    concept_count: 3,
    alias_count: 20,
    pack_count: 1,
    motif_alias_count: 3,
    overlay_path: "/config/taxonomy.json",
    overlay_exists: false,
    overlay_alias_count: 0,
    unresolved_facet_signals: 0,
    source_paths: ["projectionist/facets/data/taxonomy.json"],
  },
};

function json(route: Route, body: unknown) {
  return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
}

export async function pinMovingServerRoutes(page: Page): Promise<void> {
  // The mocked server's library has no episodes; a placeholder episode (no real titles).
  await page.route("**/api/library/tv/episode/plex-ep-1", (route) => json(route, EPISODE));
  await page.route("**/api/admin/logs/stream**", (route) => route.fulfill({ status: 204, body: "" }));
  await page.route(/\/api\/admin\/logs(\?|$)/, (route) =>
    json(route, {
      path: "/config/logs/projectionist.log",
      exists: true,
      file_size: 4096,
      next_offset: 4096,
      lines: LOG_LINES,
    }),
  );
  await page.route(/\/api\/admin\/scheduled-tasks(\?|$)/, (route) =>
    route.request().method() === "GET" ? json(route, scheduledTasks) : route.fallback(),
  );
  await page.route("**/api/admin/scheduled-tasks-history**", (route) =>
    json(route, { runs: [], count: 0, current_run: null }),
  );
  await page.route(/\/api\/admin\/scheduled-tasks\/[^/]+\/history/, (route) =>
    json(route, { runs: [], count: 0, current_run: null }),
  );
  await page.route(/\/api\/admin\/scheduled-tasks\/[^/]+\/log/, (route) =>
    json(route, { events: [], latest_seq: 0, current_run: null, last_run: null, running: null, idle: false }),
  );
  await page.route(/\/api\/admin\/holidays(\?|$)/, (route) =>
    route.request().method() === "GET" ? json(route, adminHolidays) : route.fallback(),
  );
  await page.route("**/api/admin/knowledge-ops/summary**", (route) => json(route, KNOWLEDGE_SUMMARY));
  await page.route("**/api/admin/knowledge-ops/telemetry/top-events**", (route) => json(route, { items: [] }));
  await page.route("**/api/admin/knowledge-ops/telemetry/trend**", (route) =>
    json(route, { days: 30, series: [] }),
  );
  // The mocked server is already set up, so its handshake answers 404 and Setup never
  // leaves "Profiling…". A first-run LAN answer shows the wizard's real first step.
  await page.route("**/api/setup/handshake**", (route) =>
    json(route, {
      message: "This server is on a private network.",
      preselect_profile: "private",
      halt: false,
      trusted_proxy: false,
      peer_class: "lan",
      snapshot: { bind_host: "0.0.0.0", bind_port: 8788 },
    }),
  );
  // The household pulse reports live request timings and the write queue.
  await page.route(/\/api\/admin\/pulse(\?|$)/, async (route) => {
    const response = await route.fetch();
    const body = await response.json().catch(() => null);
    if (body?.box) {
      body.box.api_p95_ms = 120;
      body.box.write_queue_depth = 0;
    }
    await route.fulfill({ response, json: body });
  });
  await page.route("**/api/notifications**", (route) =>
    route.request().method() === "GET"
      ? json(route, { items: [], count: 0, total: 0, unread_count: 0, kinds: [] })
      : route.fallback(),
  );
  await page.route("**/api/media-issues**", (route) =>
    route.request().method() === "GET" ? json(route, { items: [], count: 0 }) : route.fallback(),
  );
}
