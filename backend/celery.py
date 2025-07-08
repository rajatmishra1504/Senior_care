from celery import Celery
from backend.config import Config

def make_celery(app_name=__name__):
    celery = Celery(
        app_name,
        broker=Config.CELERY_BROKER_URL,
        backend=Config.CELERY_RESULT_BACKEND,
        include=["backend.tasks.reminder_tasks"]
    )
    celery.conf.timezone = "UTC"

    celery.conf.beat_schedule = {
        'check-and-send-reminders-every-minute': {
            'task': 'backend.tasks.check_and_send_reminders',
            'schedule': 60.0,  
        },
    }

    return celery

celery = make_celery()
