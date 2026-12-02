"""Saathi voice assistant: understands what a senior says and acts on it.

How a message is handled:
1. Safety first: if the message sounds like an emergency ("I fell",
   "chest pain", "madad karo"), connected family and caregivers are alerted
   at once and the senior is told to call emergency services. This never
   depends on the AI service being available.
2. If an AI model is configured (OPENROUTER_API_KEY), it answers with the
   senior's own medicines and today's reminders as context, and can call
   tools: create a reminder, list reminders, list medicines, alert family.
3. If no AI model is configured, or it fails, a rule-based parser handles
   the core commands so the assistant still works.
"""
import json
import re
import time as time_module
from datetime import datetime, timedelta, timezone

from backend.models import MedicineManager, Message, Reminder, User, db

# --------------------------------------------------------------------------
# Language helpers
# --------------------------------------------------------------------------

DEVANAGARI = re.compile(r"[ऀ-ॿ]")


def is_hindi_script(text):
    return bool(DEVANAGARI.search(text or ""))


def _t(text, english, hindi):
    """Pick the Hindi reply when the user wrote in Devanagari."""
    return hindi if is_hindi_script(text) else english


# --------------------------------------------------------------------------
# Emergency detection
# --------------------------------------------------------------------------

EMERGENCY_PATTERNS = [
    # English
    r"\bi (have )?(fallen|fell)( down)?\b",
    r"\b(fallen|fell) down\b",
    r"\bcan'?t get up\b",
    r"\bcan ?not get up\b",
    r"\bchest pain\b",
    r"\bpain in my chest\b",
    r"\bheart attack\b",
    r"\bstroke\b",
    r"\bcan'?t breathe\b",
    r"\bcannot breathe\b",
    r"\b(trouble|difficulty) breathing\b",
    r"\bshort(ness)? of breath\b",
    r"\bi'?m bleeding\b",
    r"\bbleeding (a lot|badly|heavily)\b",
    r"\bunconscious\b",
    r"\bfainted\b",
    r"\bemergency\b",
    r"\bhelp me\b",
    r"\bcall (an )?ambulance\b",
    r"\bneed (an )?ambulance\b",
    r"\bneed (a |an )?(hospital|doctor) (right )?(now|urgently|immediately|quickly)\b",
    r"\bsomeone help\b",
    # Hindi (romanised)
    r"\bmadad karo\b",
    r"\bbachao\b",
    r"\bgir gay[ae]\b",
    r"\bgir gayi\b",
    r"\bseene (mein|me) dard\b",
    r"\bsaans nahi\b",
    # Hindi (Devanagari)
    "मदद करो",
    "बचाओ",
    "गिर गया",
    "गिर गई",
    "सीने में दर्द",
    "छाती में दर्द",
    "सांस नहीं",
    "साँस नहीं",
    "एम्बुलेंस",
]
_EMERGENCY_RE = re.compile("|".join(EMERGENCY_PATTERNS), re.IGNORECASE)

# Phrases that mention an emergency word without being one
_NOT_EMERGENCY_RE = re.compile(
    r"\b(what (is|are)|how (do|to|does)|tell me about|explain|meaning of|"
    r"what to do (if|in case|when)|emergency (number|contact|button|feature|services?))\b",
    re.IGNORECASE,
)


def detect_emergency(text):
    if not text:
        return False
    if not _EMERGENCY_RE.search(text):
        return False
    return not _NOT_EMERGENCY_RE.search(text)


# --------------------------------------------------------------------------
# Time parsing for reminders
# --------------------------------------------------------------------------

_PERIOD_WORDS = {
    "am": "am", "a.m.": "am", "a.m": "am", "morning": "am", "subah": "am", "सुबह": "am",
    "pm": "pm", "p.m.": "pm", "p.m": "pm", "afternoon": "pm", "evening": "pm",
    "night": "pm", "tonight": "pm", "shaam": "pm", "sham": "pm", "raat": "pm",
    "dopahar": "pm", "शाम": "pm", "रात": "pm", "दोपहर": "pm",
}
_NAMED_TIMES = {
    "noon": (12, 0), "midday": (12, 0), "midnight": (0, 0),
}


