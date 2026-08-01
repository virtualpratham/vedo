# Walk-in artist intake tests — Iter18
import os
import pytest
import requests
from dotenv import dotenv_values

frontend_env = dotenv_values("/app/frontend/.env")
BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL")).rstrip("/")

STAFF = "staff_demo_token"
OWNER = "owner_demo_token"
ARTIST = "artist_demo_token"

def H(tok):
    return {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"}


@pytest.fixture
def created_projects():
    ids = []
    yield ids
    # cleanup — delete as owner
    for pid in ids:
        try:
            requests.delete(f"{BASE_URL}/api/projects/{pid}", headers=H(OWNER), timeout=10)
        except Exception:
            pass


class TestWalkinCreate:
    """POST /api/projects/walk-in — feature: staff walk-in intake"""

    def test_artist_forbidden(self):
        r = requests.post(f"{BASE_URL}/api/projects/walk-in", headers=H(ARTIST), json={
            "artist_name": "X", "title": "X", "service": "mixing", "quoted_amount": 1000
        }, timeout=15)
        assert r.status_code == 403, f"expected 403 got {r.status_code}: {r.text}"

    def test_staff_half_paid_in_progress(self, created_projects):
        r = requests.post(f"{BASE_URL}/api/projects/walk-in", headers=H(STAFF), json={
            "artist_name": "TEST_Walkin_Half", "title": "TEST_Half_Track", "service": "mixing",
            "quoted_amount": 10000, "amount_paid": 5000
        }, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        created_projects.append(d["project_id"])
        assert d["walk_in"] is True
        assert d["studio_id"] == "studio-a"
        assert d["assigned_staff"] == "user_staff_demo"
        assert d["status"] == "in_progress"
        assert d["quoted_amount_paise"] == 1000000
        assert d["paid_paise"] == 500000

    def test_staff_zero_paid_payment_pending(self, created_projects):
        r = requests.post(f"{BASE_URL}/api/projects/walk-in", headers=H(STAFF), json={
            "artist_name": "TEST_Walkin_Zero", "title": "TEST_Zero_Track", "service": "recording",
            "quoted_amount": 8000, "amount_paid": 0
        }, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        created_projects.append(d["project_id"])
        assert d["status"] == "payment_pending"
        assert d["paid_paise"] == 0

    def test_staff_fully_paid_delivered_and_cash_payment(self, created_projects):
        r = requests.post(f"{BASE_URL}/api/projects/walk-in", headers=H(STAFF), json={
            "artist_name": "TEST_Walkin_Full", "title": "TEST_Full_Track", "service": "mastering",
            "quoted_amount": 10000, "amount_paid": 10000
        }, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        pid = d["project_id"]
        created_projects.append(pid)
        assert d["status"] == "delivered"
        assert d["paid_paise"] == 1000000
        # verify cash payment doc exists via owner-only payments listing
        pays = requests.get(f"{BASE_URL}/api/payments", headers=H(OWNER), timeout=15)
        assert pays.status_code == 200
        matches = [p for p in pays.json() if p.get("project_id") == pid]
        assert matches, "no payment doc found for walk-in"
        p = matches[0]
        assert p["payment_method"] == "cash"
        assert p["status"] == "paid"
        assert p["amount_paise"] == 1000000
        assert p["order_id"].startswith("cash_")

    def test_staff_without_studio_400(self, created_projects):
        # temporarily unassign staff
        from pymongo import MongoClient
        mongo_url = os.environ.get("MONGO_URL") or dotenv_values("/app/backend/.env").get("MONGO_URL")
        db_name = os.environ.get("DB_NAME") or dotenv_values("/app/backend/.env").get("DB_NAME")
        client = MongoClient(mongo_url.strip('"'))
        db = client[db_name.strip('"')]
        try:
            db.users.update_one({"user_id": "user_staff_demo"}, {"$unset": {"studio_id": ""}})
            r = requests.post(f"{BASE_URL}/api/projects/walk-in", headers=H(STAFF), json={
                "artist_name": "TEST_X", "title": "TEST_X", "service": "mixing", "quoted_amount": 1000
            }, timeout=15)
            assert r.status_code == 400, f"expected 400 got {r.status_code}: {r.text}"
            assert "not assigned" in r.text.lower() or "studio" in r.text.lower()
        finally:
            db.users.update_one({"user_id": "user_staff_demo"}, {"$set": {"studio_id": "studio-a"}})
            client.close()
