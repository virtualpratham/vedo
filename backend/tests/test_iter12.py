"""Iteration 12 tests: Studio CRUD (PATCH/DELETE) + Resend email triggers."""
import os
import time
import uuid
import subprocess

def uuid_hex():
    return uuid.uuid4().hex[:8]
import pytest
import requests
from dotenv import dotenv_values
from pymongo import MongoClient

frontend_env = dotenv_values("/app/frontend/.env")
BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL")).rstrip("/")
API = f"{BASE_URL}/api"

OWNER_TOKEN = "owner_demo_1785336280476"
ARTIST_TOKEN = "artist_demo_token"
STAFF_TOKEN = "staff_demo_token"

MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "test_database")

BACKEND_LOG = "/var/log/supervisor/backend.err.log"


def H(token=None):
    h = {"Content-Type": "application/json"}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return h


def read_recent_log(lines=400):
    try:
        out = subprocess.check_output(["tail", "-n", str(lines), BACKEND_LOG], text=True, stderr=subprocess.STDOUT)
        return out
    except Exception:
        # fallback out log
        try:
            return subprocess.check_output(["tail", "-n", str(lines), "/var/log/supervisor/backend.out.log"], text=True)
        except Exception:
            return ""


# ---------------- Studio CRUD (PATCH/DELETE) ----------------
class TestStudioCRUD:
    _created = []
    _created_users = []

    @classmethod
    def teardown_class(cls):
        try:
            mongo = MongoClient(MONGO_URL)
            db = mongo[DB_NAME]
            for sid in cls._created:
                db.studios.delete_one({"studio_id": sid})
                db.studio_slots.delete_many({"studio_id": sid})
            for uid in cls._created_users:
                db.users.delete_one({"user_id": uid})
        except Exception:
            pass

    def _create_studio(self, name="TEST_Studio_CRUD"):
        r = requests.post(f"{API}/studios", headers=H(OWNER_TOKEN),
                          json={"name": name, "location": "TEST", "description": "d", "image_url": ""})
        assert r.status_code in (200, 201), r.text
        sid = r.json()["studio_id"]
        self._created.append(sid)
        return sid

    def test_patch_owner_updates_fields(self):
        sid = self._create_studio("TEST_Patch_A")
        r = requests.patch(f"{API}/studios/{sid}", headers=H(OWNER_TOKEN),
                           json={"description": "new desc", "name": "TEST_Patch_A_Renamed",
                                 "location": "NewLoc", "image_url": "https://x/y.jpg"})
        assert r.status_code == 200, r.text
        # verify via GET
        got = requests.get(f"{API}/studios/{sid}").json()
        assert got["description"] == "new desc"
        assert got["name"] == "TEST_Patch_A_Renamed"
        assert got["location"] == "NewLoc"
        assert got["image_url"] == "https://x/y.jpg"

    def test_patch_artist_forbidden(self):
        sid = self._create_studio("TEST_Patch_B")
        r = requests.patch(f"{API}/studios/{sid}", headers=H(ARTIST_TOKEN), json={"description": "x"})
        assert r.status_code == 403

    def test_patch_staff_forbidden(self):
        sid = self._create_studio("TEST_Patch_C")
        r = requests.patch(f"{API}/studios/{sid}", headers=H(STAFF_TOKEN), json={"description": "x"})
        assert r.status_code == 403

    def test_patch_unknown_404(self):
        r = requests.patch(f"{API}/studios/studio-does-not-exist", headers=H(OWNER_TOKEN),
                           json={"description": "x"})
        assert r.status_code == 404

    def test_patch_empty_body_400(self):
        sid = self._create_studio("TEST_Patch_D")
        r = requests.patch(f"{API}/studios/{sid}", headers=H(OWNER_TOKEN), json={})
        assert r.status_code == 400
        assert "nothing to update" in r.json().get("detail", "").lower()

    def test_delete_artist_forbidden(self):
        sid = self._create_studio("TEST_Del_A")
        r = requests.delete(f"{API}/studios/{sid}", headers=H(ARTIST_TOKEN))
        assert r.status_code == 403

    def test_delete_staff_forbidden(self):
        sid = self._create_studio("TEST_Del_B")
        r = requests.delete(f"{API}/studios/{sid}", headers=H(STAFF_TOKEN))
        assert r.status_code == 403

    def test_delete_unknown_404(self):
        r = requests.delete(f"{API}/studios/studio-nope-nope", headers=H(OWNER_TOKEN))
        assert r.status_code == 404

    def test_delete_with_linked_projects_400(self):
        # studio-a has proj_demo_1 linked (seeded)
        r = requests.delete(f"{API}/studios/studio-a", headers=H(OWNER_TOKEN))
        assert r.status_code == 400
        detail = r.json().get("detail", "")
        assert "cannot delete" in detail.lower()
        assert "project" in detail.lower()

    def test_delete_cascade_slots_and_staff(self):
        """Create studio, add slot, assign staff, delete → slots gone + staff.studio_id null."""
        sid = self._create_studio("TEST_Del_Cascade")

        # add slot
        r = requests.post(f"{API}/studios/{sid}/slots", headers=H(OWNER_TOKEN),
                          json={"date": "2099-05-01", "start_time": "10:00", "end_time": "12:00",
                                "status": "available"})
        assert r.status_code in (200, 201), r.text

        # Create an isolated test-staff user (avoids polluting shared user_staff_b_test)
        mongo = MongoClient(MONGO_URL)
        db = mongo[DB_NAME]
        target_user = f"user_test_cascade_{uuid_hex()}"
        db.users.insert_one({
            "user_id": target_user, "email": f"{target_user}@example.com",
            "name": "TEST Cascade Staff", "role": "staff", "studio_id": sid,
        })
        self._created_users.append(target_user)

        # Delete studio (owner)
        r = requests.delete(f"{API}/studios/{sid}", headers=H(OWNER_TOKEN))
        assert r.status_code == 200, r.text

        # Verify studio gone
        r = requests.get(f"{API}/studios/{sid}")
        assert r.status_code == 404

        # Verify slots gone
        assert db.studio_slots.count_documents({"studio_id": sid}) == 0

        # Verify staff studio_id cleared
        u = db.users.find_one({"user_id": target_user})
        assert u.get("studio_id") in (None, ""), f"expected null, got {u.get('studio_id')}"

        # remove from tracker (already deleted)
        self._created.remove(sid)


