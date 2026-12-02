"""Health-risk detection from daily routine data.

Saathi has no labelled outcomes (we don't know which seniors later fell ill),
so instead of a trained classifier this uses per-person anomaly detection:
each senior is compared with their OWN normal pattern, using Bayesian
estimates that stay sensible with little data. Every signal produces a
plain-language reason, so families can see why a senior was flagged.

Signals (last 3 days compared with the 4 weeks before):
- adherence drop: share of reminders done fell significantly
- low medicine adherence: share of medicine doses taken is low
- missed doses in a row
- slower responses: takes much longer than usual to mark reminders done
- inactivity: nothing marked done for over a day while reminders were missed
- emergency phrases said to the voice assistant in the past week

The logs collected here can later train a supervised model once outcomes
(hospital visits, falls) are recorded.
"""
import json
import math
import re
import statistics
from datetime import datetime, timedelta

from backend.models import (
    MedicineManager,
    Message,
    Reminder,
    ReminderLog,
    RiskAssessment,
    User,
    VoiceAssistantChat,
    db,
)

RECENT_DAYS = 3
BASELINE_DAYS = 28
MIN_OCCURRENCES = 6  # below this there isn't enough history to judge
ALERT_COOLDOWN = timedelta(hours=24)

LEVELS = ("low", "medium", "high")

_MEDICINE_WORDS = re.compile(
    r"\b(medicines?|medications?|meds|tablets?|pills?|capsules?|dose|doses|insulin|syrup|"
    r"inhaler|injection|drops|dawai|dawa)\b|दवा|दवाई|गोली",
    re.IGNORECASE,
)


# --------------------------------------------------------------------------
# Recording the history
# --------------------------------------------------------------------------

def is_medicine_reminder(title, medicine_names=()):
    title = title or ""
    if _MEDICINE_WORDS.search(title):
        return True
    lowered = title.lower()
    return any(name and name.lower() in lowered for name in medicine_names)


def _medicine_names(senior_id):
    return [m.name for m in MedicineManager.query.filter_by(senior_id=senior_id).all()]


def occurrence_date(reminder, now):
    """The date of the occurrence a 'done' click refers to."""
    if reminder.frequency == "once" and reminder.start_date:
        return reminder.start_date
    return now.date()


def log_reminder_done(reminder, now=None):
    """Record that a reminder was done (call when the senior marks it done)."""
    now = now or datetime.now()
    day = occurrence_date(reminder, now)
    log = ReminderLog.query.filter_by(reminder_id=reminder.id, scheduled_date=day).first()
    if log is None:
        log = ReminderLog(
            reminder_id=reminder.id,
            senior_id=reminder.senior_id,
            title=reminder.title,
            is_medicine=is_medicine_reminder(reminder.title, _medicine_names(reminder.senior_id)),
            scheduled_date=day,
            scheduled_time=reminder.time,
        )
        db.session.add(log)
    log.status = "done"  # a late 'done' replaces an earlier 'missed'
    log.completed_at = now
    return log


def _is_scheduled_on(reminder, day):
    if not reminder.start_date or reminder.start_date > day:
        return False
    if reminder.frequency == "once":
        return reminder.start_date == day
    if reminder.frequency == "weekly":
        return (day - reminder.start_date).days % 7 == 0
    return True  # daily and custom


def record_missed_occurrences(now=None):
    """Log reminders whose time and grace period passed without being done.

    Looks at today and yesterday so late-evening reminders are not lost
    over midnight. Safe to call repeatedly.
    """
    now = now or datetime.now()
    created = 0
    reminders = Reminder.query.filter_by(is_active=True).all()
    medicine_cache = {}
    for reminder in reminders:
        for day in (now.date() - timedelta(days=1), now.date()):
            if not _is_scheduled_on(reminder, day):
                continue
            deadline = datetime.combine(day, reminder.time) + timedelta(
                minutes=reminder.grace_period_minutes or 30
            )
            if now <= deadline:
                continue
            exists = ReminderLog.query.filter_by(reminder_id=reminder.id, scheduled_date=day).first()
            if exists:
                continue
            # Done today but logged before this feature existed
            if day == now.date() and reminder.is_done:
                continue
            if reminder.senior_id not in medicine_cache:
                medicine_cache[reminder.senior_id] = _medicine_names(reminder.senior_id)
            db.session.add(
                ReminderLog(
                    reminder_id=reminder.id,
                    senior_id=reminder.senior_id,
                    title=reminder.title,
                    is_medicine=is_medicine_reminder(reminder.title, medicine_cache[reminder.senior_id]),
                    scheduled_date=day,
                    scheduled_time=reminder.time,
                    status="missed",
                )
            )
            created += 1
    if created:
        db.session.commit()
    return created


