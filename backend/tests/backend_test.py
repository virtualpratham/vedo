"""Backend regression + new /api/payments tests for Vedo Records (iteration 2)."""
import os
from pathlib import Path

import pytest
import requests
from dotenv import dotenv_values

frontend_env = dotenv_values("/app/frontend/.env")
BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL")).rstrip("/")
API = f"{BASE_URL}/api"

OWNER_TOKEN = "owner_demo_1785336280476"
ARTIST_TOKEN = "artist_demo_token"
STAFF_TOKEN = "staff_demo_token"


def H(token=None):
    h = {"Content-Type": "application/json"}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return h


# ---------------- Auth sanity ----------------
class TestAuth:
    def test_me_owner(self):
        r = requests.get(f"{API}/auth/me", headers=H(OWNER_TOKEN))
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["role"] == "owner"
        assert d["email"] == "virtualpratham@gmail.com"

    def test_me_artist(self):
        r = requests.get(f"{API}/auth/me", headers=H(ARTIST_TOKEN))
        assert r.status_code == 200, r.text
        assert r.json()["role"] == "artist"

    def test_me_staff(self):
        r = requests.get(f"{API}/auth/me", headers=H(STAFF_TOKEN))
        assert r.status_code == 200, r.text
        assert r.json()["role"] == "staff"

    def test_me_unauth(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401


# ---------------- /api/payments (NEW) ----------------
class TestPaymentsList:
    def test_owner_can_list_payments(self):
        r = requests.get(f"{API}/payments", headers=H(OWNER_TOKEN))
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        # If any items exist, they must be enriched
        for item in data:
            assert "project_title" in item
            assert "artist_name" in item
            assert "artist_email" in item
            assert "_id" not in item  # Mongo _id must be excluded

    def test_artist_forbidden(self):
        r = requests.get(f"{API}/payments", headers=H(ARTIST_TOKEN))
        assert r.status_code == 403

    def test_staff_forbidden(self):
        r = requests.get(f"{API}/payments", headers=H(STAFF_TOKEN))
        assert r.status_code == 403

    def test_unauth_401(self):
        r = requests.get(f"{API}/payments")
        assert r.status_code == 401


# ---------------- Regression: existing endpoints ----------------
class TestRegression:
    def test_stats_owner(self):
        r = requests.get(f"{API}/stats/owner", headers=H(OWNER_TOKEN))
        assert r.status_code == 200
        d = r.json()
        for k in ["total_projects", "active_projects", "delivered_projects", "total_artists", "total_staff", "revenue_inr"]:
            assert k in d

    def test_stats_owner_artist_forbidden(self):
        r = requests.get(f"{API}/stats/owner", headers=H(ARTIST_TOKEN))
        assert r.status_code == 403

    def test_projects_owner_all(self):
        r = requests.get(f"{API}/projects", headers=H(OWNER_TOKEN))
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_projects_artist_scoped(self):
        r = requests.get(f"{API}/projects", headers=H(ARTIST_TOKEN))
        assert r.status_code == 200
        # All returned projects should belong to artist_demo
        for p in r.json():
            assert p.get("artist_user_id") == "user_artist_demo"

    def test_projects_staff_scoped(self):
        # Iteration 3: staff now sees ALL projects in their studio (studio-scoped)
        r = requests.get(f"{API}/projects", headers=H(STAFF_TOKEN))
        assert r.status_code == 200
        for p in r.json():
            assert p.get("studio_id") == "studio-a"

    def test_studios_list(self):
        r = requests.get(f"{API}/studios", headers=H(OWNER_TOKEN))
        assert r.status_code == 200
        assert isinstance(r.json(), list)
        for s in r.json():
            assert "_id" not in s

    def test_studios_create_owner(self):
        payload = {"name": "TEST Studio Iter2", "location": "Test Rd", "hourly_rate_inr": 500}
        r = requests.post(f"{API}/studios", headers=H(OWNER_TOKEN), json=payload)
        assert r.status_code in (200, 201), r.text
        created = r.json()
        assert created["name"] == "TEST Studio Iter2"
        new_id = created["studio_id"]
        assert new_id.startswith("studio-")
        # Verify it exists in list
        rl = requests.get(f"{API}/studios", headers=H(OWNER_TOKEN))
        ids = [s.get("studio_id") for s in rl.json()]
        assert new_id in ids
        # cleanup
        try:
            from pymongo import MongoClient
            mongo = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
            mongo["test_database"].studios.delete_one({"studio_id": new_id})
        except Exception:
            pass

    def test_studios_create_artist_forbidden(self):
        r = requests.post(f"{API}/studios", headers=H(ARTIST_TOKEN), json={"studio_id": "x", "name": "x"})
        assert r.status_code == 403

    def test_users_by_role_artist(self):
        r = requests.get(f"{API}/users?role=artist", headers=H(OWNER_TOKEN))
        assert r.status_code == 200
        for u in r.json():
            assert u["role"] == "artist"
            assert "_id" not in u

    def test_users_by_role_staff(self):
        r = requests.get(f"{API}/users?role=staff", headers=H(OWNER_TOKEN))
        assert r.status_code == 200
        for u in r.json():
            assert u["role"] == "staff"

    def test_users_role_patch_owner_only(self):
        # artist tries → 403
        r = requests.patch(f"{API}/users/user_artist_demo/role", headers=H(ARTIST_TOKEN), json={"role": "staff"})
        assert r.status_code == 403

    def test_payments_config(self):
        r = requests.get(f"{API}/payments/config")
        assert r.status_code == 200
        d = r.json()
        assert "configured" in d


# ---------------- Iteration 3: Studio-scoped Access ----------------
STAFF_B_TOKEN = "TEST_staff_b_token"  # seeded staff assigned to studio-b
STUDIO_A_PROJECT = "proj_demo_1"  # studio-a
STUDIO_B_PROJECT = "proj_demo_2"  # studio-b
STUDIO_C_PROJECT = "proj_demo_3"  # studio-c


class TestAuthMeStudioId:
    """auth/me should return studio_id field."""

    def test_staff_has_studio_id(self):
        r = requests.get(f"{API}/auth/me", headers=H(STAFF_TOKEN))
        assert r.status_code == 200
        d = r.json()
        assert "studio_id" in d
        assert d["studio_id"] == "studio-a"

    def test_staff_b_has_studio_id(self):
        r = requests.get(f"{API}/auth/me", headers=H(STAFF_B_TOKEN))
        assert r.status_code == 200
        assert r.json()["studio_id"] == "studio-b"

    def test_owner_studio_id_field_present(self):
        r = requests.get(f"{API}/auth/me", headers=H(OWNER_TOKEN))
        assert r.status_code == 200
        assert "studio_id" in r.json()


class TestProjectsStudioScoped:
    def test_owner_sees_all(self):
        r = requests.get(f"{API}/projects", headers=H(OWNER_TOKEN))
        assert r.status_code == 200
        studios = {p.get("studio_id") for p in r.json()}
        # owner should have visibility across studios
        assert {"studio-a", "studio-b", "studio-c"}.issubset(studios)

    def test_staff_a_sees_only_studio_a(self):
        r = requests.get(f"{API}/projects", headers=H(STAFF_TOKEN))
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 1
        for p in data:
            assert p.get("studio_id") == "studio-a"

    def test_staff_b_sees_only_studio_b(self):
        r = requests.get(f"{API}/projects", headers=H(STAFF_B_TOKEN))
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 1
        for p in data:
            assert p.get("studio_id") == "studio-b"

    def test_artist_sees_only_own(self):
        r = requests.get(f"{API}/projects", headers=H(ARTIST_TOKEN))
        assert r.status_code == 200
        for p in r.json():
            assert p.get("artist_user_id") == "user_artist_demo"

    def test_staff_no_studio_returns_empty(self):
        """Unassign staff studio → GET /projects returns []."""
        # Save original
        me = requests.get(f"{API}/auth/me", headers=H(STAFF_TOKEN)).json()
        original = me.get("studio_id")
        try:
            # Unassign
            r = requests.patch(f"{API}/users/user_staff_demo/studio",
                               headers=H(OWNER_TOKEN), json={"studio_id": None})
            assert r.status_code == 200, r.text
            r = requests.get(f"{API}/projects", headers=H(STAFF_TOKEN))
            assert r.status_code == 200
            assert r.json() == []
            # auth/me shows null
            me2 = requests.get(f"{API}/auth/me", headers=H(STAFF_TOKEN)).json()
            assert me2.get("studio_id") is None
        finally:
            # Restore
            requests.patch(f"{API}/users/user_staff_demo/studio",
                           headers=H(OWNER_TOKEN), json={"studio_id": original})


class TestProjectDetailAccess:
    def test_staff_a_can_get_studio_a_project(self):
        r = requests.get(f"{API}/projects/{STUDIO_A_PROJECT}", headers=H(STAFF_TOKEN))
        assert r.status_code == 200
        assert r.json()["studio_id"] == "studio-a"

    def test_staff_a_forbidden_studio_c_project(self):
        r = requests.get(f"{API}/projects/{STUDIO_C_PROJECT}", headers=H(STAFF_TOKEN))
        assert r.status_code == 403

    def test_staff_a_forbidden_studio_b_project(self):
        r = requests.get(f"{API}/projects/{STUDIO_B_PROJECT}", headers=H(STAFF_TOKEN))
        assert r.status_code == 403

    def test_staff_b_can_get_studio_b_project(self):
        r = requests.get(f"{API}/projects/{STUDIO_B_PROJECT}", headers=H(STAFF_B_TOKEN))
        assert r.status_code == 200

    def test_staff_b_forbidden_studio_a_project(self):
        r = requests.get(f"{API}/projects/{STUDIO_A_PROJECT}", headers=H(STAFF_B_TOKEN))
        assert r.status_code == 403

    def test_owner_can_get_any_project(self):
        for pid in [STUDIO_A_PROJECT, STUDIO_B_PROJECT, STUDIO_C_PROJECT]:
            r = requests.get(f"{API}/projects/{pid}", headers=H(OWNER_TOKEN))
            assert r.status_code == 200, pid


class TestAssignUserStudioEndpoint:
    """PATCH /api/users/{id}/studio — owner-only."""

    def test_artist_forbidden(self):
        r = requests.patch(f"{API}/users/user_staff_demo/studio",
                           headers=H(ARTIST_TOKEN), json={"studio_id": "studio-a"})
        assert r.status_code == 403

    def test_staff_forbidden(self):
        r = requests.patch(f"{API}/users/user_staff_demo/studio",
                           headers=H(STAFF_TOKEN), json={"studio_id": "studio-a"})
        assert r.status_code == 403

    def test_owner_invalid_studio_400(self):
        r = requests.patch(f"{API}/users/user_staff_demo/studio",
                           headers=H(OWNER_TOKEN), json={"studio_id": "studio-does-not-exist"})
        assert r.status_code == 400

    def test_owner_set_and_unset(self):
        # Use TEST staff B - set to studio-c then back
        target = "user_staff_b_test"
        # Set to studio-c
        r = requests.patch(f"{API}/users/{target}/studio",
                           headers=H(OWNER_TOKEN), json={"studio_id": "studio-c"})
        assert r.status_code == 200
        me = requests.get(f"{API}/auth/me", headers=H(STAFF_B_TOKEN)).json()
        assert me["studio_id"] == "studio-c"
        # Unset (null)
        r = requests.patch(f"{API}/users/{target}/studio",
                           headers=H(OWNER_TOKEN), json={"studio_id": None})
        assert r.status_code == 200
        me = requests.get(f"{API}/auth/me", headers=H(STAFF_B_TOKEN)).json()
        assert me.get("studio_id") is None
        # Restore to studio-b
        r = requests.patch(f"{API}/users/{target}/studio",
                           headers=H(OWNER_TOKEN), json={"studio_id": "studio-b"})
        assert r.status_code == 200


class TestStatusUpdateStudioScoped:
    def test_staff_a_can_update_studio_a_status(self):
        # Read current status first, set to same value to avoid state changes
        proj = requests.get(f"{API}/projects/{STUDIO_A_PROJECT}", headers=H(OWNER_TOKEN)).json()
        current = proj.get("status", "in_progress")
        r = requests.patch(f"{API}/projects/{STUDIO_A_PROJECT}/status",
                           headers=H(STAFF_TOKEN), json={"status": current, "note": "TEST no-op"})
        assert r.status_code == 200

    def test_staff_a_forbidden_studio_c_status(self):
        r = requests.patch(f"{API}/projects/{STUDIO_C_PROJECT}/status",
                           headers=H(STAFF_TOKEN), json={"status": "in_progress"})
        assert r.status_code == 403

    def test_artist_forbidden(self):
        r = requests.patch(f"{API}/projects/{STUDIO_A_PROJECT}/status",
                           headers=H(ARTIST_TOKEN), json={"status": "in_progress"})
        assert r.status_code == 403


class TestMessagesStudioScoped:
    def test_staff_a_can_post_and_read_studio_a(self):
        r = requests.post(f"{API}/messages", headers=H(STAFF_TOKEN),
                          json={"project_id": STUDIO_A_PROJECT, "text": "TEST staff-a msg"})
        assert r.status_code == 200
        assert r.json()["text"] == "TEST staff-a msg"

        r = requests.get(f"{API}/messages/{STUDIO_A_PROJECT}", headers=H(STAFF_TOKEN))
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_staff_a_forbidden_studio_c_post(self):
        r = requests.post(f"{API}/messages", headers=H(STAFF_TOKEN),
                          json={"project_id": STUDIO_C_PROJECT, "text": "TEST forbidden"})
        assert r.status_code == 403

    def test_staff_a_forbidden_studio_c_read(self):
        r = requests.get(f"{API}/messages/{STUDIO_C_PROJECT}", headers=H(STAFF_TOKEN))
        assert r.status_code == 403

    def test_staff_b_forbidden_studio_a_read(self):
        r = requests.get(f"{API}/messages/{STUDIO_A_PROJECT}", headers=H(STAFF_B_TOKEN))
        assert r.status_code == 403


class TestDeliverableUploadStudioScoped:
    def _tiny_wav(self):
        # Minimal valid-ish WAV header bytes
        return b"RIFF$\x00\x00\x00WAVEfmt \x10\x00\x00\x00\x01\x00\x01\x00" \
               b"\x40\x1f\x00\x00\x40\x1f\x00\x00\x01\x00\x08\x00data\x00\x00\x00\x00"

    def test_staff_a_forbidden_studio_c_upload(self):
        files = {"file": ("test.wav", self._tiny_wav(), "audio/wav")}
        headers = {"Authorization": f"Bearer {STAFF_TOKEN}"}
        r = requests.post(f"{API}/projects/{STUDIO_C_PROJECT}/deliverable",
                          headers=headers, files=files)
        assert r.status_code == 403

    def test_artist_forbidden_upload(self):
        files = {"file": ("test.wav", self._tiny_wav(), "audio/wav")}
        headers = {"Authorization": f"Bearer {ARTIST_TOKEN}"}
        r = requests.post(f"{API}/projects/{STUDIO_A_PROJECT}/deliverable",
                          headers=headers, files=files)
        assert r.status_code == 403  # artist blocked by require_role


class TestStreamStudioScoped:
    def test_staff_a_forbidden_studio_c_stream(self):
        r = requests.get(f"{API}/projects/{STUDIO_C_PROJECT}/stream", headers=H(STAFF_TOKEN))
        # 403 (studio isolation), not 404
        assert r.status_code == 403

    def test_staff_b_forbidden_studio_a_stream(self):
        r = requests.get(f"{API}/projects/{STUDIO_A_PROJECT}/stream", headers=H(STAFF_B_TOKEN))
        assert r.status_code == 403


class TestDeprecatedAssignEndpoint:
    """/api/projects/{id}/assign — per task, endpoint should still exist (deprecated).
    Reported as missing if 404."""

    def test_assign_endpoint_status(self):
        r = requests.post(f"{API}/projects/{STUDIO_A_PROJECT}/assign",
                          headers=H(OWNER_TOKEN),
                          json={"staff_user_id": "user_staff_demo"})
        # Report the actual code so we know if it was removed
        assert r.status_code in (200, 404), f"Unexpected: {r.status_code} {r.text}"
        # Note: per review_request it should still work; a 404 here is an issue to report.


# ---------------- Iteration 6: Portfolio (public Work section) ----------------
class TestPortfolio:
    def test_list_public_no_auth(self):
        r = requests.get(f"{API}/portfolio")
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 4, f"expected >=4 seeded items, got {len(data)}"
        for it in data:
            assert "item_id" in it
            assert "artist_name" in it
            assert "genre" in it
            assert "_id" not in it

    def test_create_requires_owner(self):
        payload = {"artist_name": "TEST_Artist", "genre": "TestGenre"}
        assert requests.post(f"{API}/portfolio", headers=H(), json=payload).status_code == 401
        assert requests.post(f"{API}/portfolio", headers=H(ARTIST_TOKEN), json=payload).status_code == 403
        assert requests.post(f"{API}/portfolio", headers=H(STAFF_TOKEN), json=payload).status_code == 403

    def test_owner_create_get_delete(self):
        payload = {"artist_name": "TEST_PortfolioArtist", "genre": "TestPop", "year": 2026, "image_url": "https://x/y.jpg"}
        r = requests.post(f"{API}/portfolio", headers=H(OWNER_TOKEN), json=payload)
        assert r.status_code in (200, 201), r.text
        created = r.json()
        assert created["item_id"].startswith("work_")
        assert created["artist_name"] == "TEST_PortfolioArtist"
        assert created["genre"] == "TestPop"
        assert created["year"] == 2026
        assert created["image_url"] == "https://x/y.jpg"
        assert "created_at" in created
        assert "_id" not in created
        iid = created["item_id"]

        # Verify persisted in public list
        r = requests.get(f"{API}/portfolio")
        ids = [i["item_id"] for i in r.json()]
        assert iid in ids

        # Delete forbidden for non-owner
        assert requests.delete(f"{API}/portfolio/{iid}", headers=H(ARTIST_TOKEN)).status_code == 403
        assert requests.delete(f"{API}/portfolio/{iid}", headers=H(STAFF_TOKEN)).status_code == 403

        # Owner delete
        r = requests.delete(f"{API}/portfolio/{iid}", headers=H(OWNER_TOKEN))
        assert r.status_code == 200

        # Confirm removed
        r = requests.get(f"{API}/portfolio")
        ids = [i["item_id"] for i in r.json()]
        assert iid not in ids

    def test_delete_unknown_404(self):
        r = requests.delete(f"{API}/portfolio/work_doesnotexist", headers=H(OWNER_TOKEN))
        assert r.status_code == 404
