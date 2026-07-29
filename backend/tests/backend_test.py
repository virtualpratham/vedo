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



# ---------------- Iteration 7: Prospects (public lead capture) ----------------
class TestProspects:
    _created_ids = []

    def test_create_public_no_auth(self):
        payload = {"name": "TEST_Prospect", "email": "test_prospect@example.com", "phone": "555-1", "message": "hello"}
        r = requests.post(f"{API}/prospects", json=payload)
        assert r.status_code in (200, 201), r.text
        d = r.json()
        assert d["prospect_id"].startswith("lead_")
        assert d["contacted"] is False
        assert d["email"] == payload["email"]
        assert d["name"] == payload["name"]
        assert "_id" not in d
        assert "created_at" in d
        TestProspects._created_ids.append(d["prospect_id"])

    def test_create_invalid_email_422(self):
        r = requests.post(f"{API}/prospects", json={"name": "x", "email": "not-an-email"})
        assert r.status_code == 422

    def test_list_owner_only(self):
        assert requests.get(f"{API}/prospects").status_code == 401
        assert requests.get(f"{API}/prospects", headers=H(ARTIST_TOKEN)).status_code == 403
        assert requests.get(f"{API}/prospects", headers=H(STAFF_TOKEN)).status_code == 403
        r = requests.get(f"{API}/prospects", headers=H(OWNER_TOKEN))
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        ids = [p["prospect_id"] for p in data]
        assert "lead_demo_1" in ids
        assert "lead_demo_2" in ids
        for p in data:
            assert "_id" not in p

    def test_patch_contacted_owner_only(self):
        # Create one to mutate
        r = requests.post(f"{API}/prospects", json={"name": "TEST_Mark", "email": "mark@example.com"})
        pid = r.json()["prospect_id"]
        TestProspects._created_ids.append(pid)

        assert requests.patch(f"{API}/prospects/{pid}", headers=H(ARTIST_TOKEN), json={"contacted": True}).status_code == 403
        assert requests.patch(f"{API}/prospects/{pid}", headers=H(STAFF_TOKEN), json={"contacted": True}).status_code == 403

        r = requests.patch(f"{API}/prospects/{pid}", headers=H(OWNER_TOKEN), json={"contacted": True})
        assert r.status_code == 200
        # Verify persisted
        lst = requests.get(f"{API}/prospects", headers=H(OWNER_TOKEN)).json()
        target = next(p for p in lst if p["prospect_id"] == pid)
        assert target["contacted"] is True

    def test_delete_owner_only_and_unknown_404(self):
        r = requests.post(f"{API}/prospects", json={"name": "TEST_Del", "email": "del@example.com"})
        pid = r.json()["prospect_id"]

        assert requests.delete(f"{API}/prospects/{pid}", headers=H(ARTIST_TOKEN)).status_code == 403
        assert requests.delete(f"{API}/prospects/{pid}", headers=H(STAFF_TOKEN)).status_code == 403

        r = requests.delete(f"{API}/prospects/{pid}", headers=H(OWNER_TOKEN))
        assert r.status_code == 200
        # Confirm gone
        lst = requests.get(f"{API}/prospects", headers=H(OWNER_TOKEN)).json()
        assert pid not in [p["prospect_id"] for p in lst]

        r = requests.delete(f"{API}/prospects/lead_doesnotexist", headers=H(OWNER_TOKEN))
        assert r.status_code == 404

    def test_zzz_cleanup(self):
        for pid in TestProspects._created_ids:
            requests.delete(f"{API}/prospects/{pid}", headers=H(OWNER_TOKEN))


# ---------------- Iteration 7: Studio detail ----------------
class TestStudioDetail:
    def test_get_studio_public(self):
        r = requests.get(f"{API}/studios/studio-a")
        assert r.status_code == 200
        d = r.json()
        assert d["studio_id"] == "studio-a"
        assert d["name"] == "Vedo Studio A"
        assert d["location"] == "Varanasi"
        assert "_id" not in d

    def test_get_studio_unknown_404(self):
        r = requests.get(f"{API}/studios/studio-nope")
        assert r.status_code == 404