def parse_time(text, now=None):
    """Find a time of day in free text. Returns (hour, minute) or None."""
    now = now or datetime.now()
    lowered = (text or "").lower()

    match = re.search(r"\bin (\d{1,3}) (minutes?|mins?|hours?|hrs?)\b", lowered)
    if match:
        amount = int(match.group(1))
        delta = timedelta(hours=amount) if match.group(2).startswith(("h",)) else timedelta(minutes=amount)
        target = now + delta
        return target.hour, target.minute

    for word, value in _NAMED_TIMES.items():
        if re.search(rf"\b{word}\b", lowered):
            return value

    candidates = re.finditer(
        r"(?:\bat\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?|o'?clock|baje|बजे)?",
        lowered,
    )
    best = None
    for match in candidates:
        hour = int(match.group(1))
        minute = int(match.group(2) or 0)
        suffix = (match.group(3) or "").replace(".", "")
        preceded_by_at = lowered[max(0, match.start() - 3):match.start()].strip() == "at" or match.group(0).startswith("at")
        # Ignore numbers that are clearly not times ("take 2 tablets")
        if not (suffix or match.group(2) or preceded_by_at):
            continue
        if hour > 23 or minute > 59:
            continue
        best = (hour, minute, suffix)
        break
    if not best:
        return None
    hour, minute, suffix = best

    period = None
    if suffix in ("am", "pm"):
        period = suffix
    else:
        for word, value in _PERIOD_WORDS.items():
            if re.search(rf"(?<!\w){re.escape(word)}(?!\w)", lowered):
                period = value
                break

    if period == "pm" and hour < 12:
        hour += 12
    elif period == "am" and hour == 12:
        hour = 0
    elif period is None and 1 <= hour <= 6:
        # "at 3" with no am/pm most likely means the afternoon
        hour += 12
    return hour, minute


def _format_time(hour, minute):
    suffix = "AM" if hour < 12 else "PM"
    display = hour % 12 or 12
    return f"{display}:{minute:02d} {suffix}"


# --------------------------------------------------------------------------
# Rule-based command parsing (works without an AI model)
# --------------------------------------------------------------------------

_REMIND_RE = re.compile(
    r"\b(remind me|set (a |an )?(reminder|alarm)|reminder (to|for)|yaad dila)", re.IGNORECASE
)
_REMIND_HI = ("याद दिला", "रिमाइंडर")


def _hindi_reminder_title(text):
    title = re.sub(r"(की|के लिए)?\s*(याद\s*दिला\S*|रिमाइंडर\s*\S*)(\s*(दो|देना|दीजिए|दीजिये))?", "", text)
    title = re.sub(r"\d{1,2}([:.]\d{2})?\s*(बजे)?", "", title)
    title = re.sub(r"(सुबह|शाम|रात|दोपहर|रोज़|रोज|हर दिन|आज|कल|मुझे|प्लीज़|कृपया)", "", title)
    title = re.sub(r"\s+", " ", title).strip(" ,।.!?")
    title = re.sub(r"\s+(का|की|के)$", "", title)
    # "दवा लेने" -> "दवा लेना", "पानी पीने" -> "पानी पीना"
    title = re.sub(r"ने$", "ना", title)
    return title or "रिमाइंडर"


def _reminder_title(text):
    if is_hindi_script(text):
        return _hindi_reminder_title(text)
    lowered = text.strip().rstrip(".!?")
    match = re.search(
        r"(?:remind me|reminder|alarm)\s+(?:to|for|about)?\s*(.+)", lowered, re.IGNORECASE
    )
    title = match.group(1) if match else lowered
    # Remove the time part and filler words
    title = re.sub(
        r"\b(at|in)\s+\d{1,3}([:.]\d{2})?\s*(a\.?m\.?|p\.?m\.?|o'?clock|minutes?|mins?|hours?|hrs?)?",
        "", title, flags=re.IGNORECASE,
    )
    title = re.sub(r"\b\d{1,2}([:.]\d{2})?\s*(a\.?m\.?|p\.?m\.?)\b", "", title, flags=re.IGNORECASE)
    title = re.sub(
        r"\b(every ?day|daily|each day|today|tomorrow|tonight|in the (morning|evening|afternoon)|"
        r"(this|every) (morning|evening|night|afternoon)|at noon|at midnight|please)\b",
        "", title, flags=re.IGNORECASE,
    )
    title = re.sub(r"\s+", " ", title).strip(" ,.")
    title = re.sub(r"^(to|for)\s+", "", title, flags=re.IGNORECASE)
    if not title:
        return "Reminder"
    return title[0].upper() + title[1:]


_NEARBY_WORDS = re.compile(
    r"\b(near(by|est)?|closest|around (me|here)|where( is|'s)?|find|paas|kahan|kaha)\b|पास|कहाँ|कहां|नज़दीक|नजदीक",
    re.IGNORECASE,
)
_PLACE_TYPES = [
    ("pharmacy", re.compile(r"\b(pharmacy|pharmacies|chemist|medical store|medicine shop|dawai ki dukan)\b|दवा की दुकान|मेडिकल", re.I)),
    ("hospital", re.compile(r"\b(hospitals?|aspatal|haspatal)\b|अस्पताल|हॉस्पिटल", re.I)),
    ("doctor", re.compile(r"\b(doctors?|clinics?|physician|dawakhana)\b|डॉक्टर|क्लिनिक|दवाखाना", re.I)),
]
_AMBULANCE_NUMBER_RE = re.compile(
    r"\b(ambulance|emergency|helpline)\b.*\b(number|no\.?|phone|call kaise|contact)\b|"
    r"\b(number|phone)\b.*\b(ambulance|emergency|helpline)\b|एम्बुलेंस.*(नंबर|नम्बर)",
    re.IGNORECASE,
)


