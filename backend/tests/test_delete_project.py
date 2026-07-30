"""Tests for DELETE /api/projects/{id} - iter16 verification"""
import os
import pytest
import requests
from dotenv import dotenv_values

frontend_env = dotenv_values("/app/frontend/.env")
BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL")).rstrip("/")

OWNER_TOKEN = "owner_demo_1785336280476"
ARTIST_TOKEN = "artist_demo_token"


def _client(token):
    s = requests.Session()
    s.cookies.set("session_token", token)
    s.headers.update({"Content-Type": "application/json"})
    return s


def test_delete_project_full_flow():
    artist = _client(ARTIST_TOKEN)
    owner = _client(OWNER_TOKEN)

    # verify auth works first
    me = artist.get(f"{BASE_URL}/api/auth/me")
    assert me.status_code == 200, f"artist auth failed: {me.status_code} {me.text[:200]}"
    assert me.json()["role"] == "artist"

    me_o = owner.get(f"{BASE_URL}/api/auth/me")
    assert me_o.status_code == 200, f"owner auth failed: {me_o.status_code} {me_o.text[:200]}"
    assert me_o.json()["role"] == "owner"

    # create throwaway project as artist
    payload = {
        "title": "DEL_TEST_ITER16",
        "genre": "test",
        "service": "mixing",
        "studio_id": "studio-a",
        "quoted_amount": 5000,
    }
    r = artist.post(f"{BASE_URL}/api/projects", json=payload)
    assert r.status_code == 200, f"create failed: {r.status_code} {r.text[:200]}"
    pid = r.json()["project_id"]
    print(f"Created project: {pid}")

    # DELETE as artist should be 403
    r = artist.delete(f"{BASE_URL}/api/projects/{pid}")
    assert r.status_code == 403, f"artist should get 403 got {r.status_code} {r.text[:200]}"

    # DELETE as owner should be 200 {ok:true}
    r = owner.delete(f"{BASE_URL}/api/projects/{pid}")
    assert r.status_code == 200, f"owner delete failed: {r.status_code} {r.text[:200]}"
    assert r.json() == {"ok": True}

    # GET returns 404
    r = owner.get(f"{BASE_URL}/api/projects/{pid}")
    assert r.status_code == 404

    # DELETE unknown returns 404
    r = owner.delete(f"{BASE_URL}/api/projects/proj_nonexistent_xyz")
    assert r.status_code == 404