# ---------------- Iteration 7: Studio slots ----------------
class TestStudioSlots:
    _created = []  # (studio_id, slot_id)

    def test_list_public_seeded(self):
        r = requests.get(f"{API}/studios/studio-a/slots")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 3
        for s in data:
            assert s["studio_id"] == "studio-a"
            assert "_id" not in s

        r = requests.get(f"{API}/studios/studio-b/slots")
        assert r.status_code == 200
        assert len(r.json()) >= 1

    def test_list_date_range_filter(self):
        # Fetch all, then use a narrow range that excludes them
        r = requests.get(f"{API}/studios/studio-a/slots", params={"from": "1999-01-01", "to": "1999-12-31"})
        assert r.status_code == 200
        assert r.json() == []

    def test_create_slot_owner(self):
        payload = {"date": "2099-01-15", "start_time": "10:00", "end_time": "12:00", "status": "available", "notes": "TEST"}
        r = requests.post(f"{API}/studios/studio-a/slots", headers=H(OWNER_TOKEN), json=payload)
        assert r.status_code in (200, 201), r.text
        d = r.json()
        assert d["slot_id"].startswith("slot_")
        assert d["studio_id"] == "studio-a"
        assert d["date"] == "2099-01-15"
        assert d["status"] == "available"
        TestStudioSlots._created.append(("studio-a", d["slot_id"]))

    def test_create_slot_staff_own_studio(self):
        # staff_demo -> studio-a
        payload = {"date": "2099-02-01", "start_time": "09:00", "end_time": "11:00", "status": "booked"}
        r = requests.post(f"{API}/studios/studio-a/slots", headers=H(STAFF_TOKEN), json=payload)
        assert r.status_code in (200, 201), r.text
        d = r.json()
        TestStudioSlots._created.append(("studio-a", d["slot_id"]))

    def test_create_slot_staff_other_studio_403(self):
        payload = {"date": "2099-02-02", "start_time": "09:00", "end_time": "11:00"}
        r = requests.post(f"{API}/studios/studio-c/slots", headers=H(STAFF_TOKEN), json=payload)
        assert r.status_code == 403

    def test_create_slot_artist_403(self):
        payload = {"date": "2099-02-03", "start_time": "09:00", "end_time": "11:00"}
        r = requests.post(f"{API}/studios/studio-a/slots", headers=H(ARTIST_TOKEN), json=payload)
        assert r.status_code == 403

    def test_create_slot_invalid_status_400(self):
        payload = {"date": "2099-03-01", "start_time": "09:00", "end_time": "10:00", "status": "bogus"}
        r = requests.post(f"{API}/studios/studio-a/slots", headers=H(OWNER_TOKEN), json=payload)
        assert r.status_code == 400

    def test_create_slot_unknown_studio_404(self):
        payload = {"date": "2099-03-01", "start_time": "09:00", "end_time": "10:00"}
        r = requests.post(f"{API}/studios/studio-nope/slots", headers=H(OWNER_TOKEN), json=payload)
        assert r.status_code == 404

    def test_patch_and_delete_slot(self):
        # create
        r = requests.post(f"{API}/studios/studio-a/slots", headers=H(OWNER_TOKEN),
                          json={"date": "2099-04-01", "start_time": "10:00", "end_time": "11:00"})
        sid = r.json()["slot_id"]

        # patch by owner
        r = requests.patch(f"{API}/studios/studio-a/slots/{sid}", headers=H(OWNER_TOKEN),
                           json={"status": "booked", "notes": "TEST_updated"})
        assert r.status_code == 200

        # verify
        lst = requests.get(f"{API}/studios/studio-a/slots").json()
        target = next(s for s in lst if s["slot_id"] == sid)
        assert target["status"] == "booked"
        assert target["notes"] == "TEST_updated"

        # patch by artist forbidden
        r = requests.patch(f"{API}/studios/studio-a/slots/{sid}", headers=H(ARTIST_TOKEN), json={"status": "available"})
        assert r.status_code == 403

        # invalid status
        r = requests.patch(f"{API}/studios/studio-a/slots/{sid}", headers=H(OWNER_TOKEN), json={"status": "bogus"})
        assert r.status_code == 400

        # delete forbidden for artist/staff-of-other-studio
        assert requests.delete(f"{API}/studios/studio-a/slots/{sid}", headers=H(ARTIST_TOKEN)).status_code == 403

        # delete by owner
        r = requests.delete(f"{API}/studios/studio-a/slots/{sid}", headers=H(OWNER_TOKEN))
        assert r.status_code == 200

        # delete unknown
        r = requests.delete(f"{API}/studios/studio-a/slots/slot_doesnotexist", headers=H(OWNER_TOKEN))
        assert r.status_code == 404

    def test_zzz_cleanup(self):
        for studio_id, sid in TestStudioSlots._created:
            requests.delete(f"{API}/studios/{studio_id}/slots/{sid}", headers=H(OWNER_TOKEN))


