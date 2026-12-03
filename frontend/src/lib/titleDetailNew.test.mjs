import test from "node:test";
import assert from "node:assert/strict";
import {
  extractAboutChips,
  extractCastMembers,
  formatFileSize,
  formatLibraryLine,
  formatRemainingDuration,
  formatResumeButtonLabel,
  formatRuntimeMinutes,
  formatTmdbScore,
  contrastInkForHex,
  normalizeCurator,
  normalizeTvStatus,
  selectInitialSeasonNumber,
  splitReasonHighlight,
} from "./titleDetailNew.ts";

test("formatRemainingDuration formats hours and minutes cleanly", () => {
  assert.equal(formatRemainingDuration(3_734_000), "1:02:14 left");
  assert.equal(formatRemainingDuration(1_080_000), "18 min left");
  assert.equal(formatRemainingDuration(0), "");
});

test("formatResumeButtonLabel formats movie and TV labels", () => {
  assert.equal(
    formatResumeButtonLabel({ offset_ms: 1_800_000, remaining_ms: 3_734_000 }, "movie"),
    "Resume · 1:02:14 left",
  );
  assert.equal(
    formatResumeButtonLabel(
      { season_number: 2, episode_number: 5, offset_ms: 600_000, remaining_ms: 1_080_000 },
      "show",
    ),
    "Resume S2 E5 · 18 min left",
  );
  assert.equal(
    formatResumeButtonLabel({ season_number: 2, episode_number: 6, offset_ms: 0 }, "show"),
    "Play S2 E6",
  );
});

test("splitReasonHighlight highlights the seed title case-insensitively", () => {
  const segs = splitReasonHighlight(
    "You watched Harbor Watch; Signal Tower — Elena Vance is behind both.",
    "Harbor Watch",
  );
  assert.deepEqual(segs, [
    { text: "You watched ", isSeed: false },
    { text: "Harbor Watch", isSeed: true },
    { text: "; Signal Tower — Elena Vance is behind both.", isSeed: false },
  ]);
  assert.deepEqual(splitReasonHighlight("A quiet thriller.", ""), [
    { text: "A quiet thriller.", isSeed: false },
  ]);
});

test("normalizeCurator falls back to the accent token and initial", () => {
  assert.deepEqual(normalizeCurator({ name: "Clara", accent: "#d97706", initial: "C" }), {
    name: "Clara",
    accent: "#d97706",
    initial: "C",
  });
  assert.deepEqual(normalizeCurator({ name: "Milo", accent: "javascript:bad" }), {
    name: "Milo",
    accent: "var(--accent)",
    initial: "M",
  });
});

test("formatLibraryLine shows badges only when playability provides them", () => {
  assert.equal(
    formatLibraryLine({ is_4k: true, is_hdr: true, hdr: "HDR10" }, 14_200_000_000),
    "4K · HDR10 · 14.2 GB",
  );
  assert.equal(formatLibraryLine(null, 8_400_000_000), "8.40 GB");
  assert.equal(formatLibraryLine(null, 0), "");
});

test("extractCastMembers caps at 7 and dedupes", () => {
  const cast = extractCastMembers(
    {
      credits: [
        { name: "Samira Cole", department: "Acting", character: "Mara", tmdb_person_id: 11 },
        { name: "Elena Vance", department: "Directing", job: "Director", tmdb_person_id: 12 },
        { name: "David Park", department: "Acting", character: "Toby", tmdb_person_id: 13 },
      ],
      cast: ["Samira Cole", "Nadia Lin"],
    },
    7,
  );
  assert.equal(cast.length, 3);
  assert.equal(cast[0].character, "Mara");
  assert.equal(cast[0].initials, "SC");
  assert.equal(cast[2].name, "Nadia Lin");
});

test("extractAboutChips separates motifs/themes from keywords without duplicates", () => {
  const chips = extractAboutChips({
    plot_knowledge: { motifs: ["Lighthouse"], themes: ["Isolation"] },
    keywords: ["lighthouse", "harbor", "storm"],
  });
  assert.deepEqual(chips.concepts, ["Lighthouse", "Isolation"]);
  assert.deepEqual(chips.keywords, ["harbor", "storm"]);
});

test("selectInitialSeasonNumber prefers resume season then season 1", () => {
  const seasons = [{ season_number: 0 }, { season_number: 1 }, { season_number: 2 }];
  assert.equal(selectInitialSeasonNumber(seasons, { season_number: 2 }), 2);
  assert.equal(selectInitialSeasonNumber(seasons, null), 1);
});

test("formatters handle runtime, file size, TMDB score, TV status", () => {
  assert.equal(formatRuntimeMinutes(134), "2h 14m");
  assert.equal(formatRuntimeMinutes(52), "52 min");
  assert.equal(formatFileSize(850_000_000), "850 MB");
  assert.equal(formatTmdbScore(8.14), "TMDB 8.1");
  assert.equal(normalizeTvStatus("Returning Series"), "Returning");
  assert.equal(normalizeTvStatus("Ended"), "Ended");
  assert.equal(normalizeTvStatus("Released"), "");
});

test("contrastInkForHex answers with tokens, never literals", () => {
  assert.equal(contrastInkForHex("var(--accent)"), "var(--accent-text)");
  assert.equal(contrastInkForHex("#f5d77a"), "var(--accent-text)");
  assert.equal(contrastInkForHex("#1e3a5f"), "var(--ink-on-media)");
});
