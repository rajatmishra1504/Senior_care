# import eventlet
# eventlet.monkey_patch()
from backend import create_app,socketio
from flask import send_from_directory, abort
app = create_app()

@app.route("/static/<path:filename>")
def serve_static(filename):
    return send_from_directory("frontend/static", filename)


# Serve index.html for all unknown routes except static/js/css and API routes
@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_vue(path):
    # Don't handle API routes - let Flask's routing handle them
    if path and path.startswith("api/"):
        abort(404)  # This will let other routes handle the request
    if path and ("static/" in path or "js/" in path or "css/" in path):
        return send_from_directory("frontend/static", path)
    return send_from_directory("frontend/templates", "index.html")

if __name__ == "__main__":
    # Start missed reminder background thread
    from backend.socket_io import missed_reminder_background_thread
    import threading
    threading.Thread(target=missed_reminder_background_thread, args=(app,), daemon=True).start()
    socketio.run(app, debug=True)
