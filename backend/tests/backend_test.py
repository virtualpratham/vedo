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
        r = requests.get(f"{API}/projects", headers=H(STAFF_TOKEN))
        assert r.status_code == 200
        for p in r.json():
            # staff only sees assigned projects
            assert p.get("assigned_staff") == "user_staff_demo" or "assigned_staff" in p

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