# --------------------------------------------------------------------------
# Statistics
# --------------------------------------------------------------------------

def beta_estimate(successes, failures):
    """Mean and variance of a Beta(1+s, 1+f) posterior (uniform prior)."""
    a, b = 1 + successes, 1 + failures
    mean = a / (a + b)
    var = (a * b) / ((a + b) ** 2 * (a + b + 1))
    return mean, var


def significant_drop(recent, baseline, min_drop=0.15, z_needed=1.64):
    """Is the recent done-rate significantly below the baseline done-rate?

    recent/baseline are (done, missed) counts. Returns (is_drop, recent_rate, baseline_rate).
    """
    r_mean, r_var = beta_estimate(*recent)
    b_mean, b_var = beta_estimate(*baseline)
    diff = b_mean - r_mean
    z = diff / math.sqrt(r_var + b_var) if (r_var + b_var) > 0 else 0
    return (diff >= min_drop and z >= z_needed), r_mean, b_mean


def _delay_minutes(log):
    if log.status != "done" or not log.completed_at:
        return None
    scheduled = datetime.combine(log.scheduled_date, log.scheduled_time)
    return max(0.0, (log.completed_at - scheduled).total_seconds() / 60)


def _counts(logs):
    done = sum(1 for l in logs if l.status == "done")
    return done, len(logs) - done


def _pct(x):
    return f"{round(x * 100)}%"


# --------------------------------------------------------------------------
# Assessment
# --------------------------------------------------------------------------

