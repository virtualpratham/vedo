from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Header, Query, Request, Response, Depends, Form
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from starlette.responses import StreamingResponse, JSONResponse
from motor.motor_asyncio import AsyncIOMotorClient
import os, logging, uuid, io, requests, hmac, hashlib
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Literal
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client_mongo = AsyncIOMotorClient(mongo_url)
db = client_mongo[os.environ['DB_NAME']]

APP_NAME = os.environ.get("APP_NAME", "vedo-records")
OWNER_EMAIL = os.environ.get("OWNER_EMAIL", "virtualpratham@gmail.com")
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"

UPI_ID = os.environ.get("UPI_ID", "")
UPI_NAME = os.environ.get("UPI_NAME", "Vedo Industries")

from invoice_pdf import render_invoice
import emails

app = FastAPI()
api_router = APIRouter(prefix="/api")

logger = logging.getLogger("vedo")
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')

# ----------------- Object Storage -----------------
storage_key = None

def init_storage():
    global storage_key
    if storage_key:
        return storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_LLM_KEY}, timeout=30)
    resp.raise_for_status()
    storage_key = resp.json()["storage_key"]
    return storage_key

def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=180
    )
    resp.raise_for_status()
    return resp.json()

def get_object(path: str):
    key = init_storage()
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key}, timeout=120, stream=True
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")

# ----------------- Auth Helpers -----------------
async def get_current_user(request: Request):
    token = request.cookies.get("session_token")
    if not token:
        auth = request.headers.get("Authorization")
        if auth and auth.startswith("Bearer "):
            token = auth.split(" ", 1)[1]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    exp = session.get("expires_at")
    if isinstance(exp, str):
        exp = datetime.fromisoformat(exp)
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

def require_role(*roles):
    async def _dep(user=Depends(get_current_user)):
        if user["role"] not in roles:
            raise HTTPException(status_code=403, detail="Forbidden")
        return user
    return _dep

def can_access_project(user, project) -> bool:
    """Access rules:
    - owner: everything
    - artist: only own projects (artist_user_id match)
    - staff: all projects in the studio they are assigned to (studio_id match)
    """
    role = user["role"]
    if role == "owner":
        return True
    if role == "artist":
        return project.get("artist_user_id") == user["user_id"]
    if role == "staff":
        return bool(user.get("studio_id")) and project.get("studio_id") == user["studio_id"]
    return False

def ensure_access(user, project):
    if not can_access_project(user, project):
        raise HTTPException(status_code=403, detail="Forbidden")

# ----------------- Models -----------------
class UserOut(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    role: str
    phone: Optional[str] = None
    studio_id: Optional[str] = None

class ProjectCreate(BaseModel):
    title: str
    genre: str
    service: str  # recording, mix-master, music, bundle-full, lyrics, composition, film-production, music-video, podcast
    studio_id: str
    session_date: Optional[str] = None
    notes: Optional[str] = None
    reference_url: Optional[str] = None
    quoted_amount: int  # in INR (rupees)
    slot_id: Optional[str] = None  # optional: book a specific pre-published slot
    artist_phone: Optional[str] = ""
    style: Optional[str] = ""  # e.g. "Bhojpuri Regular Songs", "Acoustic Songs" — only for recording/mix-master/music

class WalkinCreate(BaseModel):
    title: str
    genre: Optional[str] = ""
    service: str
    session_date: Optional[str] = None
    notes: Optional[str] = None
    artist_name: str
    artist_email: Optional[str] = ""
    artist_phone: Optional[str] = ""
    quoted_amount: int
    amount_paid: Optional[int] = 0  # cash already collected at intake
    style: Optional[str] = ""

class ProjectStatusUpdate(BaseModel):
    status: str
    note: Optional[str] = None

class MessageCreate(BaseModel):
    project_id: str
    text: str

class StaffAssign(BaseModel):
    staff_user_id: str

class StudioIn(BaseModel):
    name: str
    location: str
    description: Optional[str] = None
    image_url: Optional[str] = None
    md_name: Optional[str] = None
    md_phone: Optional[str] = None

class StaffCreate(BaseModel):
    email: EmailStr
    name: str
    studio_id: Optional[str] = None

class SongLink(BaseModel):
    label: Optional[str] = None
    url: str

class PortfolioIn(BaseModel):
    artist_name: str
    genre: str
    year: Optional[int] = None
    image_url: Optional[str] = None
    song_links: Optional[List[SongLink]] = None
    description: Optional[str] = None

class ProspectIn(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None
    message: Optional[str] = None

class SlotIn(BaseModel):
    date: str  # YYYY-MM-DD
    start_time: str  # HH:MM (24h)
    end_time: str
    status: Optional[str] = "available"  # available | booked | blocked
    notes: Optional[str] = None

# ----------------- Auth Endpoints -----------------
@api_router.post("/auth/session")
async def process_session(request: Request, response: Response):
    body = await request.json()
    session_id = body.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")

    resp = requests.get(
        "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
        headers={"X-Session-ID": session_id}, timeout=30
    )
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session_id")
    data = resp.json()
    email = data["email"]
    name = data["name"]
    picture = data.get("picture", "")
    session_token = data["session_token"]

    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        # ensure owner email is always owner
        role = "owner" if email.lower() == OWNER_EMAIL.lower() else existing.get("role", "artist")
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture, "role": role, "updated_at": datetime.now(timezone.utc).isoformat()}}
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        role = "owner" if email.lower() == OWNER_EMAIL.lower() else "artist"
        await db.users.insert_one({
            "user_id": user_id, "email": email, "name": name, "picture": picture,
            "role": role, "created_at": datetime.now(timezone.utc).isoformat()
        })

    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id, "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })

    response.set_cookie(
        key="session_token", value=session_token, httponly=True,
        secure=True, samesite="none", path="/", max_age=7*24*3600
    )
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {"user": UserOut(**user).model_dump(), "session_token": session_token}

