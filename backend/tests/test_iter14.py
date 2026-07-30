"""Iteration 14 backend tests: /api/users artist enrichment + DELETE /api/users/{id}."""
import os
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
import requests
from dotenv import dotenv_values
from pymongo import MongoClient

frontend_env = dotenv_values("/app/frontend/.env")
backend_env = dotenv_values("/app/backend/.env")
BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL")).rstrip("/")
API = f"{BASE_URL}/api"

OWNER_TOKEN = "owner_demo_1785336280476"
ARTIST_TOKEN = "artist_demo_token"
STAFF_TOKEN = "staff_demo_token"

MONGO_URL = os.environ.get("MONGO_URL") or backend_env.get("MONGO_URL")
DB_NAME = os.environ.get("DB_NAME") or backend_env.get("DB_NAME")


def H(token=None):
    h = {"Content-Type": "application/json"}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return h


@pytest.fixture(scope="module")
def db():
    return MongoClient(MONGO_URL)[DB_NAME]


# --------- artist enrichment on /api/users?role=artist ----------
class TestUsersEnrichment:
    def test_role_artist_returns_studios_used_and_project_count(self):
        r = requests.get(f"{API}/users?role=artist", headers=H(OWNER_TOKEN))
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        by_id = {u["user_id"]: u for u in data}
        # every artist doc has both fields as list/int
        for u in data:
            assert u["role"] == "artist"
            assert "_id" not in u
            assert "studios_used" in u and isinstance(u["studios_used"], list)
            assert "project_count" in u and isinstance(u["project_count"], int)

        # Demo Artist (user_artist_demo) -> studios a,b,c and count=3
        demo = by_id.get("user_artist_demo")
        assert demo is not None, "user_artist_demo missing"
        assert set(demo["studios_used"]) == {"studio-a", "studio-b", "studio-c"}, demo["studios_used"]
        assert demo["project_count"] == 3

    def test_role_artist_zero_project_artist_has_empty(self, db):
        """Seed a temp artist w/ no projects and confirm enrichment fields are [] and 0."""
        uid = f"TEST_artist_zero_{uuid.uuid4().hex[:6]}"
        db.users.insert_one({
            "user_id": uid, "email": f"{uid}@x.test", "name": "TEST Zero",
            "role": "artist", "created_at": datetime.now(timezone.utc).isoformat(),
        })
        try:
            r = requests.get(f"{API}/users?role=artist", headers=H(OWNER_TOKEN))
            assert r.status_code == 200
            row = next(u for u in r.json() if u["user_id"] == uid)
            assert row["studios_used"] == []
            assert row["project_count"] == 0
        finally:
            db.users.delete_one({"user_id": uid})

    def test_role_staff_no_enrichment(self):
        r = requests.get(f"{API}/users?role=staff", headers=H(OWNER_TOKEN))
        assert r.status_code == 200
        for u in r.json():
            assert u["role"] == "staff"
            # staff should NOT have artist-only enrichment
            assert "studios_used" not in u
            assert "project_count" not in u

    def test_non_owner_forbidden(self):
        assert requests.get(f"{API}/users?role=artist", headers=H(ARTIST_TOKEN)).status_code == 403
        assert requests.get(f"{API}/users?role=artist", headers=H(STAFF_TOKEN)).status_code == 403
        assert requests.get(f"{API}/users?role=artist").status_code == 401