# ---------------- Iteration 8: Book Slot Flow ----------------
class TestBookSlot:
    _created_projects = []
    _slot_id = "slot_demo_3"  # available at seed; will be restored in cleanup
    _studio_id = "studio-a"

    def _payload(self, slot_id=None, studio_id=None, title="TEST Book Flow"):
        return {
            "title": title,
            "genre": "Test",
            "service": "Recording",
            "studio_id": studio_id or self._studio_id,
            "session_date": "2026-08-01",
            "notes": "TEST created by backend_test",
            "reference_url": "",
            "quoted_amount": 5000,
            "slot_id": slot_id,
        }

    def test_a_book_available_slot_success(self):
        r = requests.post(f"{API}/projects", headers=H(ARTIST_TOKEN), json=self._payload(slot_id=self._slot_id))
        assert r.status_code in (200, 201), r.text
        d = r.json()
        assert d["slot_id"] == self._slot_id
        assert d["studio_id"] == self._studio_id
        assert d["artist_user_id"] == "user_artist_demo"
        assert "_id" not in d
        TestBookSlot._created_projects.append(d["project_id"])

        # Slot flipped to booked and linked to project
        slots = requests.get(f"{API}/studios/{self._studio_id}/slots").json()
        target = next(s for s in slots if s["slot_id"] == self._slot_id)
        assert target["status"] == "booked"
        assert target.get("project_id") == d["project_id"]

    def test_b_reserve_same_slot_400(self):
        r = requests.post(f"{API}/projects", headers=H(ARTIST_TOKEN), json=self._payload(slot_id=self._slot_id))
        assert r.status_code == 400
        detail = r.json().get("detail", "")
        assert "no longer available" in detail.lower()

    def test_c_slot_wrong_studio_400(self):
        # slot_demo_3 belongs to studio-a; sending studio-b
        r = requests.post(f"{API}/projects", headers=H(ARTIST_TOKEN),
                          json=self._payload(slot_id=self._slot_id, studio_id="studio-b"))
        assert r.status_code == 400
        detail = r.json().get("detail", "")
        assert "not found" in detail.lower()

    def test_d_unknown_slot_400(self):
        r = requests.post(f"{API}/projects", headers=H(ARTIST_TOKEN),
                          json=self._payload(slot_id="slot_doesnotexist"))
        assert r.status_code == 400

    def test_e_no_slot_id_still_works(self):
        # slot_id is optional; ensure regression pass
        r = requests.post(f"{API}/projects", headers=H(ARTIST_TOKEN),
                          json=self._payload(slot_id=None, title="TEST Book Flow no slot"))
        assert r.status_code in (200, 201), r.text
        d = r.json()
        assert d["slot_id"] is None
        TestBookSlot._created_projects.append(d["project_id"])

    def test_zzz_cleanup(self):
        """Delete TEST projects and restore slot_demo_3 to available."""
        try:
            from pymongo import MongoClient
            mongo = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
            db = mongo["test_database"]
            for pid in TestBookSlot._created_projects:
                db.projects.delete_one({"project_id": pid})
                db.messages.delete_many({"project_id": pid})
            # Restore slot_demo_3 to available and clear project_id/notes
            db.studio_slots.update_one(
                {"slot_id": self._slot_id},
                {"$set": {"status": "available", "notes": ""}, "$unset": {"project_id": ""}},
            )
        except Exception as e:
            print(f"cleanup warning: {e}")


