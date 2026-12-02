"""Public information for the About, Privacy and Terms pages.

GET /api/v1/app-info
Who runs this copy of Saathi and how to reach them comes from environment
variables, so the pages never show invented contact details.
"""
from flask import Blueprint, jsonify

from backend.config import Config

public_bp = Blueprint("public", __name__, url_prefix="/api/v1")


@public_bp.route("/app-info", methods=["GET"])
def app_info():
    return jsonify({
        "app_name": Config.APP_NAME,
        "operator_name": Config.OPERATOR_NAME,
        "operator_address": Config.OPERATOR_ADDRESS,
        "support_email": Config.SUPPORT_EMAIL,
        "support_phone": Config.SUPPORT_PHONE,
        "grievance_officer": Config.GRIEVANCE_OFFICER,
        "policy_updated": Config.POLICY_UPDATED,
        "configured": bool(Config.OPERATOR_NAME and Config.SUPPORT_EMAIL),
    })