# --------- DELETE /api/users/{id} ----------
class TestUserDelete:
    _created = []  # tracked user_ids to guarantee cleanup
    _created_sessions = []  # session tokens

    @classmethod
    def teardown_class(cls):
        try:
            m = MongoClient(MONGO_URL)[DB_NAME]
            for uid in cls._created:
                m.users.delete_one({"user_id": uid})
                m.user_sessions.delete_many({"user_id": uid})
            for tok in cls._created_sessions:
                m.user_sessions.delete_one({"session_token": tok})
        except Exception as e:
            print(f"teardown warn: {e}")

    def _mkuser(self, db, role="staff"):
        uid = f"TEST_del_{uuid.uuid4().hex[:8]}"
        db.users.insert_one({
            "user_id": uid, "email": f"{uid}@x.test", "name": "TEST Del",
            "role": role, "studio_id": None,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        # also insert a session so we can verify cascade
        tok = f"TEST_tok_{uuid.uuid4().hex[:8]}"
        db.user_sessions.insert_one({
            "user_id": uid, "session_token": tok,
            "expires_at": datetime.now(timezone.utc) + timedelta(days=1),
            "created_at": datetime.now(timezone.utc),
        })
        self._created.append(uid)
        self._created_sessions.append(tok)
        return uid, tok

    def test_non_owner_forbidden(self, db):
        uid, _ = self._mkuser(db)
        assert requests.delete(f"{API}/users/{uid}", headers=H(ARTIST_TOKEN)).status_code == 403
        assert requests.delete(f"{API}/users/{uid}", headers=H(STAFF_TOKEN)).status_code == 403
        assert requests.delete(f"{API}/users/{uid}").status_code == 401

    def test_unknown_id_404(self):
        r = requests.delete(f"{API}/users/user_doesnotexist_zzz", headers=H(OWNER_TOKEN))
        assert r.status_code == 404
        assert "not found" in r.json().get("detail", "").lower()

    def test_owner_account_cannot_be_deleted(self):
        r = requests.delete(f"{API}/users/user_owner_demo", headers=H(OWNER_TOKEN))
        assert r.status_code == 400
        assert "owner" in r.json().get("detail", "").lower()

    def test_artist_with_linked_projects_400(self):
        # user_artist_demo has 3 projects
        r = requests.delete(f"{API}/users/user_artist_demo", headers=H(OWNER_TOKEN))
        assert r.status_code == 400
        detail = r.json().get("detail", "").lower()
        assert "project" in detail and "linked" in detail

    def test_staff_without_projects_deleted_and_sessions_cleared(self, db):
        uid, tok = self._mkuser(db, role="staff")
        # sanity: session exists
        assert db.user_sessions.find_one({"session_token": tok}) is not None
        r = requests.delete(f"{API}/users/{uid}", headers=H(OWNER_TOKEN))
        assert r.status_code == 200, r.text
        # user + sessions gone
        assert db.users.find_one({"user_id": uid}) is None
        assert db.user_sessions.find_one({"session_token": tok}) is None
        # subsequent delete → 404
        r2 = requests.delete(f"{API}/users/{uid}", headers=H(OWNER_TOKEN))
        assert r2.status_code == 404

    def test_artist_without_projects_deleted(self, db):
        uid, _ = self._mkuser(db, role="artist")
        r = requests.delete(f"{API}/users/{uid}", headers=H(OWNER_TOKEN))
        assert r.status_code == 200
        assert db.users.find_one({"user_id": uid}) is None


# --------- Regression: role dropdown + studio assignment + add staff ----------
class TestNoRegression:
    def test_role_patch_owner_ok(self, db):
        # Create a temp user, flip role, restore
        uid = f"TEST_role_{uuid.uuid4().hex[:6]}"
        db.users.insert_one({"user_id": uid, "email": f"{uid}@x.test", "name": "T",
                             "role": "artist", "created_at": datetime.now(timezone.utc).isoformat()})
        try:
            r = requests.patch(f"{API}/users/{uid}/role", headers=H(OWNER_TOKEN), json={"role": "staff"})
            assert r.status_code == 200, r.text
            assert db.users.find_one({"user_id": uid})["role"] == "staff"
        finally:
            db.users.delete_one({"user_id": uid})

    def test_studio_assign_owner_ok(self):
        r = requests.patch(f"{API}/users/user_staff_b_test/studio",
                           headers=H(OWNER_TOKEN), json={"studio_id": "studio-b"})
        assert r.status_code == 200

    def test_add_staff_creates(self, db):
        email = f"test_iter14_{uuid.uuid4().hex[:6]}@example.com"
        r = requests.post(f"{API}/staff", headers=H(OWNER_TOKEN),
                          json={"email": email, "name": "TEST Iter14", "studio_id": "studio-a"})
        assert r.status_code == 200, r.text
        uid = r.json()["user_id"]
        try:
            row = db.users.find_one({"user_id": uid})
            assert row and row["role"] == "staff" and row["studio_id"] == "studio-a"
        finally:
            db.users.delete_one({"user_id": uid})