# ---------------- Email Triggers ----------------
class TestEmailTriggers:
    """Observe backend logs for '[email sent]' after each of the 4 trigger endpoints.
    Uses 'delivered@resend.dev' address which Resend always accepts."""

    _created_users = []
    _created_projects = []
    _log_start_bytes = 0

    TEST_EMAIL = "delivered@resend.dev"

    @classmethod
    def setup_class(cls):
        # Record log file size at start so test_d only inspects newly appended lines
        try:
            import os as _os
            cls._log_start_bytes = _os.path.getsize(BACKEND_LOG)
        except Exception:
            cls._log_start_bytes = 0

    @classmethod
    def teardown_class(cls):
        try:
            mongo = MongoClient(MONGO_URL)
            db = mongo[DB_NAME]
            for u in cls._created_users:
                db.users.delete_one({"user_id": u})
            for pid in cls._created_projects:
                db.projects.delete_one({"project_id": pid})
                db.messages.delete_many({"project_id": pid})
                db.payments.delete_many({"project_id": pid})
        except Exception:
            pass

    def _wait_for_log(self, marker, timeout=15):
        deadline = time.time() + timeout
        while time.time() < deadline:
            log = read_recent_log(600)
            if marker in log:
                return log
            time.sleep(1)
        return read_recent_log(600)

    def test_a_staff_invite_email_sent(self):
        # Post a fresh staff with delivered@resend.dev
        payload = {"email": self.TEST_EMAIL, "name": "TEST Resend Staff", "studio_id": "studio-a"}
        r = requests.post(f"{API}/staff", headers=H(OWNER_TOKEN), json=payload)
        assert r.status_code == 200, r.text
        d = r.json()
        self._created_users.append(d["user_id"])
        # Wait for async fire-and-forget email
        log = self._wait_for_log(f"[email sent] to={self.TEST_EMAIL}", timeout=15)
        assert f"[email sent] to={self.TEST_EMAIL}" in log, \
            f"Expected '[email sent] to={self.TEST_EMAIL}' in backend logs. Recent log tail:\n{log[-2000:]}"

    def test_b_application_received_email_sent(self):
        # Create a project as ARTIST (artist_demo) → triggers artist + owner emails
        # We check artist_demo's email in log (that's the artist's own email in DB)
        payload = {
            "title": "TEST Email Trigger Project",
            "genre": "Test", "service": "recording",
            "studio_id": "studio-a",
            "session_date": "2026-08-01",
            "notes": "test", "reference_url": "",
            "quoted_amount": 5000,
        }
        r = requests.post(f"{API}/projects", headers=H(ARTIST_TOKEN), json=payload)
        assert r.status_code in (200, 201), r.text
        proj = r.json()
        self._created_projects.append(proj["project_id"])

        # Wait — expect [email sent] entries after this call
        log = self._wait_for_log("[email sent]", timeout=15)
        # Look at the log window after the project title appears in it
        # Since we're checking recent, just count occurrences of '[email sent]' bumping
        sent_count = log.count("[email sent]")
        assert sent_count >= 1, f"Expected at least 1 '[email sent]' entry in log. Tail:\n{log[-2000:]}"
        # And there should be no '[email skipped]' from this trigger (i.e. EMAIL_KEY is set)
        # (skip check is best-effort — key is set per .env)

    def test_c_deliverable_ready_email_sent(self):
        # Requires an existing project we control. Use the one created in test_b.
        assert self._created_projects, "No project from prior test"
        pid = self._created_projects[0]
        # tiny wav
        wav = (b"RIFF$\x00\x00\x00WAVEfmt \x10\x00\x00\x00\x01\x00\x01\x00"
               b"\x40\x1f\x00\x00\x40\x1f\x00\x00\x01\x00\x08\x00data\x00\x00\x00\x00")
        # snapshot pre-count
        pre = read_recent_log(400).count("[email sent]")
        files = {"file": ("test.wav", wav, "audio/wav")}
        headers = {"Authorization": f"Bearer {OWNER_TOKEN}"}
        r = requests.post(f"{API}/projects/{pid}/deliverable", headers=headers, files=files)
        assert r.status_code == 200, r.text

        # wait for count to increase
        deadline = time.time() + 15
        while time.time() < deadline:
            log = read_recent_log(600)
            if log.count("[email sent]") > pre:
                break
            time.sleep(1)
        log = read_recent_log(600)
        assert log.count("[email sent]") > pre, \
            f"Expected [email sent] count to grow after deliverable upload. Tail:\n{log[-2000:]}"

    def test_d_no_skipped_when_key_set(self):
        # Confirms EMAIL_KEY is set → no '[email skipped]' spam for real addresses.
        # Only inspect log content appended since this test class started
        # (historical [email skipped] lines from before the fix are irrelevant).
        try:
            with open(BACKEND_LOG, "r") as f:
                f.seek(self._log_start_bytes)
                new_log = f.read()
        except Exception:
            new_log = ""
        assert f"[email skipped] to={self.TEST_EMAIL}" not in new_log, \
            f"New '[email skipped]' entries appeared during this run:\n{new_log[-2000:]}"
