"""Sending email (password resets, emergency invitations) through SMTP settings."""
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from backend.config import Config


def email_configured():
    return bool(Config.SMTP_USERNAME and Config.SMTP_PASSWORD)


def send_email(to, subject, text, html=None):
    """Send an email. Returns True on success, False if not configured or it failed."""
    if not email_configured():
        print(f"[email] not sent to {to!r}: SMTP_USERNAME/SMTP_PASSWORD not set")
        return False
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{Config.APP_NAME} <{Config.SMTP_USERNAME}>"
    msg["To"] = to
    msg.attach(MIMEText(text, "plain", "utf-8"))
    if html:
        msg.attach(MIMEText(html, "html", "utf-8"))
    try:
        with smtplib.SMTP(Config.SMTP_SERVER, Config.SMTP_PORT, timeout=15) as server:
            server.starttls()
            server.login(Config.SMTP_USERNAME, Config.SMTP_PASSWORD)
            server.sendmail(Config.SMTP_USERNAME, [to], msg.as_string())
        return True
    except Exception as exc:
        print(f"[email] sending to {to!r} failed: {exc}")
        return False