_BEST_RE = re.compile(
    r"\b(best|top|good|recommend(ed)?|famous|trusted|achh?a|acchi|achhi|badhiya)\b|सबसे अच्छ|अच्छा|अच्छे|बढ़िया",
    re.IGNORECASE,
)
_KIND_WORDS = [
    ("cardiologist", r"\b(cardiolog\w*|heart|dil)\b|दिल|हृदय"),
    ("orthopedic", r"\b(ortho\w*|bones?|joints?|knee|haddi)\b|हड्डी|घुटन"),
    ("neurologist", r"\b(neuro\w*|brain|nerves?|stroke)\b"),
    ("diabetes", r"\b(diabet\w*|sugar|endocrin\w*)\b|शुगर|मधुमेह"),
    ("eye", r"\b(eyes?|ophthalm\w*|aankh|ankh)\b|आँख|आंख"),
    ("ent", r"\b(ent|ears?|nose|throat|kaan)\b|कान"),
    ("dentist", r"\b(dent\w*|teeth|tooth|daant)\b|दाँत|दांत"),
    ("physiotherapy", r"\b(physio\w*)\b"),
    ("diagnostic_lab", r"\b(lab|labs|diagnostic\w*|pathology|blood test|x-?ray|scan)\b"),
    ("geriatrician", r"\b(geriatric\w*|elderly care|old age)\b"),
    ("pharmacy", r"\b(pharmac\w*|chemist|medical store)\b|दवा की दुकान"),
    ("hospital", r"\b(hospitals?|aspatal|haspatal)\b|अस्पताल|हॉस्पिटल"),
    ("general_physician", r"\b(doctors?|physician|clinic)\b|डॉक्टर"),
]
_CITY_RE = re.compile(r"\b(?:in|at)\s+([A-Za-z][A-Za-z .'-]{1,40}?)\s*(?:[?.!,]|$)", re.IGNORECASE)


def _recommendation_request(text):
    """('best cardiologist in Dhanbad') -> {'kind': 'cardiologist', 'city': 'Dhanbad'} or None."""
    if not _BEST_RE.search(text or ""):
        return None
    kind = None
    for key, pattern in _KIND_WORDS:
        if re.search(pattern, text, re.IGNORECASE):
            kind = key
            break
    if not kind:
        return None
    city = None
    match = _CITY_RE.search(text)
    if match:
        candidate = match.group(1).strip()
        if not re.match(r"^(my|our|this|the)\b|^(city|area|town|here)$", candidate, re.IGNORECASE):
            city = candidate
    return {"kind": kind, "city": city}


_MY_RE = re.compile(r"\b(my|mera|meri|mere|hamara|hamare)\b|मेरा|मेरी|मेरे|हमारा", re.IGNORECASE)
_SAVED_KINDS = [
    ("doctor", re.compile(r"\b(doctors?|dr\.?|physician|daktar)\b|डॉक्टर|डाक्टर", re.I)),
    ("hospital", re.compile(r"\b(hospitals?|aspatal)\b|अस्पताल", re.I)),
    ("ambulance", re.compile(r"\bambulance\b|एम्बुलेंस", re.I)),
    ("pharmacy", re.compile(r"\b(pharmacy|chemist|medical store)\b", re.I)),
]


def _saved_contact_request(text):
    """'call my doctor', 'mere doctor ka number' -> 'doctor'."""
    if not _MY_RE.search(text or ""):
        return None
    # "best doctor in my city" / "nearest hospital to my house" are searches
    if _BEST_RE.search(text) or re.search(r"\b(near(by|est)?|closest|paas)\b|पास|नज़दीक", text, re.I):
        return None
    for kind, pattern in _SAVED_KINDS:
        if pattern.search(text):
            return kind
    return None


def _nearby_type(text):
    if not _NEARBY_WORDS.search(text or ""):
        return None
    for kind, pattern in _PLACE_TYPES:
        if pattern.search(text):
            return kind
    return None


