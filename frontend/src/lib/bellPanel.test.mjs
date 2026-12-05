import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bellItemView, groupActivity, isUnread, ringShare, taskToJob } from "./bellPanel.ts";

describe("bell panel: For you", () => {
  it("shows an access request with Approve / Decline for the owner only", () => {
    const item = { id: "n1", kind: "access-request", title: "Placeholder wants to join", related_id: 7 };
    assert.deepEqual(bellItemView(item, { isOwner: true }).actions, ["approve-access", "decline-access"]);
    assert.deepEqual(bellItemView(item).actions, []);
    assert.deepEqual(bellItemView({ ...item, read_at: 5 }, { isOwner: true }).actions, []);
  });

  it("uses a person's initial for shares and a poster for arrivals", () => {
    const share = bellItemView({ id: "a", kind: "recommendation", from_display_name: "avery", title: "Avery recommends" });
    assert.equal(share.initial, "A");
    const arrival = bellItemView({ id: "b", kind: "arrival", poster_url: "/p.jpg", title: "New" });
    assert.equal(arrival.posterUrl, "/p.jpg");
    assert.equal(arrival.icon, "movie");
  });

  it("is unread until read or dismissed, and only links to app paths", () => {
    assert.equal(isUnread({}), true);
    assert.equal(isUnread({ read_at: 1 }), false);
    assert.equal(isUnread({ seen_at: 1 }), false);
    assert.equal(bellItemView({ id: "c", kind: "account", payload: { path: "/settings/apple-tv" } }).href, "/settings/apple-tv");
    assert.equal(bellItemView({ id: "d", kind: "account", payload: { path: "https://example.com" } }).href, null);
  });
});

describe("bell panel: Activity", () => {
  const now = 1_000_000;
  it("groups running, needs you (failures in the last day) and done", () => {
    const jobs = [
      { id: "1", label: "Sync", detail: "", percent: 40, state: "running", finishedAt: null, taskName: null },
      { id: "2", label: "Subs", detail: "", percent: null, state: "failed", finishedAt: now - 60, taskName: "subs" },
      { id: "3", label: "Old", detail: "", percent: null, state: "failed", finishedAt: now - 3 * 86400, taskName: "old" },
      { id: "4", label: "Done", detail: "", percent: null, state: "done", finishedAt: now - 10, taskName: "d" },
    ];
    const groups = groupActivity(jobs, now);
    assert.deepEqual(groups.running.map((j) => j.id), ["1"]);
    assert.deepEqual(groups.needsYou.map((j) => j.id), ["2"]);
    assert.deepEqual(groups.done.map((j) => j.id), ["4"]);
  });

  it("turns scheduled tasks into rows", () => {
    const running = taskToJob({ name: "subtitle_fetch", running: true, progress: { current: 3, total: 12 } });
    assert.equal(running.state, "running");
    assert.equal(running.detail, "3 of 12");
    assert.equal(running.percent, 25);
    const failed = taskToJob({ name: "backup", last_status: "failed", last_finished_at: 5, quarantine: { last_error: "Disk full" } });
    assert.equal(failed.state, "failed");
    assert.equal(failed.detail, "Disk full");
    assert.equal(taskToJob({ name: "idle", last_status: "skipped" }), null);
  });

  it("rings the avatar only while something runs", () => {
    assert.equal(ringShare([]), null);
    assert.equal(ringShare([{ state: "done", percent: null }]), null);
    assert.equal(ringShare([{ state: "running", percent: null }]), 0.25);
    assert.equal(ringShare([{ state: "running", percent: 40 }, { state: "running", percent: 60 }]), 0.5);
  });
});