def assess(senior, now=None):
    """Score a senior's current health risk. Returns a dict (not saved)."""
    now = now or datetime.now()
    today = now.date()
    recent_start = today - timedelta(days=RECENT_DAYS - 1)
    baseline_start = recent_start - timedelta(days=BASELINE_DAYS)

    logs = (
        ReminderLog.query.filter(
            ReminderLog.senior_id == senior.id,
            ReminderLog.scheduled_date >= baseline_start,
            ReminderLog.scheduled_date <= today,
        )
        .order_by(ReminderLog.scheduled_date, ReminderLog.scheduled_time)
        .all()
    )
    recent = [l for l in logs if l.scheduled_date >= recent_start]
    baseline = [l for l in logs if l.scheduled_date < recent_start]

    result = {
        "senior_id": senior.id,
        "senior_name": senior.username,
        "level": "insufficient_data",
        "score": 0,
        "reasons": [],
        "metrics": {},
        "daily": daily_adherence(logs, today, 14),
        "assessed_at": now.isoformat(timespec="minutes"),
    }

    points = 0
    reasons = []
    metrics = result["metrics"]

    # Emergency phrases count even without reminder history.
    from backend.ai.assistant import detect_emergency

    week_ago = now - timedelta(days=7)
    chats = VoiceAssistantChat.query.filter(VoiceAssistantChat.user_id == senior.id).all()
    emergencies = 0
    for chat in chats:
        created = chat.created_at.replace(tzinfo=None) if chat.created_at else None
        if created and created >= week_ago - timedelta(hours=6) and detect_emergency(chat.user_message):
            emergencies += 1
    metrics["emergency_mentions_7d"] = emergencies
    if emergencies:
        points += 35 if emergencies == 1 else 50
        reasons.append(
            f"Said something that sounded like an emergency to the voice assistant "
            f"{emergencies} time{'s' if emergencies > 1 else ''} in the past week."
        )

    if len(logs) < MIN_OCCURRENCES:
        if points:
            result.update(level=_level(points), score=min(points, 100), reasons=reasons)
        else:
            result["reasons"] = ["Not enough reminder history yet to judge (needs about a week of reminders)."]
        return result

    # 1. Overall adherence compared with their own normal
    r_done, r_missed = _counts(recent)
    b_done, b_missed = _counts(baseline)
    metrics.update(recent_done=r_done, recent_missed=r_missed, baseline_done=b_done, baseline_missed=b_missed)
    if recent and baseline:
        # Bayesian test decides IF it's a real drop; the reason shows actual figures.
        dropped, _, _ = significant_drop((r_done, r_missed), (b_done, b_missed))
        r_rate, b_rate = r_done / len(recent), b_done / len(baseline)
        metrics.update(recent_rate=round(r_rate, 2), baseline_rate=round(b_rate, 2))
        if dropped:
            points += 30
            reasons.append(
                f"Completing fewer reminders than usual: {r_done} of {len(recent)} "
                f"({_pct(r_rate)}) in the last {RECENT_DAYS} days, compared with {_pct(b_rate)} normally."
            )
    elif recent:
        r_rate = r_done / len(recent)
        metrics["recent_rate"] = round(r_rate, 2)
        if len(recent) >= 4 and r_rate < 0.5:
            points += 20
            reasons.append(f"Only {_pct(r_rate)} of reminders were completed in the last {RECENT_DAYS} days.")

    # 2. Medicine adherence
    recent_meds = [l for l in recent if l.is_medicine]
    if recent_meds:
        m_done, m_missed = _counts(recent_meds)
        m_rate = m_done / len(recent_meds)
        metrics["recent_medicine_rate"] = round(m_rate, 2)
        if len(recent_meds) >= 3 and m_rate < 0.6:
            points += 30 if m_rate < 0.4 else 20
            reasons.append(
                f"Took {m_done} of {len(recent_meds)} medicine doses in the last {RECENT_DAYS} days."
            )

    # 3. Missed medicine doses in a row (most recent first)
    streak = 0
    for log in reversed([l for l in logs if l.is_medicine]):
        if log.status == "missed":
            streak += 1
        else:
            break
    metrics["missed_medicine_streak"] = streak
    if streak >= 2:
        points += 35 if streak >= 3 else 20
        reasons.append(f"Missed the last {streak} medicine doses in a row.")

    # 4. Slower to respond than usual (median delay vs robust baseline spread)
    recent_delays = [d for d in map(_delay_minutes, recent) if d is not None]
    baseline_delays = [d for d in map(_delay_minutes, baseline) if d is not None]
    if len(recent_delays) >= 3 and len(baseline_delays) >= 5:
        r_med = statistics.median(recent_delays)
        b_med = statistics.median(baseline_delays)
        mad = statistics.median(abs(d - b_med) for d in baseline_delays)
        threshold = b_med + max(20, 3 * mad)
        metrics.update(recent_delay_min=round(r_med), baseline_delay_min=round(b_med))
        if r_med > threshold:
            points += 15
            reasons.append(
                f"Taking longer to respond to reminders: about {round(r_med)} minutes late, "
                f"compared with {round(b_med)} minutes usually."
            )

    # 5. Inactivity: nothing done for over a day, with reminders missed since
    done_times = [l.completed_at for l in logs if l.status == "done" and l.completed_at]
    last_done = max(done_times) if done_times else None
    missed_since = [
        l for l in logs
        if l.status == "missed" and (last_done is None or datetime.combine(l.scheduled_date, l.scheduled_time) > last_done)
    ]
    hours_quiet = (now - last_done).total_seconds() / 3600 if last_done else None
    metrics["hours_since_last_done"] = round(hours_quiet) if hours_quiet is not None else None
    if len(missed_since) >= 2 and (hours_quiet is None or hours_quiet >= 24):
        points += 30
        quiet = f"for {round(hours_quiet)} hours" if hours_quiet is not None else "recently"
        reasons.append(f"No reminders marked done {quiet}, and {len(missed_since)} were missed in that time.")

    result["score"] = min(points, 100)
    result["level"] = _level(points)
    result["reasons"] = reasons or ["Routine looks normal compared with their usual pattern."]
    return result


