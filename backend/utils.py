from datetime import datetime, timedelta, timezone

def should_trigger(reminder, now):
    if not reminder.time:
        return False

    scheduled_datetime = datetime.combine(now.date(), reminder.time, tzinfo=timezone.utc)

    #If it's already marked done, do not trigger until next cycle.
    if reminder.is_done:
        # Reset done status .
        if reminder.frequency == "daily" and reminder.last_triggered and now.date() > reminder.last_triggered.date():
            reminder.is_done = False
        elif reminder.frequency == "weekly" and reminder.last_triggered:
            if (now.date() - reminder.last_triggered.date()).days >= 7:
                reminder.is_done = False 
        elif reminder.frequency == "once":
            pass  # Once: leave as done.
        return False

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
