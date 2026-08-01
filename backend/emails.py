"""Emergent-managed Resend email integration for Vedo Industries Pvt Ltd.
Provides 4 fire-and-forget transactional emails: staff invite, application received,
deliverable ready, payment received."""
import os
import logging
import asyncio
from pathlib import Path
import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

logger = logging.getLogger("vedo.emails")

EMAIL_BASE_URL = "https://integrations.emergentagent.com"
EMAIL_KEY = os.environ.get("EMERGENT_EMAIL_KEY")
EMAIL_FROM_NAME = os.environ.get("EMAIL_FROM_NAME", "Vedo Industries")
OWNER_EMAIL = os.environ.get("OWNER_EMAIL", "")
logger.info(f"[emails] initialized · key_set={bool(EMAIL_KEY)} · from='{EMAIL_FROM_NAME}' · owner='{OWNER_EMAIL}'")


def _shell(title: str, preheader: str, body_html: str, cta_url: str = "", cta_label: str = "") -> str:
    cta = f'<a href="{cta_url}" style="display:inline-block;background:#E11D48;color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;font-family:Arial,sans-serif">{cta_label}</a>' if cta_url and cta_label else ""
    return f"""
<!doctype html><html><body style="margin:0;padding:0;background:#0A0A10;font-family:Arial,Helvetica,sans-serif;color:#e5e5e5">
<span style="display:none;font-size:0;line-height:0">{preheader}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A10;padding:24px 12px">
  <tr><td align="center">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#0F0F14;border:1px solid rgba(255,255,255,0.08);border-radius:12px;overflow:hidden">
      <tr><td style="padding:24px 32px;border-bottom:1px solid rgba(255,255,255,0.08)">
        <div style="font-family:Arial,sans-serif;font-weight:900;letter-spacing:0.06em;color:#fff;font-size:20px;text-transform:uppercase">Vedo <span style="color:#E11D48">Industries</span> <sub style="font-size:10px;letter-spacing:0.2em">Pvt Ltd</sub></div>
      </td></tr>
      <tr><td style="padding:36px 32px">
        <h1 style="margin:0 0 20px 0;color:#fff;font-size:28px;line-height:1.2;font-family:Arial,sans-serif">{title}</h1>
        <div style="color:#c1c1c8;font-size:15px;line-height:1.55">{body_html}</div>
        {'<div style="margin:32px 0 8px 0">' + cta + '</div>' if cta else ''}
      </td></tr>
      <tr><td style="padding:20px 32px;border-top:1px solid rgba(255,255,255,0.08);color:#71717A;font-size:12px">
        © Vedo Industries Pvt Ltd · You're receiving this because you interacted with our studio.
      </td></tr>
    </table>
  </td></tr>
</table></body></html>
"""


async def _send(to_email: str, subject: str, html: str):
    if not EMAIL_KEY or not to_email:
        logger.info(f"[email skipped] to={to_email} subject={subject}")
        return
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(
                f"{EMAIL_BASE_URL}/api/v1/email/send",
                headers={"X-Email-Key": EMAIL_KEY},
                json={"to": [to_email], "subject": subject, "html": html, "from_name": EMAIL_FROM_NAME},
            )
            if resp.status_code >= 400:
                logger.error(f"[email fail] {resp.status_code} to={to_email}: {resp.text[:200]}")
            else:
                logger.info(f"[email sent] to={to_email} subject={subject}")
    except Exception as e:
        logger.error(f"[email exc] to={to_email}: {e}")


def fire(coro):
    """Schedule an email without blocking the request handler."""
    try:
        asyncio.create_task(coro)
    except RuntimeError:
        # No running loop (e.g. sync context) — best-effort skip
        pass


# ---------- Templates ----------

