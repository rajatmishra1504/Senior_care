# import eventlet
# eventlet.monkey_patch()
from backend import create_app,socketio
from flask import send_from_directory, abort, render_template_string
app = create_app()

@app.route("/static/<path:filename>")
def serve_static(filename):
    return send_from_directory("frontend/static", filename)

# Specific route for voice assistant (before catch-all)
@app.route("/voice-assistant")
def voice_assistant():
    try:
        # Read and serve the voice assistant HTML file
        with open("frontend/templates/voice-assistant.html", "r", encoding="utf-8") as f:
            content = f.read()
        return content
    except Exception as e:
        print(f"Error serving voice-assistant.html: {e}")
        return f"<h1>Voice Assistant Unavailable</h1><p>Error: {str(e)}</p>", 404

@app.route("/voice-assistant/")
def voice_assistant_slash():
    return voice_assistant()

# Audio test page for debugging
@app.route("/audio-test")
def audio_test():
    try:
        with open("frontend/templates/audio-test.html", "r", encoding="utf-8") as f:
            content = f.read()
        return content
    except Exception as e:
        print(f"Error serving audio-test.html: {e}")
        return f"<h1>Audio Test Unavailable</h1><p>Error: {str(e)}</p>", 404

# Calling demo page
@app.route("/calling-demo")
def calling_demo():
    try:
        with open("frontend/templates/calling_demo.html", "r", encoding="utf-8") as f:
            content = f.read()
        return content
    except Exception as e:
        print(f"Error serving calling_demo.html: {e}")
        return f"<h1>Calling Demo Unavailable</h1><p>Error: {str(e)}</p>", 404

# Serve index.html for all unknown routes except static/js/css and API routes
@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_vue(path):
    # Don't handle voice-assistant - let specific routes handle it
    if path == "voice-assistant" or path == "voice-assistant/":
        return  # Let the specific routes handle these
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
    import os
    socketio.run(
        app,
        host=os.environ.get("HOST", "127.0.0.1"),
        port=int(os.environ.get("PORT", "5000")),
        debug=app.config.get("DEBUG", False),
    )