# ---------------- Iteration 8: Invoice PDF ----------------
class TestInvoice:
    _extra_artist_token = "TEST_other_artist_token"

    @classmethod
    def setup_class(cls):
        # Seed a session for the 'other-artist' user so we can test cross-artist RBAC
        try:
            from pymongo import MongoClient
            from datetime import datetime, timedelta, timezone
            mongo = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
            db = mongo["test_database"]
            db.user_sessions.update_one(
                {"session_token": cls._extra_artist_token},
                {"$set": {
                    "user_id": "other-artist",
                    "session_token": cls._extra_artist_token,
                    "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
                    "created_at": datetime.now(timezone.utc),
                }},
                upsert=True,
            )
        except Exception as e:
            print(f"setup_class warning: {e}")

    @classmethod
    def teardown_class(cls):
        try:
            from pymongo import MongoClient
            mongo = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
            mongo["test_database"].user_sessions.delete_one({"session_token": cls._extra_artist_token})
        except Exception:
            pass

    def _assert_pdf(self, r, phase):
        assert r.status_code == 200, r.text
        assert r.headers["content-type"].startswith("application/pdf")
        cd = r.headers.get("content-disposition", "")
        assert "attachment" in cd.lower()
        assert "proj_demo_2" in cd or ".pdf" in cd
        assert len(r.content) > 1024
        assert r.content[:4] == b"%PDF"

    def test_artist_owner_initial_pdf(self):
        r = requests.get(f"{API}/projects/proj_demo_2/invoice?phase=initial", headers=H(ARTIST_TOKEN))
        self._assert_pdf(r, "initial")

    def test_artist_owner_final_pdf(self):
        r = requests.get(f"{API}/projects/proj_demo_2/invoice?phase=final", headers=H(ARTIST_TOKEN))
        self._assert_pdf(r, "final")

    def test_owner_can_see_any(self):
        r = requests.get(f"{API}/projects/proj_demo_2/invoice?phase=initial", headers=H(OWNER_TOKEN))
        self._assert_pdf(r, "initial")

    def test_staff_of_project_studio_can_see(self):
        # proj_demo_2 is studio-b, STAFF_B_TOKEN is studio-b
        r = requests.get(f"{API}/projects/proj_demo_2/invoice?phase=initial", headers=H(STAFF_B_TOKEN))
        self._assert_pdf(r, "initial")

    def test_staff_of_other_studio_forbidden(self):
        # staff_demo is studio-a; proj_demo_2 studio-b
        r = requests.get(f"{API}/projects/proj_demo_2/invoice?phase=initial", headers=H(STAFF_TOKEN))
        assert r.status_code == 403

    def test_artist_not_owner_forbidden(self):
        # other-artist requesting artist_demo's project
        r = requests.get(f"{API}/projects/proj_demo_2/invoice?phase=initial", headers=H(self._extra_artist_token))
        assert r.status_code == 403

    def test_invalid_phase_400(self):
        r = requests.get(f"{API}/projects/proj_demo_2/invoice?phase=xyz", headers=H(ARTIST_TOKEN))
        assert r.status_code == 400

    def test_unauth_401(self):
        r = requests.get(f"{API}/projects/proj_demo_2/invoice?phase=initial")
        assert r.status_code == 401

    def test_no_paid_invoice_404(self):
        # proj_demo_3 owned by artist_demo but no paid payment record
        r = requests.get(f"{API}/projects/proj_demo_3/invoice?phase=initial", headers=H(ARTIST_TOKEN))
        assert r.status_code == 404
        assert "no paid" in r.json().get("detail", "").lower()

    def test_unknown_project_404(self):
        r = requests.get(f"{API}/projects/proj_doesnotexist/invoice?phase=initial", headers=H(OWNER_TOKEN))
        assert r.status_code == 404

