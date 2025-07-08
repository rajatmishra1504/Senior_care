from datetime import datetime, timedelta, timezone

def should_trigger(reminder, now):
    if not reminder.time:
        return False

    scheduled_datetime = datetime.combine(now.date(), reminder.time, tzinfo=timezone.utc)

    if reminder.frequency == "daily":
        if reminder.last_triggered:
            return now.date() > reminder.last_triggered.date()
        return now >= scheduled_datetime

    elif reminder.frequency == "weekly":
        if reminder.last_triggered:
            return (now.date() - reminder.last_triggered.date()).days >= 7
        return now >= scheduled_datetime

    elif reminder.frequency == "once":
        if reminder.last_triggered:
            return False
        return now >= scheduled_datetime

    return False