def parse_command(text, now=None):
    """Recognise the core commands. Returns a tool call dict or None."""
    if not text:
        return None
    lowered = text.lower()

    if _REMIND_RE.search(text) or any(p in text for p in _REMIND_HI):
        parsed = parse_time(text, now)
        frequency = "daily" if re.search(r"\b(every ?day|daily|each day|roz|har din)\b", lowered) or "रोज" in text else "once"
        return {
            "name": "create_reminder",
            "arguments": {
                "title": _reminder_title(text),
                "time": f"{parsed[0]:02d}:{parsed[1]:02d}" if parsed else None,
                "frequency": frequency,
            },
        }

    saved_kind = _saved_contact_request(text)
    if saved_kind:
        return {"name": "my_contacts", "arguments": {"kind": saved_kind}}

    if _AMBULANCE_NUMBER_RE.search(text):
        return {"name": "emergency_numbers", "arguments": {}}

    recommendation = _recommendation_request(text)
    if recommendation:
        return {"name": "recommend_places", "arguments": recommendation}

    place_type = _nearby_type(text)
    if place_type:
        return {"name": "find_nearby", "arguments": {"type": place_type}}

    if re.search(r"\b(medicines?|medications?|tablets?|pills?|dawai|dawa)\b", lowered) or "दवा" in text:
        if re.search(r"\b(what|which|my|list|show|tell|kaun|kya)\b", lowered) or "क्या" in text or "कौन" in text:
            return {"name": "list_medicines", "arguments": {}}

    if re.search(
        r"\b(what('?s| is| do i have)? (on|planned|scheduled)|my (reminders|schedule|plan)|"
        r"reminders? (for )?today|today'?s (reminders|schedule|plan))\b",
        lowered,
    ):
        return {"name": "list_reminders", "arguments": {}}

    return None


# --------------------------------------------------------------------------
# Tools (actions the assistant can take)
# --------------------------------------------------------------------------

