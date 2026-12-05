import assert from "node:assert/strict";
import test from "node:test";
import {
  formatBytes,
  formatProblemTime,
  formatUptime,
  playingSentence,
  problemLevelLabel,
} from "./healthSummary.ts";

test("uptime reads in the largest whole unit", () => {
  assert.equal(formatUptime(3 * 86400 + 5), "up 3 days");
  assert.equal(formatUptime(86400), "up 1 day");
  assert.equal(formatUptime(7200), "up 2 hours");
  assert.equal(formatUptime(30), "up 1 min");
});

test("bytes use decimal units like the disk tools", () => {
  assert.equal(formatBytes(1.9e12), "1.9 TB");
  assert.equal(formatBytes(214e6), "214 MB");
  assert.equal(formatBytes(0), "0 B");
});

test("playing sentence names each path and an unreachable Plex", () => {
  assert.equal(playingSentence({ total: 2, engine: 1, plex: 1 }), "1 through Projectionist · 1 on Plex");
  assert.equal(playingSentence({ total: 0, engine: 0, plex: 0 }), "Nothing playing");
  assert.equal(playingSentence({ total: 0, engine: 0, plex: null }), "Plex not reachable");
});

test("problem times: clock today, Yesterday before", () => {
  const now = new Date(2026, 11, 4, 9, 0, 0);
  assert.equal(formatProblemTime(new Date(2026, 11, 4, 3, 0, 14).getTime() / 1000, now), "03:00:14");
  assert.equal(formatProblemTime(new Date(2026, 11, 3, 21, 12, 0).getTime() / 1000, now), "Yesterday 21:12");
  assert.equal(problemLevelLabel("WARNING"), "WARN");
  assert.equal(problemLevelLabel("CRITICAL"), "ERROR");
});