@api_router.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return UserOut(**user).model_dump()

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    token = request.cookies.get("session_token")
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/", samesite="none", secure=True)
    return {"ok": True}

# ----------------- Studios / Users (admin) -----------------
DEFAULT_STUDIOS = [
    {"studio_id": "studio-a", "name": "Vedo Studios Varanasi", "location": "Varanasi", "description": "Full-service studio — recording, mixing, mastering & production.", "image_url": "https://images.pexels.com/photos/5749202/pexels-photo-5749202.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940", "md_name": "Banti Raja", "md_phone": "+91 9569199592"},
    {"studio_id": "studio-b", "name": "Vedo Studios Patna", "location": "Patna", "description": "Full-service studio — recording, mixing, mastering & production.", "image_url": "https://images.unsplash.com/photo-1627407660893-fe01f60d44c4?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Njl8MHwxfHNlYXJjaHw0fHxtdXNpYyUyMHByb2R1Y2VyJTIwc3R1ZGlvfGVufDB8fHx8MTc4NTMwMTcwMXww&ixlib=rb-4.1.0&q=85", "md_name": "Ankit Ahir", "md_phone": "+91 8709211713"},
    {"studio_id": "studio-c", "name": "Vedo Studios Delhi", "location": "Delhi", "description": "Full-service studio — recording, mixing, mastering & production.", "image_url": "https://images.unsplash.com/photo-1518972559570-7cc1309f3229?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxOTF8MHwxfHNlYXJjaHw0fHxyZWNvcmRpbmclMjBzdHVkaW8lMjBjb25zb2xlfGVufDB8fHx8MTc4NTMwMTY5NXww&ixlib=rb-4.1.0&q=85", "md_name": "Ankit Kumar", "md_phone": "+91 8709211713"},
]

# Service catalogue — the owner controls per-studio pricing. These are the fallback rates used
# when a studio has no override set for a given service.
SERVICE_IDS = ["recording", "mix-master", "music", "bundle-full", "lyrics", "composition", "film-production", "music-video", "podcast"]
DEFAULT_SERVICE_RATES = {
    "recording": 15000,
    "mix-master": 25000,
    "music": 30000,
    "bundle-full": 60000,
    "lyrics": 5000,
    "composition": 12000,
    "film-production": 75000,
    "music-video": 45000,
    "podcast": 8000,
}

# Style catalogue — grouped by language. Each style has its own base rate the
# owner can override per studio via studios.style_rates. When an artist picks a
# style on the Apply form, the style rate overrides the plain service rate.
STYLE_GROUPS_BE = {
    "Bhojpuri": ["Desi Live Rhythms", "Desi Live Rhythms + Pop Sequence", "Bhojpuri Regular Songs", "Bhojpuri Western Songs", "Bhojpuri Sad Songs"],
    "Magahi": ["Magahi Rhythms", "Magahi Western Rhythms + Pop Sequence"],
    "Hindi": ["Acoustic Songs", "Pop Songs", "Hip-hop Songs", "All Type Western Fusion Songs"],
    "Devotional": ["Bhakti Song"],
}
ALL_STYLES = [s for group in STYLE_GROUPS_BE.values() for s in group]
DEFAULT_STYLE_RATES = {
    "Desi Live Rhythms": 18000,
    "Desi Live Rhythms + Pop Sequence": 22000,
    "Bhojpuri Regular Songs": 20000,
    "Bhojpuri Western Songs": 25000,
    "Bhojpuri Sad Songs": 22000,
    "Magahi Rhythms": 18000,
    "Magahi Western Rhythms + Pop Sequence": 22000,
    "Acoustic Songs": 20000,
    "Pop Songs": 25000,
    "Hip-hop Songs": 28000,
    "All Type Western Fusion Songs": 30000,
    "Bhakti Song": 15000,
}

def with_default_rates(studio: dict) -> dict:
    rates = dict(DEFAULT_SERVICE_RATES)
    rates.update(studio.get("service_rates") or {})
    # keep only known services
    studio["service_rates"] = {k: int(rates.get(k, DEFAULT_SERVICE_RATES[k])) for k in SERVICE_IDS}
    # merge style rates too
    style_rates = dict(DEFAULT_STYLE_RATES)
    style_rates.update(studio.get("style_rates") or {})
    studio["style_rates"] = {k: int(style_rates.get(k, DEFAULT_STYLE_RATES[k])) for k in ALL_STYLES}
    return studio

async def seed_studios():
    for s in DEFAULT_STUDIOS:
        payload = {**s, "service_rates": DEFAULT_SERVICE_RATES, "style_rates": DEFAULT_STYLE_RATES}
        await db.studios.update_one({"studio_id": s["studio_id"]}, {"$setOnInsert": payload}, upsert=True)
        # ensure existing docs also have service_rates & style_rates
        await db.studios.update_one(
            {"studio_id": s["studio_id"], "service_rates": {"$exists": False}},
            {"$set": {"service_rates": DEFAULT_SERVICE_RATES}}
        )
        await db.studios.update_one(
            {"studio_id": s["studio_id"], "style_rates": {"$exists": False}},
            {"$set": {"style_rates": DEFAULT_STYLE_RATES}}
        )

@api_router.get("/studios")
async def list_studios():
    items = await db.studios.find({}, {"_id": 0}).to_list(100)
    return [with_default_rates(s) for s in items]