TOOL_SCHEMAS = [
    {
        "type": "function",
        "function": {
            "name": "create_reminder",
            "description": "Create a reminder for the senior, for example to take a medicine, drink water, or call someone.",
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string", "description": "Short description, e.g. 'Take BP tablet'"},
                    "time": {"type": "string", "description": "24-hour time HH:MM, e.g. '20:00'"},
                    "frequency": {"type": "string", "enum": ["once", "daily"], "description": "'daily' only if the user said every day"},
                },
                "required": ["title", "time"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_reminders",
            "description": "Get the senior's active reminders for today.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_medicines",
            "description": "Get the senior's current medicines as recorded by their caregiver.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "find_nearby",
            "description": "Find the nearest hospitals, doctors/clinics or pharmacies to the senior, with distance and phone number.",
            "parameters": {
                "type": "object",
                "properties": {"type": {"type": "string", "enum": ["hospital", "doctor", "pharmacy"]}},
                "required": ["type"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "recommend_places",
            "description": "Recommend the best-rated hospitals, specialist doctors, labs or pharmacies in a city, with phone numbers.",
            "parameters": {
                "type": "object",
                "properties": {
                    "kind": {"type": "string", "enum": [
                        "hospital", "general_physician", "geriatrician", "cardiologist", "orthopedic", "neurologist",
                        "diabetes", "eye", "ent", "dentist", "physiotherapy", "diagnostic_lab", "pharmacy"]},
                    "city": {"type": "string", "description": "City name if the user said one; omit to use the senior's own city"},
                },
                "required": ["kind"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "my_contacts",
            "description": "Get the senior's own saved doctor, hospital, ambulance or pharmacy with phone numbers.",
            "parameters": {
                "type": "object",
                "properties": {"kind": {"type": "string", "enum": ["doctor", "hospital", "ambulance", "pharmacy", "other", "all"]}},
                "required": ["kind"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "emergency_numbers",
            "description": "Get ambulance, emergency and elder helpline phone numbers for the senior's country.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "alert_family",
            "description": "Urgently alert the senior's connected family and caregivers. Use when the senior is unwell, hurt, in danger, or asks for someone to come.",
            "parameters": {
                "type": "object",
                "properties": {"reason": {"type": "string", "description": "What is happening, in a few words"}},
                "required": ["reason"],
            },
        },
    },
]


def _is_senior(user):
    return bool(user and user.role and user.role.name == "senior")


def get_reminders(user, now=None):
    now = now or datetime.now()
    today = now.date()
    result = []
    for r in Reminder.query.filter_by(senior_id=user.id, is_active=True).order_by(Reminder.time).all():
        if r.frequency == "once" and r.start_date and r.start_date != today:
            continue
        if r.start_date and r.start_date > today:
            continue
        result.append(r)
    return result


def get_medicines(user):
    return MedicineManager.query.filter_by(senior_id=user.id).all()


def tool_create_reminder(user, title, time, frequency="once", now=None):
    now = now or datetime.now()
    if not _is_senior(user):
        return {"ok": False, "error": "Only seniors can create reminders from the assistant."}
    try:
        time_obj = datetime.strptime(str(time), "%H:%M").time()
    except (TypeError, ValueError):
        return {"ok": False, "error": "missing_time"}
    frequency = frequency if frequency in ("once", "daily") else "once"
    title = (title or "Reminder").strip()[:255]

    start_date = now.date()
    if frequency == "once" and time_obj <= now.time():
        start_date = start_date + timedelta(days=1)  # time already passed today

    reminder = Reminder(
        senior_id=user.id,
        title=title,
        message="Set with the voice assistant",
        time=time_obj,
        frequency=frequency,
        start_date=start_date,
        created_by=user.id,
        is_event=False,
        is_appointment=False,
    )
    db.session.add(reminder)
    db.session.commit()
    return {
        "ok": True,
        "id": reminder.id,
        "title": title,
        "time": _format_time(time_obj.hour, time_obj.minute),
        "frequency": frequency,
        "day": "tomorrow" if start_date != now.date() else "today",
    }


def tool_list_reminders(user, now=None):
    reminders = get_reminders(user, now)
    return {
        "reminders": [
            {
                "title": r.title,
                "time": _format_time(r.time.hour, r.time.minute),
                "done": bool(r.is_done),
                "frequency": r.frequency,
            }
            for r in reminders
        ]
    }


def tool_list_medicines(user):
    return {
        "medicines": [
            {"name": m.name, "purpose": m.purpose or "", "notes": m.description or "", "days": m.no_of_days}
            for m in get_medicines(user)
        ]
    }


def tool_alert_family(user, reason, socketio=None):
    """Send an urgent message (and a live alert) to connected family and caregivers."""
    related = list(user.related_users or [])
    room_name = f"senior-{user.id}-emergency-{int(time_module.time())}"
    jitsi_url = f"https://meet.jit.si/{room_name}"
    reason = (reason or "needs help").strip()[:200]
    from backend.routes.emergency import saved_contacts_text

    contacts = saved_contacts_text(user.id)
    for person in related:
        db.session.add(
            Message(
                receiver_id=person.id,
                sender_id=None,
                content=f"URGENT: {user.username} told the voice assistant: \"{reason}\". "
                f"Please check on them now. Video call: {jitsi_url}.{contacts}",
                priority="High",
                timestamp=datetime.now(timezone.utc),
                message_type="system",
            )
        )
    db.session.commit()

    if socketio is not None:
        for person in related:
            try:
                socketio.emit(
                    "emergency_alert",
                    {
                        "room": room_name,
                        "jitsi_url": jitsi_url,
                        "senior_id": user.id,
                        "senior_name": user.username,
                        "message": reason,
                    },
                    room=f"user_{person.id}",
                    namespace="/alerts",
                )
            except Exception as exc:  # live alert is best effort; the message is saved
                print(f"[assistant] socket alert failed: {exc}")
    return {"ok": True, "notified": len(related)}


def tool_find_nearby(user, place_type, location=None):
    from backend.services.places import PlacesError, find_nearby, geocode

    if place_type not in ("hospital", "doctor", "pharmacy"):
        place_type = "hospital"
    try:
        if location:
            lat, lon = location
        else:
            place = ", ".join(p for p in [user.city, user.state, user.country] if p) or (user.location or "")
            if not place:
                return {"ok": False, "error": "no_location", "type": place_type}
            found = geocode(place)
            if not found:
                return {"ok": False, "error": "no_location", "type": place_type}
            lat, lon = found[0], found[1]
        result = find_nearby(place_type, lat, lon, radius=5000, limit=3)
    except PlacesError:
        return {"ok": False, "error": "service_unavailable", "type": place_type}
    return {
        "ok": True,
        "type": place_type,
        "places": [
            {
                "name": p["name"],
                "distance_km": round(p["distance_m"] / 1000, 1),
                "phone": p["phone"],
                "emergency": p["emergency"],
            }
            for p in result["places"]
        ],
    }


def tool_recommend_places(user, kind, city=None):
    from backend.services.places import PlacesError
    from backend.services.recommendations import KINDS, recommend

    kind = kind if kind in KINDS else "hospital"
    city = (city or "").strip() or ", ".join(p for p in [user.city, user.state, user.country] if p) or (user.location or "")
    if not city:
        return {"ok": False, "error": "no_city", "kind": kind}
    try:
        result = recommend(city, kind, limit=3)
    except PlacesError:
        return {"ok": False, "error": "service_unavailable", "kind": kind}
    if result is None:
        return {"ok": False, "error": "city_not_found", "kind": kind, "city": city}
    return {
        "ok": True,
        "kind": kind,
        "label": KINDS[kind]["label"],
        "city": city,
        "rated": result["rated"],
        "places": [
            {"name": p["name"], "rating": p["rating"], "reviews": p["reviews"], "phone": p["phone"]}
            for p in result["results"]
        ],
    }


def tool_my_contacts(user, kind="all"):
    from backend.routes.saved_contacts import contacts_for

    contacts = contacts_for(user.id)
    if kind and kind != "all":
        contacts = [c for c in contacts if c.kind == kind]
    return {
        "kind": kind or "all",
        "contacts": [
            {"kind": c.kind, "name": c.name, "phone": c.phone, "alt_phone": c.alt_phone or "",
             "notes": c.notes or "", "main": bool(c.is_primary)}
            for c in contacts
        ],
    }


def tool_emergency_numbers(user):
    from backend.services.places import emergency_numbers

    numbers = [{"label": n["label"], "number": n["number"]} for n in emergency_numbers(user.country)][:4]
    saved = [c for c in tool_my_contacts(user, "ambulance")["contacts"]]
    # The senior's own ambulance service first
    return {"numbers": [{"label": c["name"], "number": c["phone"]} for c in saved] + numbers}


def run_tool(name, arguments, user, now=None, socketio=None):
    arguments = arguments or {}
    if name == "find_nearby":
        return tool_find_nearby(user, arguments.get("type", "hospital"))
    if name == "my_contacts":
        return tool_my_contacts(user, arguments.get("kind", "all"))
    if name == "recommend_places":
        return tool_recommend_places(user, arguments.get("kind", "hospital"), arguments.get("city"))
    if name == "emergency_numbers":
        return tool_emergency_numbers(user)
    if name == "create_reminder":
        return tool_create_reminder(
            user, arguments.get("title"), arguments.get("time"), arguments.get("frequency", "once"), now
        )
    if name == "list_reminders":
        return tool_list_reminders(user, now)
    if name == "list_medicines":
        return tool_list_medicines(user)
    if name == "alert_family":
        return tool_alert_family(user, arguments.get("reason"), socketio)
    return {"ok": False, "error": f"unknown tool {name}"}


# --------------------------------------------------------------------------
# Replies without an AI model
# --------------------------------------------------------------------------

def _spoken(title):
    """'Take my BP tablet' -> 'take your BP tablet' for a reply."""
    title = re.sub(r"\bmy\b", "your", title, flags=re.IGNORECASE)
    title = re.sub(r"\bme\b", "you", title, flags=re.IGNORECASE)
    return title[:1].lower() + title[1:]


def describe_result(name, result, text):
    """Turn a tool result into a friendly spoken reply (no AI needed)."""
    if name == "create_reminder":
        if result.get("ok"):
            when = "every day" if result["frequency"] == "daily" else result["day"]
            when_hi = "रोज़" if result["frequency"] == "daily" else ("कल" if result["day"] == "tomorrow" else "आज")
            return _t(
                text,
                f"Done. I'll remind you to {_spoken(result['title'])} at {result['time']} {when}.",
                f"ठीक है। मैं आपको {when_hi} {result['time']} पर याद दिलाऊँगा: {result['title']}।",
            )
        if result.get("error") == "missing_time":
            return _t(
                text,
                "What time should I remind you? For example, say: remind me to take my tablet at 8 PM.",
                "मैं आपको कितने बजे याद दिलाऊँ? जैसे बोलिए: रात 8 बजे दवा लेने की याद दिलाओ।",
            )
        return _t(text, "Sorry, I couldn't set that reminder.", "माफ़ कीजिए, मैं यह रिमाइंडर नहीं बना पाया।")

    if name == "list_reminders":
        items = result.get("reminders", [])
        if not items:
            return _t(text, "You have no reminders for today.", "आज आपके लिए कोई रिमाइंडर नहीं है।")
        parts = [f"{_spoken(r['title'])} at {r['time']}" + (" (done)" if r["done"] else "") for r in items]
        return _t(
            text,
            f"Here's your day: " + "; ".join(parts) + ".",
            "आज के रिमाइंडर: " + "; ".join(f"{r['time']} - {r['title']}" for r in items) + "।",
        )

    if name == "list_medicines":
        items = result.get("medicines", [])
        if not items:
            return _t(
                text,
                "I don't see any medicines recorded for you yet. Your caregiver can add them in Saathi.",
                "अभी आपकी कोई दवा दर्ज नहीं है। आपके देखभालकर्ता इन्हें साथी में जोड़ सकते हैं।",
            )
        parts = [m["name"] + (f" for {m['purpose']}" if m["purpose"] else "") for m in items]
        return _t(text, "Your medicines are: " + "; ".join(parts) + ".", "आपकी दवाइयाँ: " + "; ".join(m["name"] for m in items) + "।")

    if name == "find_nearby":
        kind = {"hospital": ("hospitals", "अस्पताल"), "doctor": ("doctors or clinics", "डॉक्टर/क्लिनिक"),
                "pharmacy": ("pharmacies", "दवा की दुकानें")}[result.get("type", "hospital")]
        if not result.get("ok"):
            if result.get("error") == "no_location":
                return _t(text, "I don't know where you live yet. Please add your city in your profile, or open Nearby Help to use your phone's location.",
                          "मुझे आपका शहर नहीं पता। प्रोफ़ाइल में अपना शहर जोड़ें, या 'Nearby Help' खोलें।")
            return _t(text, "I couldn't reach the map service just now. Please open Nearby Help or try again in a minute. In an emergency call 112.",
                      "अभी मैप सेवा से जुड़ नहीं पाया। थोड़ी देर बाद कोशिश करें। आपातकाल में 112 पर कॉल करें।")
        places = result.get("places", [])
        if not places:
            return _t(text, f"I couldn't find {kind[0]} near you. In an emergency call 108 for an ambulance.",
                      f"आपके पास कोई {kind[1]} नहीं मिला। आपातकाल में एम्बुलेंस के लिए 108 पर कॉल करें।")
        parts = [f"{p['name']}, {p['distance_km']} km away" + (f", phone {p['phone']}" if p["phone"] else "") for p in places]
        return _t(text, f"The nearest {kind[0]}: " + "; ".join(parts) + ". Open Nearby Help for directions.",
                  f"सबसे पास के {kind[1]}: " + "; ".join(f"{p['name']} ({p['distance_km']} किमी)" for p in places) + "।")

    if name == "my_contacts":
        kind = result.get("kind", "all")
        names = {"doctor": ("doctor", "डॉक्टर"), "hospital": ("hospital", "अस्पताल"),
                 "ambulance": ("ambulance", "एम्बुलेंस"), "pharmacy": ("pharmacy", "दवा की दुकान"),
                 "other": ("contacts", "संपर्क"), "all": ("contacts", "संपर्क")}[kind]
        contacts = result.get("contacts", [])
        if not contacts:
            extra = " For an ambulance, call 108." if kind in ("ambulance", "hospital") else ""
            return _t(text, f"You haven't saved a {names[0]} yet. You or your family can add one in Nearby Help, under My contacts.{extra}",
                      f"अभी कोई {names[1]} सेव नहीं है। आप या आपका परिवार 'Nearby Help' में 'My contacts' में जोड़ सकते हैं।")
        def say(c):
            bits = f"{c['name']}, phone {c['phone']}"
            if c["alt_phone"]:
                bits += f" or {c['alt_phone']}"
            return bits
        if len(contacts) == 1:
            c = contacts[0]
            return _t(text, f"Your {names[0]} is {say(c)}. Tap Call in Nearby Help to ring them.",
                      f"आपके {names[1]}: {c['name']}, फ़ोन {c['phone']}।")
        return _t(text, f"Your saved {names[0]}s: " + "; ".join(say(c) for c in contacts) + ".",
                  f"आपके {names[1]}: " + "; ".join(f"{c['name']} {c['phone']}" for c in contacts) + "।")

    if name == "recommend_places":
        if not result.get("ok"):
            error = result.get("error")
            if error == "no_city":
                return _t(text, "Which city should I look in? You can also add your city in your profile.",
                          "किस शहर में ढूँढूँ? आप प्रोफ़ाइल में अपना शहर भी जोड़ सकते हैं।")
            if error == "city_not_found":
                return _t(text, f"I couldn't find {result.get('city')}. Could you say the city name again?",
                          f"मुझे {result.get('city')} नहीं मिला। शहर का नाम फिर से बताइए?")
            return _t(text, "I couldn't reach the map service just now. Please try again in a minute.",
                      "अभी मैप सेवा से जुड़ नहीं पाया। थोड़ी देर बाद कोशिश करें।")
        places = result.get("places", [])
        label = result["label"].lower()
        if not places:
            return _t(text, f"I couldn't find any {label} listed in {result['city']}. Open Nearby Help to search near you.",
                      f"{result['city']} में कोई जानकारी नहीं मिली। पास में ढूँढने के लिए 'Nearby Help' खोलें।")
        def describe(p):
            bits = [p["name"]]
            if p["rating"]:
                bits.append(f"rated {p['rating']:.1f} by {p['reviews']:,} people")
            if p["phone"]:
                bits.append(f"phone {p['phone']}")
            return ", ".join(bits)
        intro = (f"Top rated for {label} in {result['city']}: " if result["rated"]
                 else f"Some options for {label} in {result['city']} (no ratings available): ")
        intro_hi = f"{result['city']} में अच्छे विकल्प: "
        return _t(text, intro + "; ".join(describe(p) for p in places) + ". Open Nearby Help to call or get directions.",
                  intro_hi + "; ".join(describe(p) for p in places) + "।")

    if name == "emergency_numbers":
        parts = [f"{n['label']}: {n['number']}" for n in result.get("numbers", [])]
        return _t(text, "Here are the numbers. " + "; ".join(parts) + ".", "ज़रूरी नंबर: " + "; ".join(parts) + "।")

    return _t(text, "Done.", "हो गया।")


def emergency_reply(text, notified):
    if notified:
        return _t(
            text,
            f"I've alerted your family and caregivers ({notified}) right now. "
            "If you are badly hurt or it's serious, please call 112 (or your local emergency number) immediately. "
            "Stay where you are and stay calm. Help is on the way.",
            f"मैंने अभी आपके परिवार और देखभालकर्ताओं ({notified}) को सूचना दे दी है। "
            "अगर हालत गंभीर है तो तुरंत 112 पर कॉल करें। शांत रहें, मदद आ रही है।",
        )
    return _t(
        text,
        "Please call 112 (or your local emergency number) right away. "
        "You don't have any family or caregivers connected in Saathi yet, so I couldn't alert anyone.",
        "कृपया तुरंत 112 पर कॉल करें। साथी में अभी कोई परिवार या देखभालकर्ता जुड़ा नहीं है, इसलिए मैं किसी को सूचना नहीं दे पाया।",
    )


GENERIC_FALLBACK = (
    "I'm here with you. I can set reminders, tell you your medicines or today's plan, "
    "and alert your family if you need help. What would you like to do?"
)
GENERIC_FALLBACK_HI = (
    "मैं आपके साथ हूँ। मैं रिमाइंडर लगा सकता हूँ, आपकी दवाइयाँ या आज का प्लान बता सकता हूँ, "
    "और ज़रूरत हो तो परिवार को सूचना दे सकता हूँ। आप क्या करना चाहेंगे?"
)


# --------------------------------------------------------------------------
# AI model
# --------------------------------------------------------------------------

def build_system_prompt(user, now=None):
    now = now or datetime.now()
    lines = [
        "You are Saathi, a warm, patient voice companion for an older adult in India.",
        f"You are talking to {user.username}. It is {now.strftime('%A, %d %B %Y, %I:%M %p')}.",
        "Rules:",
        "- Reply in the same language the user speaks (Hindi, English, Hinglish, or another Indian language).",
        "- Your replies are read aloud: keep them short (1-3 sentences), simple and kind. No markdown, lists or emojis.",
        "- Use the tools to create reminders, check reminders or medicines, find nearby hospitals/doctors/pharmacies, recommend the best-rated ones in a city, give the senior's own saved doctor/hospital/ambulance, give emergency numbers, and alert family. Never pretend you did something without calling the tool.",
        "- For reminders you need a time. If the user didn't give one, ask for it.",
        "- If the user seems unwell, hurt, in danger, or very distressed, call alert_family and tell them to call 112.",
        "- You can give general wellness tips but never diagnose or change medicine doses; suggest asking their doctor.",
    ]
    if _is_senior(user):
        meds = get_medicines(user)
        if meds:
            lines.append("Their medicines: " + "; ".join(
                m.name + (f" ({m.purpose})" if m.purpose else "") for m in meds
            ) + ".")
        reminders = get_reminders(user, now)
        if reminders:
            lines.append("Today's reminders: " + "; ".join(
                f"{_format_time(r.time.hour, r.time.minute)} {r.title}" + (" (done)" if r.is_done else "")
                for r in reminders
            ) + ".")
    return "\n".join(lines)


def _strip_thinking(text):
    if text and "</think>" in text:
        text = text.split("</think>", 1)[1]
    return (text or "").strip()


def ask_model(client, model, user, text, history, now=None, socketio=None):
    """Ask the AI model, letting it call tools. Returns the reply text."""
    messages = [{"role": "system", "content": build_system_prompt(user, now)}]
    messages.extend(history[-6:])
    messages.append({"role": "user", "content": text})

    for _ in range(3):  # at most 2 rounds of tool calls before the final answer
        response = client.chat.completions.create(
            model=model,
            messages=messages,
            tools=TOOL_SCHEMAS,
            max_tokens=300,
            temperature=0.5,
        )
        message = response.choices[0].message
        tool_calls = getattr(message, "tool_calls", None) or []
        if not tool_calls:
            return _strip_thinking(message.content)

        messages.append({
            "role": "assistant",
            "content": message.content or "",
            "tool_calls": [
                {"id": c.id, "type": "function", "function": {"name": c.function.name, "arguments": c.function.arguments or "{}"}}
                for c in tool_calls
            ],
        })
        for call in tool_calls:
            try:
                arguments = json.loads(call.function.arguments or "{}")
            except json.JSONDecodeError:
                arguments = {}
            result = run_tool(call.function.name, arguments, user, now, socketio)
            messages.append({"role": "tool", "tool_call_id": call.id, "content": json.dumps(result)})

    raise RuntimeError("model kept calling tools without answering")


# --------------------------------------------------------------------------
# Entry point
# --------------------------------------------------------------------------

def respond(user, text, history=None, client=None, model=None, now=None, socketio=None):
    """Handle one message from the user and return the assistant's reply."""
    history = history or []
    text = (text or "").strip()
    if not text:
        return _t(text, "Sorry, I didn't catch that. Could you say it again?", "माफ़ कीजिए, मैं सुन नहीं पाया। फिर से बोलिए?")

    # 1. Safety first, independent of the AI service.
    if detect_emergency(text) and _is_senior(user):
        result = tool_alert_family(user, text, socketio)
        return emergency_reply(text, result["notified"])

    # 2. AI model with tools.
    if client is not None and model:
        try:
            reply = ask_model(client, model, user, text, history, now, socketio)
            if reply:
                return reply
        except Exception as exc:
            db.session.rollback()
            print(f"[assistant] AI model failed, using built-in commands: {exc}")

    # 3. Built-in commands.
    command = parse_command(text, now)
    if command:
        result = run_tool(command["name"], command["arguments"], user, now, socketio)
        return describe_result(command["name"], result, text)

    return _t(text, GENERIC_FALLBACK, GENERIC_FALLBACK_HI)
