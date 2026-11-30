"""Text messages through Celcom Africa's bulk SMS API (https://celcomafrica.com/developers).

send() posts one message to one number and returns (ok, message_id, error). Messages are personalised,
so each number gets its own request; a few run at once.
"""

import asyncio
import logging

import httpx

from .config import get_settings

log = logging.getLogger("deon.sms")

# What Celcom's response codes mean, for messages shown in the admin.
CODES = {
    1001: "Invalid sender ID. Check CELCOM_SENDER_ID matches the one approved on your account.",
    1002: "Network not allowed.",
    1003: "Invalid mobile number.",
    1004: "Low SMS balance. Top up your Celcom account.",
    1005: "Internal error at Celcom. Try again.",
    1006: "Invalid credentials. Check CELCOM_API_KEY and CELCOM_PARTNER_ID.",
    1007: "Invalid credentials. Check CELCOM_API_KEY and CELCOM_PARTNER_ID.",
    1008: "No delivery report.",
    1009: "Unsupported data type.",
    1010: "Unsupported request type.",
    4090: "Internal error at Celcom. Try again shortly.",
    4091: "No partner ID set. Add CELCOM_PARTNER_ID.",
    4092: "No API key set. Add CELCOM_API_KEY.",
    4093: "Details not found. Check your Celcom credentials.",
}


def enabled() -> bool:
    s = get_settings()
    return s.sms_mock or s.sms_ready


def segments(text: str) -> int:
    """How many SMS a message is billed as (GSM text: 160 chars, or 153 each when split)."""
    n = len(text)
    return 1 if n <= 160 else -(-n // 153)


def _code(r: dict) -> int:
    # Celcom has spelled this key both ways over time.
    for k in ("response-code", "respose-code", "response_code"):
        if k in r:
            try:
                return int(r[k])
            except (TypeError, ValueError):
                return 0
    return 0


async def _send_one(client: httpx.AsyncClient, phone: str, message: str) -> tuple[bool, str, str]:
    s = get_settings()
    if s.sms_mock:
        log.info("SMS (mock) to %s: %s", phone, message)
        return True, "MOCK", ""
    try:
        res = await client.post(f"{s.celcom_base_url}/sendsms/", json={
            "apikey": s.celcom_api_key, "partnerID": s.celcom_partner_id, "shortcode": s.celcom_sender_id,
            "mobile": phone, "message": message, "pass_type": "plain",
        })
        data = res.json()
    except (httpx.HTTPError, ValueError) as e:
        log.warning("SMS to %s failed: %s", phone, e)
        return False, "", "Could not reach Celcom. Try again."
    items = data.get("responses") if isinstance(data, dict) else None
    r = items[0] if isinstance(items, list) and items and isinstance(items[0], dict) else (data if isinstance(data, dict) else {})
    code = _code(r)
    if code == 200:
        return True, str(r.get("messageid") or ""), ""
    err = CODES.get(code) or str(r.get("response-description") or r.get("description") or f"Celcom said no (code {code or res.status_code}).")
    log.warning("SMS to %s rejected: %s %s", phone, code, r)
    return False, "", err[:300]


async def send_many(items: list[tuple[str, str]]) -> list[tuple[bool, str, str]]:
    """items: [(phone, message)]. Returns results in the same order."""
    limit = asyncio.Semaphore(5)
    async with httpx.AsyncClient(timeout=20) as client:
        async def one(phone: str, message: str):
            async with limit:
                return await _send_one(client, phone, message)
        return await asyncio.gather(*(one(p, m) for p, m in items))


async def balance() -> str | None:
    """Remaining SMS credit as Celcom reports it, or None if it can't be read."""
    s = get_settings()
    if s.sms_mock or not s.sms_ready:
        return None
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            res = await client.post(f"{s.celcom_base_url}/getbalance/",
                                    json={"apikey": s.celcom_api_key, "partnerID": s.celcom_partner_id})
            data = res.json()
    except (httpx.HTTPError, ValueError):
        return None
    if isinstance(data, dict):
        for k in ("credit", "balance", "Credit"):
            if data.get(k) is not None:
                return str(data[k])
    return None