@api_router.get("/studios/{studio_id}")
async def get_studio(studio_id: str):
    s = await db.studios.find_one({"studio_id": studio_id}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Studio not found")
    return with_default_rates(s)

@api_router.post("/studios")
async def create_studio(body: StudioIn, user=Depends(require_role("owner"))):
    s = body.model_dump()
    s["studio_id"] = f"studio-{uuid.uuid4().hex[:6]}"
    s["service_rates"] = dict(DEFAULT_SERVICE_RATES)
    s["style_rates"] = dict(DEFAULT_STYLE_RATES)
    await db.studios.insert_one(s)
    s.pop("_id", None)
    return s

@api_router.patch("/studios/{studio_id}")
async def update_studio(studio_id: str, body: dict, user=Depends(require_role("owner"))):
    fields = {k: body[k] for k in ("name", "location", "description", "image_url", "md_name", "md_phone") if k in body}
    if "service_rates" in body and isinstance(body["service_rates"], dict):
        current = await db.studios.find_one({"studio_id": studio_id}, {"_id": 0, "service_rates": 1})
        if not current:
            raise HTTPException(404, "Studio not found")
        merged = dict(DEFAULT_SERVICE_RATES)
        merged.update(current.get("service_rates") or {})
        for k, v in body["service_rates"].items():
            if k in SERVICE_IDS:
                try:
                    n = int(v)
                    if n < 0:
                        raise ValueError()
                    merged[k] = n
                except (TypeError, ValueError):
                    raise HTTPException(400, f"Invalid rate for {k}")
        fields["service_rates"] = merged
    if "style_rates" in body and isinstance(body["style_rates"], dict):
        current = await db.studios.find_one({"studio_id": studio_id}, {"_id": 0, "style_rates": 1})
        if not current:
            raise HTTPException(404, "Studio not found")
        merged = dict(DEFAULT_STYLE_RATES)
        merged.update(current.get("style_rates") or {})
        for k, v in body["style_rates"].items():
            if k in ALL_STYLES:
                try:
                    n = int(v)
                    if n < 0:
                        raise ValueError()
                    merged[k] = n
                except (TypeError, ValueError):
                    raise HTTPException(400, f"Invalid rate for {k}")
        fields["style_rates"] = merged
    if not fields:
        raise HTTPException(400, "Nothing to update")
    res = await db.studios.update_one({"studio_id": studio_id}, {"$set": fields})
    if res.matched_count == 0:
        raise HTTPException(404, "Studio not found")
    return {"ok": True}

@api_router.delete("/studios/{studio_id}")
async def delete_studio(studio_id: str, user=Depends(require_role("owner"))):
    linked = await db.projects.count_documents({"studio_id": studio_id})
    if linked > 0:
        raise HTTPException(400, f"Cannot delete: {linked} project(s) still linked to this studio")
    # cascade slots + staff assignments
    await db.studio_slots.delete_many({"studio_id": studio_id})
    await db.users.update_many({"studio_id": studio_id}, {"$set": {"studio_id": None}})
    res = await db.studios.delete_one({"studio_id": studio_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Studio not found")
    return {"ok": True}

@api_router.get("/users")
async def list_users(role: Optional[str] = None, user=Depends(require_role("owner"))):
    q = {}
    if role:
        q["role"] = role
    items = await db.users.find(q, {"_id": 0}).to_list(500)
    # Enrich artists with their studio activity (which studios they've had projects in)
    if role == "artist" or role is None:
        for u in items:
            if u.get("role") == "artist":
                studios_used = await db.projects.distinct("studio_id", {"artist_user_id": u["user_id"]})
                u["studios_used"] = studios_used
                u["project_count"] = await db.projects.count_documents({"artist_user_id": u["user_id"]})
    return items

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, owner=Depends(require_role("owner"))):
    target = await db.users.find_one({"user_id": user_id})
    if not target:
        raise HTTPException(404, "User not found")
    if target.get("email", "").lower() == OWNER_EMAIL.lower():
        raise HTTPException(400, "Cannot delete the owner account")
    if target.get("role") == "artist":
        linked = await db.projects.count_documents({"artist_user_id": user_id})
        if linked > 0:
            raise HTTPException(400, f"Cannot delete: {linked} project(s) still linked to this artist")
    await db.user_sessions.delete_many({"user_id": user_id})
    await db.users.delete_one({"user_id": user_id})
    return {"ok": True}

@api_router.post("/staff")
async def create_staff(body: StaffCreate, owner=Depends(require_role("owner"))):
    """Pre-provision a staff user. They will be able to log in with Google using this email
    and land straight in their assigned studio (no manual promotion needed)."""
    email = body.email.lower().strip()
    if body.studio_id:
        studio = await db.studios.find_one({"studio_id": body.studio_id})
        if not studio:
            raise HTTPException(400, "Studio not found")
    existing = await db.users.find_one({"email": email})
    if existing:
        # If already exists, just upgrade role + studio
        await db.users.update_one(
            {"user_id": existing["user_id"]},
            {"$set": {"role": "staff", "studio_id": body.studio_id, "name": body.name,
                      "updated_at": datetime.now(timezone.utc).isoformat()}}
        )
        return {"ok": True, "user_id": existing["user_id"], "existing": True}
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    await db.users.insert_one({
        "user_id": user_id, "email": email, "name": body.name, "picture": "",
        "role": "staff", "studio_id": body.studio_id,
        "invited": True, "created_at": datetime.now(timezone.utc).isoformat(),
    })
    # Send invite email (fire-and-forget)
    studio_name = studio["name"] if body.studio_id else "Vedo Industries"
    sign_in_url = f"https://vedo-studio-manager.preview.emergentagent.com/"
    emails.fire(emails.staff_invite(email, body.name, studio_name, sign_in_url))
    return {"ok": True, "user_id": user_id, "existing": False}

@api_router.patch("/users/{user_id}/role")
async def update_role(user_id: str, body: dict, user=Depends(require_role("owner"))):
    new_role = body.get("role")
    if new_role not in ("artist", "staff", "owner"):
        raise HTTPException(400, "invalid role")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": new_role}})
    return {"ok": True}

# ----------------- Projects -----------------
STATUS_FLOW = ["applied", "payment_pending", "in_progress", "mixing", "mastering", "review", "final_payment_pending", "delivered"]

@api_router.post("/projects/walk-in")
async def create_walkin_project(body: WalkinCreate, user=Depends(require_role("staff", "owner"))):
    """Create a project for an artist who walked into the studio offline (no login)."""
    studio_id = user.get("studio_id")
    if not studio_id:
        raise HTTPException(400, "You are not assigned to a studio. Ask the owner to assign one.")
    project_id = f"proj_{uuid.uuid4().hex[:10]}"
    now = datetime.now(timezone.utc).isoformat()
    total_paise = int(body.quoted_amount) * 100
    paid_paise = int(body.amount_paid or 0) * 100
    status = "delivered" if paid_paise >= total_paise and total_paise > 0 else ("in_progress" if paid_paise >= total_paise // 2 else "payment_pending")
    doc = {
        "project_id": project_id,
        "artist_user_id": f"walkin_{uuid.uuid4().hex[:10]}",
        "artist_name": body.artist_name,
        "artist_email": body.artist_email or "",
        "artist_phone": body.artist_phone or "",
        "title": body.title,
        "genre": body.genre or "",
        "service": body.service,
        "style": (body.style or "").strip(),
        "studio_id": studio_id,
        "session_date": body.session_date,
        "notes": body.notes,
        "reference_url": None,
        "quoted_amount_paise": total_paise,
        "paid_paise": paid_paise,
        "status": status,
        "assigned_staff": user["user_id"] if user["role"] == "staff" else None,
        "walk_in": True,
        "created_at": now,
        "updated_at": now,
        "history": [{"status": status, "at": now, "by": user["user_id"], "note": f"Walk-in intake by {user['name']}"}],
    }
    await db.projects.insert_one(doc)
    # log cash payment(s) if collected
    if paid_paise > 0:
        await db.payments.insert_one({
            "order_id": f"cash_{uuid.uuid4().hex[:10]}",
            "project_id": project_id,
            "phase": "cash" if paid_paise < total_paise else "final",
            "amount_paise": paid_paise,
            "status": "paid",
            "user_id": doc["artist_user_id"],
            "payment_method": "cash",
            "created_at": now,
            "paid_at": now,
        })
    # notify owner
    studio = await db.studios.find_one({"studio_id": studio_id}, {"_id": 0}) or {}
    emails.fire(emails.owner_notify(
        f"Walk-in intake: {body.title}",
        f"<p><b>{user['name']}</b> ({studio.get('name', studio_id)}) intake'd walk-in artist <b>{body.artist_name}</b>"
        + (f" ({body.artist_email})" if body.artist_email else "") + ".</p>"
        f"<p>Service: <b>{body.service}</b> · Quote: <b>Rs. {body.quoted_amount:,}</b> · Cash collected: <b>Rs. {(body.amount_paid or 0):,}</b></p>",
        cta_url="https://vedo-studio-manager.preview.emergentagent.com/admin/projects", cta_label="Review in admin",
    ))
    doc.pop("_id", None)
    return doc

@api_router.post("/projects")
async def create_project(body: ProjectCreate, user=Depends(get_current_user)):
    project_id = f"proj_{uuid.uuid4().hex[:10]}"
    now = datetime.now(timezone.utc).isoformat()
    total_paise = int(body.quoted_amount) * 100
    # If artist is booking a specific slot, verify + reserve it
    booked_slot = None
    if body.slot_id:
        slot = await db.studio_slots.find_one({"slot_id": body.slot_id, "studio_id": body.studio_id})
        if not slot:
            raise HTTPException(400, "Slot not found for this studio")
        if slot.get("status") != "available":
            raise HTTPException(400, "Slot is no longer available")
        booked_slot = slot
    doc = {
        "project_id": project_id,
        "artist_user_id": user["user_id"],
        "artist_name": user["name"],
        "artist_email": user["email"],
        "artist_phone": (body.artist_phone or "").strip(),
        "style": (body.style or "").strip(),
        "title": body.title,
        "genre": body.genre,
        "service": body.service,
        "studio_id": body.studio_id,
        "session_date": body.session_date,
        "notes": body.notes,
        "reference_url": body.reference_url,
        "quoted_amount_paise": total_paise,
        "paid_paise": 0,
        "status": "payment_pending",
        "assigned_staff": None,
        "deliverable_path": None,
        "deliverable_filename": None,
        "slot_id": body.slot_id,
        "created_at": now,
        "updated_at": now,
        "history": [{"status": "applied", "at": now, "by": user["user_id"], "note": "Application submitted"}],
    }
    await db.projects.insert_one(doc)
    if booked_slot:
        await db.studio_slots.update_one(
            {"slot_id": booked_slot["slot_id"]},
            {"$set": {"status": "booked", "project_id": project_id, "notes": (booked_slot.get("notes") or "") + f" · booked by {user['name']}"}}
        )
    # Emails: notify artist + owner
    studio = await db.studios.find_one({"studio_id": body.studio_id}, {"_id": 0}) or {}
    dashboard_url = "https://vedo-studio-manager.preview.emergentagent.com/dashboard"
    emails.fire(emails.application_received(user["email"], user["name"], body.title, body.service, studio.get("name", body.studio_id), dashboard_url, body.quoted_amount))
    emails.fire(emails.owner_notify(
        f"New application: {body.title}",
        f"<p><b>{user['name']}</b> ({user['email']}) applied for <b>{body.service}</b> at <b>{studio.get('name', body.studio_id)}</b>.</p>"
        f"<p>Quote: <b>Rs. {body.quoted_amount:,}</b></p>",
        cta_url="https://vedo-studio-manager.preview.emergentagent.com/admin/projects", cta_label="Review in admin",
    ))
    doc.pop("_id", None)
    return doc

@api_router.get("/projects")
async def list_projects(user=Depends(get_current_user)):
    role = user["role"]
    if role == "owner":
        q = {}
    elif role == "staff":
        # Studio login: see everything in their studio. If not assigned to a studio, see nothing.
        if not user.get("studio_id"):
            return []
        q = {"studio_id": user["studio_id"]}
    else:
        q = {"artist_user_id": user["user_id"]}
    items = await db.projects.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    return items

@api_router.get("/projects/{project_id}")
async def get_project(project_id: str, user=Depends(get_current_user)):
    p = await db.projects.find_one({"project_id": project_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Not found")
    ensure_access(user, p)
    return p

@api_router.patch("/projects/{project_id}/status")
async def update_status(project_id: str, body: ProjectStatusUpdate, user=Depends(require_role("owner", "staff"))):
    p = await db.projects.find_one({"project_id": project_id})
    if not p:
        raise HTTPException(404, "Not found")
    ensure_access(user, p)
    if body.status not in STATUS_FLOW:
        raise HTTPException(400, "Invalid status")
    now = datetime.now(timezone.utc).isoformat()
    await db.projects.update_one(
        {"project_id": project_id},
        {"$set": {"status": body.status, "updated_at": now},
         "$push": {"history": {"status": body.status, "at": now, "by": user["user_id"], "note": body.note or ""}}}
    )
    return {"ok": True}

@api_router.patch("/users/{user_id}/studio")
async def assign_user_studio(user_id: str, body: dict, owner=Depends(require_role("owner"))):
    """Assign a staff user to a studio (studio login). Pass studio_id or null to unassign."""
    target = await db.users.find_one({"user_id": user_id})
    if not target:
        raise HTTPException(404, "User not found")
    if target.get("role") != "staff":
        raise HTTPException(400, "Studio can only be assigned to staff users")
    studio_id = body.get("studio_id")
    if studio_id:
        studio = await db.studios.find_one({"studio_id": studio_id})
        if not studio:
            raise HTTPException(400, "Studio not found")
    await db.users.update_one({"user_id": user_id}, {"$set": {"studio_id": studio_id}})
    return {"ok": True}

# ----------------- Payments (Manual UPI) -----------------
@api_router.get("/payments/config")
async def payments_config():
    return {"upi_id": UPI_ID, "upi_name": UPI_NAME, "method": "upi_manual"}

class PaymentSubmit(BaseModel):
    phase: Literal["initial", "final", "full"]
    utr: str  # UPI transaction reference
    note: Optional[str] = None

@api_router.post("/payments/{project_id}/submit")
async def submit_payment(project_id: str, body: PaymentSubmit, user=Depends(get_current_user)):
    p = await db.projects.find_one({"project_id": project_id})
    if not p:
        raise HTTPException(404, "Project not found")
    if user["role"] == "artist" and p["artist_user_id"] != user["user_id"]:
        raise HTTPException(403, "Forbidden")
    total = p["quoted_amount_paise"]
    already = p.get("paid_paise", 0)
    if body.phase == "initial":
        amount = total // 2
    elif body.phase == "final":
        amount = total - already
    else:  # full
        amount = total - already
    if amount <= 0:
        raise HTTPException(400, "Already fully paid")
    now = datetime.now(timezone.utc).isoformat()
    doc = {
        "order_id": f"upi_{uuid.uuid4().hex[:12]}",
        "project_id": project_id,
        "phase": body.phase,
        "amount_paise": amount,
        "status": "pending_confirmation",
        "user_id": user["user_id"],
        "payment_method": "upi",
        "utr": body.utr.strip(),
        "note": body.note or "",
        "submitted_by_name": user["name"],
        "created_at": now,
    }
    await db.payments.insert_one(doc)
    # notify owner + studio staff
    emails.fire(emails.owner_notify(
        f"Payment awaiting confirmation: {p.get('title','-')}",
        f"<p><b>{user['name']}</b> submitted a UPI payment of <b>Rs. {amount//100:,}</b> ({body.phase}) for <b>{p.get('title','-')}</b>.</p>"
        f"<p>UTR: <b>{body.utr}</b></p>",
        cta_url=f"https://vedo-studio-manager.preview.emergentagent.com/project/{project_id}", cta_label="Confirm payment",
    ))
    doc.pop("_id", None)
    return doc

@api_router.get("/payments/pending")
async def list_pending_payments(user=Depends(require_role("owner", "staff"))):
    q = {"status": "pending_confirmation"}
    items = await db.payments.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    # filter by studio for staff
    if user["role"] == "staff":
        studio_id = user.get("studio_id")
        if not studio_id:
            return []
        pids = list({i["project_id"] for i in items})
        studio_projects = await db.projects.find({"project_id": {"$in": pids}, "studio_id": studio_id}, {"_id": 0, "project_id": 1, "title": 1, "artist_name": 1, "studio_id": 1}).to_list(500)
        allowed = {p["project_id"]: p for p in studio_projects}
        items = [i for i in items if i["project_id"] in allowed]
        for i in items:
            i["project_title"] = allowed[i["project_id"]].get("title", "-")
            i["artist_name"] = allowed[i["project_id"]].get("artist_name", "-")
        return items
    # enrich for owner
    pids = list({i["project_id"] for i in items})
    projects = await db.projects.find({"project_id": {"$in": pids}}, {"_id": 0, "project_id": 1, "title": 1, "artist_name": 1, "studio_id": 1}).to_list(500)
    pmap = {p["project_id"]: p for p in projects}
    for i in items:
        i["project_title"] = pmap.get(i["project_id"], {}).get("title", "-")
        i["artist_name"] = pmap.get(i["project_id"], {}).get("artist_name", "-")
    return items

@api_router.patch("/payments/{order_id}/confirm")
async def confirm_payment(order_id: str, user=Depends(require_role("owner", "staff"))):
    pay = await db.payments.find_one({"order_id": order_id})
    if not pay:
        raise HTTPException(404, "Payment not found")
    if pay.get("status") == "paid":
        return {"ok": True, "already": True}
    project = await db.projects.find_one({"project_id": pay["project_id"]})
    if not project:
        raise HTTPException(404, "Project not found")
    # staff can only confirm for their own studio
    if user["role"] == "staff" and project.get("studio_id") != user.get("studio_id"):
        raise HTTPException(403, "Not your studio")
    now = datetime.now(timezone.utc).isoformat()
    await db.payments.update_one({"order_id": order_id}, {"$set": {"status": "paid", "paid_at": now, "confirmed_by": user["user_id"], "confirmed_by_name": user["name"]}})
    new_paid = project.get("paid_paise", 0) + pay["amount_paise"]
    new_status = project["status"]
    if pay["phase"] == "initial":
        new_status = "in_progress"
    elif pay["phase"] == "final" or pay["phase"] == "full":
        new_status = "delivered" if new_paid >= project.get("quoted_amount_paise", 0) else project["status"]
    await db.projects.update_one(
        {"project_id": pay["project_id"]},
        {"$set": {"paid_paise": new_paid, "status": new_status, "updated_at": now},
         "$push": {"history": {"status": new_status, "at": now, "by": user["user_id"], "note": f"UPI payment confirmed ({pay['phase']}) · UTR {pay.get('utr','-')}"}}}
    )
    emails.fire(emails.payment_received(
        project.get("artist_email", ""), project.get("artist_name", "Artist"), project.get("title", "your project"),
        pay["phase"], pay["amount_paise"] // 100,
        f"https://vedo-studio-manager.preview.emergentagent.com/project/{pay['project_id']}",
    ))
    return {"ok": True, "status": new_status}

@api_router.get("/projects/{project_id}/payments")
async def list_project_payments(project_id: str, user=Depends(get_current_user)):
    p = await db.projects.find_one({"project_id": project_id})
    if not p:
        raise HTTPException(404, "Project not found")
    ensure_access(user, p)
    items = await db.payments.find({"project_id": project_id}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return items

@api_router.delete("/payments/{order_id}")
async def reject_payment(order_id: str, user=Depends(require_role("owner", "staff"))):
    pay = await db.payments.find_one({"order_id": order_id})
    if not pay:
        raise HTTPException(404, "Payment not found")
    project = await db.projects.find_one({"project_id": pay["project_id"]})
    if user["role"] == "staff":
        # Staff cannot touch a confirmed/paid payment and can only manage payments in their studio
        if pay.get("status") == "paid":
            raise HTTPException(400, "Only the owner can delete a confirmed payment")
        if (project or {}).get("studio_id") != user.get("studio_id"):
            raise HTTPException(403, "Not your studio")
    # If the payment was confirmed, roll back its amount from the project ledger
    if pay.get("status") == "paid" and project:
        new_paid = max(0, int(project.get("paid_paise", 0)) - int(pay.get("amount_paise", 0)))
        now = datetime.now(timezone.utc).isoformat()
        await db.projects.update_one(
            {"project_id": project["project_id"]},
            {"$set": {"paid_paise": new_paid, "updated_at": now},
             "$push": {"history": {"status": project.get("status"), "at": now, "by": user["user_id"], "note": f"Payment {order_id} deleted (rollback Rs. {int(pay.get('amount_paise', 0)) // 100:,})"}}}
        )
    await db.payments.delete_one({"order_id": order_id})
    return {"ok": True}

@api_router.delete("/projects/{project_id}")
async def delete_project(project_id: str, owner=Depends(require_role("owner"))):
    p = await db.projects.find_one({"project_id": project_id})
    if not p:
        raise HTTPException(404, "Project not found")
    # cascade related data (keep payments for audit trail)
    await db.messages.delete_many({"project_id": project_id})
    if p.get("slot_id"):
        await db.studio_slots.update_one({"slot_id": p["slot_id"]}, {"$set": {"status": "available", "project_id": None}})
    await db.projects.delete_one({"project_id": project_id})
    return {"ok": True}

@api_router.get("/projects/{project_id}/invoice")
async def get_invoice(project_id: str, phase: str = Query("initial"), user=Depends(get_current_user)):
    p = await db.projects.find_one({"project_id": project_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Project not found")
    ensure_access(user, p)
    if phase not in ("initial", "final"):
        raise HTTPException(400, "Invalid phase")
    payment = await db.payments.find_one({"project_id": project_id, "phase": phase, "status": "paid"}, {"_id": 0})
    if not payment:
        raise HTTPException(404, "No paid invoice for that phase")
    pdf = render_invoice(p, payment)
    filename = f"vedo-invoice-{project_id[:10]}-{phase}.pdf"
    return Response(content=pdf, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{filename}"'})

# ----------------- Deliverables (WAV upload + stream) -----------------
@api_router.post("/projects/{project_id}/deliverable")
async def upload_deliverable(project_id: str, file: UploadFile = File(...), user=Depends(require_role("owner", "staff"))):
    p = await db.projects.find_one({"project_id": project_id})
    if not p:
        raise HTTPException(404, "Not found")
    ensure_access(user, p)
    ext = (file.filename or "file.wav").rsplit(".", 1)[-1].lower()
    # Accept every common music container / codec
    AUDIO_EXTS = {
        "wav", "wave", "mp3", "flac", "aiff", "aif", "aifc",
        "ogg", "oga", "opus", "m4a", "mp4", "aac", "alac",
        "wma", "wv", "ape", "mka", "amr", "dsd", "dsf", "dff",
        "mid", "midi", "caf", "au", "snd", "ra", "rm", "8svx",
    }
    if ext not in AUDIO_EXTS and not (file.content_type or "").startswith("audio/"):
        raise HTTPException(400, "Only audio files are allowed")
    path = f"{APP_NAME}/deliverables/{project_id}/{uuid.uuid4().hex}.{ext}"
    data = await file.read()
    result = put_object(path, data, file.content_type or "audio/wav")
    now = datetime.now(timezone.utc).isoformat()
    await db.projects.update_one(
        {"project_id": project_id},
        {"$set": {
            "deliverable_path": result["path"],
            "deliverable_filename": file.filename,
            "deliverable_size": result.get("size"),
            "deliverable_content_type": file.content_type or "audio/wav",
            "status": "review" if p["status"] not in ("delivered",) else p["status"],
            "updated_at": now
        },
         "$push": {"history": {"status": "review", "at": now, "by": user["user_id"], "note": f"Deliverable uploaded: {file.filename}"}}}
    )
    return {"ok": True, "path": result["path"]}

@api_router.get("/projects/{project_id}/stream")
async def stream_deliverable(project_id: str, user=Depends(get_current_user)):
    p = await db.projects.find_one({"project_id": project_id})
    if not p:
        raise HTTPException(404, "Not found")
    ensure_access(user, p)
    if not p.get("deliverable_path"):
        raise HTTPException(404, "No deliverable yet")
    # Artists can preview but not download until fully paid
    content, ctype = get_object(p["deliverable_path"])
    fully_paid = p.get("paid_paise", 0) >= p.get("quoted_amount_paise", 0)
    if user["role"] == "artist" and not fully_paid:
        headers = {"Content-Disposition": "inline", "X-Preview-Only": "true"}
    else:
        headers = {"Content-Disposition": f'attachment; filename="{p.get("deliverable_filename","deliverable.wav")}"'}
    return Response(content=content, media_type=ctype, headers=headers)

# ----------------- Messages -----------------
@api_router.post("/messages")
async def post_message(body: MessageCreate, user=Depends(get_current_user)):
    p = await db.projects.find_one({"project_id": body.project_id})
    if not p:
        raise HTTPException(404, "Project not found")
    ensure_access(user, p)
    msg = {
        "message_id": f"msg_{uuid.uuid4().hex[:10]}",
        "project_id": body.project_id,
        "user_id": user["user_id"],
        "user_name": user["name"],
        "role": user["role"],
        "text": body.text,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.messages.insert_one(msg)
    msg.pop("_id", None)
    return msg

@api_router.get("/messages/{project_id}")
async def list_messages(project_id: str, user=Depends(get_current_user)):
    p = await db.projects.find_one({"project_id": project_id})
    if not p:
        raise HTTPException(404, "Not found")
    ensure_access(user, p)
    items = await db.messages.find({"project_id": project_id}, {"_id": 0}).sort("created_at", 1).to_list(1000)
    return items

# ----------------- Payments listing (owner) -----------------
@api_router.get("/payments")
async def list_payments(user=Depends(require_role("owner"))):
    items = await db.payments.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    pids = list({p["project_id"] for p in items if p.get("project_id")})
    projects = await db.projects.find({"project_id": {"$in": pids}}, {"_id": 0, "project_id": 1, "title": 1, "artist_name": 1, "artist_email": 1}).to_list(1000)
    pmap = {p["project_id"]: p for p in projects}
    for it in items:
        proj = pmap.get(it.get("project_id"), {})
        it["project_title"] = proj.get("title", "—")
        it["artist_name"] = proj.get("artist_name", "—")
        it["artist_email"] = proj.get("artist_email", "—")
    return items

# ----------------- Portfolio (public "Work" section) -----------------
@api_router.get("/portfolio")
async def list_portfolio():
    # Sort by explicit `order` (ascending) first; items without an order fall back to newest first
    items = await db.portfolio.find({}, {"_id": 0}).to_list(500)
    items.sort(key=lambda it: (it.get("order") if isinstance(it.get("order"), (int, float)) else 10**9, it.get("created_at") or ""), reverse=False)
    # Newest-first for the fallback bucket: reverse those with default order sentinel
    ordered = [it for it in items if isinstance(it.get("order"), (int, float))]
    unordered = [it for it in items if not isinstance(it.get("order"), (int, float))]
    unordered.sort(key=lambda it: it.get("created_at") or "", reverse=True)
    return ordered + unordered

@api_router.patch("/portfolio/reorder")
async def reorder_portfolio(body: dict, owner=Depends(require_role("owner"))):
    ids = body.get("item_ids") or []
    if not isinstance(ids, list) or not all(isinstance(x, str) for x in ids):
        raise HTTPException(400, "item_ids must be a list of strings")
    now = datetime.now(timezone.utc).isoformat()
    for idx, item_id in enumerate(ids):
        await db.portfolio.update_one({"item_id": item_id}, {"$set": {"order": idx, "updated_at": now}})
    return {"ok": True, "count": len(ids)}

@api_router.post("/portfolio")
async def create_portfolio_item(body: PortfolioIn, owner=Depends(require_role("owner"))):
    item = body.model_dump()
    item["item_id"] = f"work_{uuid.uuid4().hex[:8]}"
    item["created_at"] = datetime.now(timezone.utc).isoformat()
    await db.portfolio.insert_one(item)
    item.pop("_id", None)
    return item

@api_router.patch("/portfolio/{item_id}")
async def update_portfolio_item(item_id: str, body: dict, owner=Depends(require_role("owner"))):
    allowed = ("artist_name", "genre", "year", "image_url", "song_links", "description")
    updates = {}
    for k in allowed:
        if k in body:
            if k == "song_links" and isinstance(body[k], list):
                cleaned = []
                for link in body[k]:
                    if isinstance(link, dict) and (link.get("url") or "").strip():
                        cleaned.append({
                            "label": (link.get("label") or "").strip() or None,
                            "url": link["url"].strip(),
                        })
                updates[k] = cleaned
            elif k == "year":
                updates[k] = int(body[k]) if body[k] not in (None, "") else None
            else:
                updates[k] = body[k]
    if not updates:
        raise HTTPException(400, "Nothing to update")
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.portfolio.update_one({"item_id": item_id}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    doc = await db.portfolio.find_one({"item_id": item_id}, {"_id": 0})
    return doc

@api_router.delete("/portfolio/{item_id}")
async def delete_portfolio_item(item_id: str, owner=Depends(require_role("owner"))):
    res = await db.portfolio.delete_one({"item_id": item_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}

# ----------------- Prospects (public lead capture) -----------------
@api_router.post("/prospects")
async def create_prospect(body: ProspectIn):
    doc = body.model_dump()
    doc["prospect_id"] = f"lead_{uuid.uuid4().hex[:10]}"
    doc["contacted"] = False
    doc["notes"] = ""
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    await db.prospects.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.get("/prospects")
async def list_prospects(owner=Depends(require_role("owner"))):
    items = await db.prospects.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return items

@api_router.patch("/prospects/{prospect_id}")
async def update_prospect(prospect_id: str, body: dict, owner=Depends(require_role("owner"))):
    fields = {k: body[k] for k in ("contacted", "notes") if k in body}
    if not fields:
        raise HTTPException(400, "Nothing to update")
    res = await db.prospects.update_one({"prospect_id": prospect_id}, {"$set": fields})
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}

@api_router.delete("/prospects/{prospect_id}")
async def delete_prospect(prospect_id: str, owner=Depends(require_role("owner"))):
    res = await db.prospects.delete_one({"prospect_id": prospect_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}

# ----------------- Studio slots -----------------
def _can_manage_studio(user, studio_id: str) -> bool:
    if user["role"] == "owner":
        return True
    if user["role"] == "staff" and user.get("studio_id") == studio_id:
        return True
    return False

VALID_SLOT_STATUS = {"available", "booked", "blocked"}

@api_router.get("/studios/{studio_id}/slots")
async def list_slots(studio_id: str, from_date: Optional[str] = Query(None, alias="from"), to_date: Optional[str] = Query(None, alias="to")):
    q = {"studio_id": studio_id}
    date_q = {}
    if from_date:
        date_q["$gte"] = from_date
    if to_date:
        date_q["$lte"] = to_date
    if date_q:
        q["date"] = date_q
    items = await db.studio_slots.find(q, {"_id": 0}).sort([("date", 1), ("start_time", 1)]).to_list(1000)
    return items

@api_router.post("/studios/{studio_id}/slots")
async def create_slot(studio_id: str, body: SlotIn, user=Depends(get_current_user)):
    if not _can_manage_studio(user, studio_id):
        raise HTTPException(403, "Forbidden")
    studio = await db.studios.find_one({"studio_id": studio_id})
    if not studio:
        raise HTTPException(404, "Studio not found")
    if body.status not in VALID_SLOT_STATUS:
        raise HTTPException(400, "Invalid status")
    doc = body.model_dump()
    doc["slot_id"] = f"slot_{uuid.uuid4().hex[:10]}"
    doc["studio_id"] = studio_id
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    doc["created_by"] = user["user_id"]
    await db.studio_slots.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.patch("/studios/{studio_id}/slots/{slot_id}")
async def update_slot(studio_id: str, slot_id: str, body: dict, user=Depends(get_current_user)):
    if not _can_manage_studio(user, studio_id):
        raise HTTPException(403, "Forbidden")
    fields = {k: body[k] for k in ("date", "start_time", "end_time", "status", "notes") if k in body}
    if not fields:
        raise HTTPException(400, "Nothing to update")
    if "status" in fields and fields["status"] not in VALID_SLOT_STATUS:
        raise HTTPException(400, "Invalid status")
    res = await db.studio_slots.update_one({"slot_id": slot_id, "studio_id": studio_id}, {"$set": fields})
    if res.matched_count == 0:
        raise HTTPException(404, "Slot not found")
    return {"ok": True}

@api_router.delete("/studios/{studio_id}/slots/{slot_id}")
async def delete_slot(studio_id: str, slot_id: str, user=Depends(get_current_user)):
    if not _can_manage_studio(user, studio_id):
        raise HTTPException(403, "Forbidden")
    res = await db.studio_slots.delete_one({"slot_id": slot_id, "studio_id": studio_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Slot not found")
    return {"ok": True}

# ----------------- Owner Stats -----------------
@api_router.get("/stats/owner")
async def owner_stats(user=Depends(require_role("owner"))):
    total_projects = await db.projects.count_documents({})
    active = await db.projects.count_documents({"status": {"$nin": ["delivered", "cancelled"]}})
    delivered = await db.projects.count_documents({"status": "delivered"})
    artists = await db.users.count_documents({"role": "artist"})
    staff = await db.users.count_documents({"role": "staff"})
    # revenue
    pipeline = [{"$match": {"status": "paid"}}, {"$group": {"_id": None, "total": {"$sum": "$amount_paise"}}}]
    agg = await db.payments.aggregate(pipeline).to_list(1)
    revenue_paise = agg[0]["total"] if agg else 0
    return {
        "total_projects": total_projects,
        "active_projects": active,
        "delivered_projects": delivered,
        "total_artists": artists,
        "total_staff": staff,
        "revenue_inr": revenue_paise // 100,
    }

# ----------------- Root & startup -----------------
@api_router.get("/")
async def root():
    return {"message": "Vedo Industries API", "app": APP_NAME}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def on_startup():
    await seed_studios()
    try:
        init_storage()
        logger.info("Storage initialized")
    except Exception as e:
        logger.error(f"Storage init failed: {e}")

@app.on_event("shutdown")
async def on_shutdown():
    client_mongo.close()