def staff_invite(email: str, name: str, studio_name: str, sign_in_url: str):
    html = _shell(
        f"You're invited to {studio_name}",
        f"{name}, sign in with Google to access your studio",
        f"<p>Hi <b>{name}</b>,</p>"
        f"<p>You've been added as an engineer at <b>{studio_name}</b> on Vedo Industries. "
        f"Sign in with Google using <b>{email}</b> and you'll land straight in your studio's console — "
        f"projects, uploads, and slot management, all in one place.</p>"
        f"<p>Any questions? Just reply to this email.</p>",
        cta_url=sign_in_url, cta_label="Sign in to Vedo",
    )
    return _send(email, f"You've been added to {studio_name}", html)


def application_received(artist_email: str, artist_name: str, project_title: str, service: str, studio_name: str, dashboard_url: str, amount_inr: int):
    html = _shell(
        f"We got your application, {artist_name.split(' ')[0]}",
        f"{project_title} — {service} at {studio_name}",
        f"<p>Thanks for applying with Vedo Industries. Here's what we received:</p>"
        f"<table cellpadding='0' cellspacing='0' style='border-collapse:collapse;margin:16px 0'>"
        f"<tr><td style='padding:6px 20px 6px 0;color:#71717A;font-size:12px;text-transform:uppercase;letter-spacing:0.15em'>Project</td><td style='color:#fff;font-weight:600'>{project_title}</td></tr>"
        f"<tr><td style='padding:6px 20px 6px 0;color:#71717A;font-size:12px;text-transform:uppercase;letter-spacing:0.15em'>Service</td><td style='color:#fff'>{service}</td></tr>"
        f"<tr><td style='padding:6px 20px 6px 0;color:#71717A;font-size:12px;text-transform:uppercase;letter-spacing:0.15em'>Studio</td><td style='color:#fff'>{studio_name}</td></tr>"
        f"<tr><td style='padding:6px 20px 6px 0;color:#71717A;font-size:12px;text-transform:uppercase;letter-spacing:0.15em'>Total quote</td><td style='color:#fff;font-family:monospace'>Rs. {amount_inr:,}</td></tr>"
        f"</table>"
        f"<p>Next step: pay the 50% initial deposit to lock your slot. You can pay from the dashboard.</p>",
        cta_url=dashboard_url, cta_label="Open dashboard",
    )
    return _send(artist_email, f"Application received — {project_title}", html)


def deliverable_ready(artist_email: str, artist_name: str, project_title: str, dashboard_url: str):
    html = _shell(
        "Your track is ready to preview",
        f"{project_title} — first cut is up",
        f"<p>Hi <b>{artist_name.split(' ')[0]}</b>,</p>"
        f"<p>Your engineer has uploaded a cut of <b>{project_title}</b>. Head over to preview it in-app. "
        f"You can stream and leave feedback in the messages, and download the full WAV once the final 50% is paid.</p>",
        cta_url=dashboard_url, cta_label="Listen now",
    )
    return _send(artist_email, f"Preview ready — {project_title}", html)


def payment_received(artist_email: str, artist_name: str, project_title: str, phase: str, amount_inr: int, invoice_url: str):
    phase_label = "50% initial" if phase == "initial" else "50% final"
    html = _shell(
        f"Payment received — Rs. {amount_inr:,}",
        f"{phase_label} for {project_title}",
        f"<p>Hi <b>{artist_name.split(' ')[0]}</b>,</p>"
        f"<p>We've received your <b>{phase_label}</b> payment of <b>Rs. {amount_inr:,}</b> for <b>{project_title}</b>. "
        f"Your invoice is attached — you can also grab it any time from the project page.</p>",
        cta_url=invoice_url, cta_label="Download invoice",
    )
    return _send(artist_email, f"Payment received — {project_title}", html)


def owner_notify(subject: str, body_html: str, cta_url: str = "", cta_label: str = ""):
    if not OWNER_EMAIL:
        return _send("", subject, "")
    html = _shell(subject, subject, body_html, cta_url=cta_url, cta_label=cta_label)
    return _send(OWNER_EMAIL, subject, html)
