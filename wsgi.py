"""Production entry point.

Run with:
    python wsgi.py

Uses eventlet's production web server via Flask-SocketIO. Run one process
only: Socket.IO rooms and the reminder thread live in memory.
"""
import eventlet

eventlet.monkey_patch()

import os  # noqa: E402

from app import app  # noqa: E402
from backend import socketio  # noqa: E402
from backend.socket_io import missed_reminder_background_thread  # noqa: E402

if __name__ == "__main__":
    socketio.start_background_task(missed_reminder_background_thread, app)
    if app.config.get('FCM_PROJECT_ID'):
        from backend.services.push import push_background
        socketio.start_background_task(push_background, app, socketio)
    socketio.run(
        app,
        host=os.environ.get("HOST", "0.0.0.0"),
        port=int(os.environ.get("PORT", "8000")),
        debug=False,
        log_output=False,
    )
