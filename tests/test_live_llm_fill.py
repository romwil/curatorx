"""Per-channel curator LLM fill persistence (PRD-007 lifted)."""

from __future__ import annotations

import unittest
from types import SimpleNamespace


class LiveLlmFillMetaTests(unittest.TestCase):
    def test_set_station_meta_persists_llm_fill_default_off(self) -> None:
        from projectionist.live_channels.publish import (
            set_station_meta,
            station_craft_snapshot,
            station_meta_row,
        )

        settings = SimpleNamespace(tunarr=SimpleNamespace(station_meta={}))
        snap = station_craft_snapshot(settings, "ch-1")
        self.assertFalse(snap.get("llm_fill"))
        self.assertEqual(snap.get("llm_fill_intent"), "")

        set_station_meta(
            settings,
            "ch-1",
            media_scope="movies",
            source="motif",
            motif="noir",
            craft_filters={"genres": ["Crime"], "decade": 1940},
            llm_fill=True,
            llm_fill_intent="crime dramas, 1940s–1990s, no slashers",
        )
        row = station_meta_row(settings, "ch-1")
        self.assertTrue(row.get("llm_fill"))
        self.assertIn("crime dramas", row.get("llm_fill_intent") or "")

        snap = station_craft_snapshot(settings, "ch-1")
        self.assertTrue(snap["llm_fill"])
        self.assertIn("1940", str(snap["craft_filters"].get("decade")))
        self.assertEqual(snap["craft_filters"].get("genres"), ["Crime"])
        self.assertEqual(snap["source"], "motif")

        set_station_meta(settings, "ch-1", llm_fill=False, llm_fill_intent="")
        snap = station_craft_snapshot(settings, "ch-1")
        self.assertFalse(snap["llm_fill"])
        self.assertEqual(snap["llm_fill_intent"], "")

    def test_craft_honesty_note_mentions_genre_and_decade(self) -> None:
        from projectionist.live_channels.publish_programming import craft_soft_cap_honesty

        note = craft_soft_cap_honesty(fill_mode="soft", matched=4)["note"]
        self.assertIn("Genre and decade", note)
        self.assertIn("off-theme", note)


if __name__ == "__main__":
    unittest.main()