def _level(points):
    if points >= 50:
        return "high"
    if points >= 25:
        return "medium"
    return "low"


def daily_adherence(logs, today, days):
    """Done/total per day for the last `days` days (for charts)."""
    by_day = {}
    for log in logs:
        done, total = by_day.get(log.scheduled_date, (0, 0))
        by_day[log.scheduled_date] = (done + (log.status == "done"), total + 1)
    series = []
    for i in range(days - 1, -1, -1):
        day = today - timedelta(days=i)
        done, total = by_day.get(day, (0, 0))
        series.append({"date": day.isoformat(), "done": done, "total": total})
    return series


# --------------------------------------------------------------------------
# Periodic checks and alerts
# --------------------------------------------------------------------------

def _seniors_to_check():
    ids = {row[0] for row in db.session.query(ReminderLog.senior_id).distinct()}
    ids |= {row[0] for row in db.session.query(VoiceAssistantChat.user_id).distinct()}
    seniors = []
    for senior_id in ids:
        user = db.session.get(User, senior_id)
        if user and not user.flagged and user.role and user.role.name == "senior":
            seniors.append(user)
    return seniors


def save_and_alert(senior, assessment, now=None, socketio=None):
    """Save an assessment and alert family/caregivers when risk becomes high."""
    now = now or datetime.now()
    last_alert = (
        RiskAssessment.query.filter_by(senior_id=senior.id, alerted=True)
        .order_by(RiskAssessment.created_at.desc())
        .first()
    )
    recently_alerted = bool(
        last_alert and last_alert.created_at
        and now - last_alert.created_at.replace(tzinfo=None) < ALERT_COOLDOWN
    )
    should_alert = assessment["level"] == "high" and not recently_alerted

    # Keep history small: save on level change, on alert, or once a day.
    previous = (
        RiskAssessment.query.filter_by(senior_id=senior.id)
        .order_by(RiskAssessment.created_at.desc())
        .first()
    )
    stale = previous is None or not previous.created_at or (
        now - previous.created_at.replace(tzinfo=None) >= timedelta(hours=24)
    )
    if should_alert or stale or previous.level != assessment["level"]:
        db.session.add(
            RiskAssessment(
                senior_id=senior.id,
                level=assessment["level"],
                score=assessment["score"],
                reasons=json.dumps(assessment["reasons"]),
                alerted=should_alert,
                created_at=now,
            )
        )

    notified = 0
    if should_alert:
        summary = " ".join(assessment["reasons"])
        for person in (u for u in (senior.related_users or []) if not u.flagged):
            db.session.add(
                Message(
                    receiver_id=person.id,
                    sender_id=None,
                    content=f"Health check alert for {senior.username}: {summary} "
                    f"Please check in with them today.",
                    priority="High",
                    message_type="system",
                    timestamp=now,
                )
            )
            notified += 1
    db.session.commit()

    if should_alert and socketio is not None:
        for person in (u for u in (senior.related_users or []) if not u.flagged):
            try:
                socketio.emit(
                    "health_risk_alert",
                    {
                        "senior_id": senior.id,
                        "senior_name": senior.username,
                        "level": assessment["level"],
                        "score": assessment["score"],
                        "reasons": assessment["reasons"],
                    },
                    room=f"user_{person.id}",
                    namespace="/alerts",
                )
            except Exception as exc:
                print(f"[health-risk] socket alert failed: {exc}")
    return notified


def run_risk_checks(now=None, socketio=None):
    """Assess every senior with data; alert when someone becomes high risk."""
    now = now or datetime.now()
    alerted = 0
    for senior in _seniors_to_check():
        assessment = assess(senior, now)
        if assessment["level"] == "insufficient_data":
            continue
        alerted += save_and_alert(senior, assessment, now, socketio)
    return alerted
