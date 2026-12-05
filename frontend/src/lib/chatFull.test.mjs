import assert from "node:assert/strict";
import test from "node:test";
import {
  chatFullSuggestions,
  extractMessageActions,
  formatPickMeta,
  formatThreadRelativeTime,
  pickTitlePath,
  resolveActionFollowUp,
  resolveChatCuratorProfile,
  threadDisplayTitle,
} from "./chatFull.ts";

test("threadDisplayTitle prefers title, then thread_title, then default", () => {
  assert.equal(threadDisplayTitle({ title: "Rainy picks", thread_title: "Old" }), "Rainy picks");
  assert.equal(threadDisplayTitle({ thread_title: "Weekend queue" }), "Weekend queue");
  assert.equal(threadDisplayTitle({}), "New conversation");
});

test("formatThreadRelativeTime formats Today, Yesterday, weekday, and month/day", () => {
  const now = new Date(2026, 11, 5, 14, 0, 0).getTime(); // Sat Dec 5, 2026
  const todaySec = Math.floor(new Date(2026, 11, 5, 9, 0, 0).getTime() / 1000);
  const yesterdaySec = Math.floor(new Date(2026, 11, 4, 20, 0, 0).getTime() / 1000);
  const threeDaysAgoSec = Math.floor(new Date(2026, 11, 2, 12, 0, 0).getTime() / 1000);
  const olderSec = Math.floor(new Date(2026, 10, 28, 12, 0, 0).getTime() / 1000);

  assert.equal(formatThreadRelativeTime(todaySec, now), "Today");
  assert.equal(formatThreadRelativeTime(yesterdaySec, now), "Yesterday");
  assert.equal(formatThreadRelativeTime(threeDaysAgoSec, now), "Wed");
  assert.equal(formatThreadRelativeTime(olderSec, now), "Nov 28");
});

test("extractMessageActions collects and deduplicates actions from message and blocks", () => {
  const action = {
    type: "add_to_watchlist",
    status: "ok",
    label: "Added Harbor Signal to Watchlist",
    target: { type: "watchlist", label: "Open list", url: "/lists?tab=watchlist" },
  };
  const msg = {
    id: "m1",
    role: "assistant",
    action,
    actions: [action],
    blocks: [
      { type: "text", content: "Done." },
      { type: "action_result", action },
    ],
  };
  const extracted = extractMessageActions(msg);
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].type, "add_to_watchlist");
});

test("resolveActionFollowUp builds safe internal follow-up links and rejects unsafe URLs", () => {
  const remote = resolveActionFollowUp({
    type: "play",
    status: "ok",
    label: "Playing on Living Room TV",
    target: { type: "remote", id: "sess-1", label: "Open remote", url: "/remote/sess-1" },
  });
  assert.equal(remote.label, "Playing on Living Room TV");
  assert.equal(remote.linkLabel, "Open remote");
  assert.equal(remote.to, "/remote/sess-1");

  const unsafe = resolveActionFollowUp({
    type: "play",
    status: "ok",
    label: "Playing",
    target: { type: "remote", id: "sess-2", url: "javascript:alert(1)" },
  });
  assert.equal(unsafe.to, "/remote/sess-2");
});

test("formatPickMeta and pickTitlePath format inline poster picks", () => {
  assert.equal(
    formatPickMeta({ title: "Harbor Signal", year: 1951, explanation: { sentence: "Same director" } }),
    "1951 · Same director",
  );
  assert.equal(
    pickTitlePath({ media_type: "movie", rating_key: "rk-42" }),
    "/title/movie/rk-42",
  );
  assert.equal(
    pickTitlePath({ media_type: "show", tmdb_id: 901 }),
    "/title/show/tmdb%3A901",
  );
});

test("resolveChatCuratorProfile prefers member curator from /api/curators context", () => {
  const profile = resolveChatCuratorProfile(
    {
      curators: [
        { id: "c-1", name: "Maren", tagline: "Quiet midnight programmer" },
        { id: "c-2", name: "Alden", tagline: "Classic cinema archivist" },
      ],
      defaultCuratorId: "c-1",
      defaultYouthCuratorId: "c-1",
      userCuratorId: "c-2",
      activeCuratorId: "c-2",
      isYouth: false,
      isOwner: false,
    },
    null,
    [],
  );
  assert.equal(profile.name, "Alden");
  assert.equal(profile.initial, "A");
  assert.equal(profile.tagline, "Classic cinema archivist");
  assert.equal(chatFullSuggestions(false).length, 3);
  assert.equal(chatFullSuggestions(true).length, 3);
});
