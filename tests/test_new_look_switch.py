"""The "New look" switch: per profile, owner-only to start, off by default."""

from __future__ import annotations

import importlib
import os
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from projectionist.web.rate_limit import clear_rate_limits
from projectionist.web.session_tokens import clear_session_secret_cache
from tests.owner_claim_helpers import grant_owner_claim


class NewLookSwitchTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmpdir = tempfile.TemporaryDirectory()
        os.environ["DATA_DIR"] = self._tmpdir.name
        os.environ["PROJECTIONIST_SKIP_DOTENV"] = "1"
        os.environ["LLM_PROVIDER"] = "ollama"
        os.environ["PROJECTIONIST_SESSION_SECRET"] = "test-new-look-session-secret-value"
        os.environ["PROJECTIONIST_ALLOW_OPEN_JOIN"] = "1"
        os.environ["PROJECTIONIST_SETUP_STATE"] = "active"
        clear_session_secret_cache()
        clear_rate_limits()
        import projectionist.web.jobs as jobs

        jobs._manager = None
        import projectionist.web.app as app_mod

        importlib.reload(app_mod)
        self.client = TestClient(app_mod.app)
        grant_owner_claim(self.client)

    def tearDown(self) -> None:
        import projectionist.web.jobs as jobs

        jobs._manager = None
        clear_session_secret_cache()
        clear_rate_limits()
        for key in (
            "DATA_DIR",
            "PROJECTIONIST_SKIP_DOTENV",
            "LLM_PROVIDER",
            "PROJECTIONIST_SESSION_SECRET",
            "PROJECTIONIST_ALLOW_OPEN_JOIN",
            "PROJECTIONIST_SETUP_STATE",
        ):
            os.environ.pop(key, None)
        self._tmpdir.cleanup()

    def _multi_user(self) -> None:
        resp = self.client.put(
            "/api/settings",
            json={
                "features": {"multi_user_enabled": True, "open_auto_provision": True, "seerr_enabled": False},
                "auth": {"mode": "plex", "plex_login_enabled": True},
            },
        )
        self.assertEqual(resp.status_code, 200, resp.text)

    def _login_as(self, plex_id: int, title: str) -> None:
        from projectionist.web.auth import has_real_owner
        from projectionist.web.jobs import get_job_manager

        if not has_real_owner(get_job_manager().db):
            grant_owner_claim(self.client)
        with patch(
            "projectionist.web.auth.fetch_plex_account",
            return_value={"id": plex_id, "title": title, "email": f"{title}@example.com"},
        ):
            resp = self.client.post("/api/auth/plex", json={"auth_token": f"token-{plex_id}"})
        self.assertEqual(resp.status_code, 200, resp.text)

    def _features_user(self) -> dict:
        body = self.client.get("/api/features").json()
        return body.get("user") or {}

    def test_off_by_default_and_the_owner_can_turn_it_on_and_off(self) -> None:
        self._multi_user()
        self._login_as(101, "owner")
        self.assertFalse(self._features_user().get("ui_new_look"))
        on = self.client.patch("/api/auth/me", json={"ui_new_look": True})
        self.assertEqual(on.status_code, 200, on.text)
        self.assertTrue(on.json()["user"]["ui_new_look"])
        self.assertTrue(self._features_user()["ui_new_look"])
        off = self.client.patch("/api/auth/me", json={"ui_new_look": False})
        self.assertEqual(off.status_code, 200, off.text)
        self.assertFalse(self._features_user()["ui_new_look"])

    def test_a_member_cannot_turn_it_on(self) -> None:
        self._multi_user()
        self._login_as(101, "owner")
        self.client.cookies.clear()
        self._login_as(202, "member")
        denied = self.client.patch("/api/auth/me", json={"ui_new_look": True})
        self.assertEqual(denied.status_code, 403, denied.text)
        self.assertFalse(self._features_user().get("ui_new_look"))
        # Turning it off is always allowed.
        self.assertEqual(self.client.patch("/api/auth/me", json={"ui_new_look": False}).status_code, 200)

    def test_it_is_per_profile(self) -> None:
        self._multi_user()
        self._login_as(101, "owner")
        self.client.patch("/api/auth/me", json={"ui_new_look": True})
        self.client.cookies.clear()
        self._login_as(202, "member")
        self.assertFalse(self._features_user().get("ui_new_look"))


if __name__ == "__main__":
    unittest.main()
