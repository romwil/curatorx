import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  backoffDelay,
  getServerState,
  isServerDownStatus,
  markServerDown,
  markServerUp,
  noteServerTrouble,
  resetServerState,
  retryStatus,
  subscribeServerState,
} from "./serverHealth.ts";

describe("server health", () => {
  beforeEach(() => resetServerState());

  it("backs off 2 → 4 → 8 → 15 s and stays at 15", () => {
    assert.deepEqual([0, 1, 2, 3, 4, 9].map(backoffDelay), [2000, 4000, 8000, 15000, 15000, 15000]);
  });

  it("says when it tries again and how often it has tried", () => {
    assert.equal(retryStatus(4, 3), "Trying again in 4 s · tried 3 times");
    assert.equal(retryStatus(1.2, 1), "Trying again in 2 s · tried once");
    assert.equal(retryStatus(0, 2), "Trying again now · tried 2 times");
  });

  it("treats proxy errors as the server being down, not client errors", () => {
    assert.deepEqual([502, 503, 504].map(isServerDownStatus), [true, true, true]);
    assert.deepEqual([400, 401, 404, 500].map(isServerDownStatus), [false, false, false, false]);
  });

  it("goes ok → checking → down → ok and tells subscribers", () => {
    const seen = [];
    const off = subscribeServerState(() => seen.push(getServerState()));
    noteServerTrouble();
    noteServerTrouble();
    markServerDown();
    noteServerTrouble();
    markServerUp();
    off();
    assert.deepEqual(seen, ["checking", "down", "ok"]);
  });
});
