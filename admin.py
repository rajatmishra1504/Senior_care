from flask import Blueprint, request, jsonify
from backend.models import db, User, Role, EmergencyAlert, JWTBlacklist, FeatureUsage, InfoPage
from backend.utils import hash_password
from datetime import datetime, timedelta
from sqlalchemy import func

admin_bp = Blueprint('admin_bp', __name__, url_prefix='/admin')

@admin_bp.route('/users', methods=['GET'])
def get_users():
    role = request.args.get('role')
    query = User.query
    if role:
        query = query.join(Role).filter(Role.name == role)
    users = query.all()
    return jsonify([
        {
            'id': u.id,
            'name': u.username,
            'email': u.email,
            'role': u.role.name,
            'last_login': u.last_login,
            'is_active': u.is_active
        } for u in users
    ])

@admin_bp.route('/users/<int:user_id>/status', methods=['PATCH'])
def toggle_user_status(user_id):
    user = User.query.get_or_404(user_id)
    user.is_active = not user.is_active
    db.session.commit()
    return jsonify({'status': 'success', 'is_active': user.is_active})

@admin_bp.route('/users/<int:user_id>/reset-password', methods=['POST'])
def reset_password(user_id):
    data = request.get_json()
    new_password = data.get('password')
    user = User.query.get_or_404(user_id)
    user.password = hash_password(new_password)
    db.session.commit()
    return jsonify({'status': 'password reset'})

@admin_bp.route('/add-admin', methods=['POST'])
def add_admin():
    data = request.get_json()
    role = Role.query.filter_by(name='admin').first()
    if not role:
        role = Role(name='admin', description='Admin')
        db.session.add(role)
        db.session.commit()

    user = User(
        username=data['username'],
        email=data['email'],
        password=hash_password(data['password']),
        role=role
    )
    db.session.add(user)
    db.session.commit()
    return jsonify({'status': 'admin added'})

@admin_bp.route('/stats/users', methods=['GET'])
def user_stats():
    total = User.query.count()
    active = User.query.filter_by(is_active=True).count()
    inactive = total - active
    return jsonify({'total': total, 'active': active, 'inactive': inactive})

@admin_bp.route('/stats/emergency-alerts', methods=['GET'])
def alert_stats():
    today = datetime.utcnow().date()
    week_ago = today - timedelta(days=7)

    daily = EmergencyAlert.query.filter(func.date(EmergencyAlert.timestamp) == today).count()
    weekly = EmergencyAlert.query.filter(EmergencyAlert.timestamp >= week_ago).count()
    return jsonify({'daily': daily, 'weekly': weekly})

@admin_bp.route('/stats/age-distribution', methods=['GET'])
def age_distribution():
    age_groups = {
        '<30': 0,
        '30-50': 0,
        '50-70': 0,
        '>70': 0
    }
    users = User.query.all()
    for u in users:
        age = u.age or 0
        if age < 30:
            age_groups['<30'] += 1
        elif age <= 50:
            age_groups['30-50'] += 1
        elif age <= 70:
            age_groups['50-70'] += 1
        else:
            age_groups['>70'] += 1
    return jsonify(age_groups)

@admin_bp.route('/stats/role-distribution', methods=['GET'])
def role_distribution():
    data = db.session.query(Role.name, func.count(User.id)).join(User).group_by(Role.name).all()
    return jsonify({r: c for r, c in data})

@admin_bp.route('/stats/feature-usage', methods=['GET'])
def feature_usage():
    data = db.session.query(FeatureUsage.feature_name, func.count()).group_by(FeatureUsage.feature_name).all()
    return jsonify({f: c for f, c in data})

@admin_bp.route('/stats/geo-distribution', methods=['GET'])
def geo_distribution():
    data = db.session.query(User.city, func.count()).group_by(User.city).all()
    return jsonify({city: count for city, count in data})

@admin_bp.route('/emergency-alerts', methods=['GET'])
def list_alerts():
    alerts = EmergencyAlert.query.order_by(EmergencyAlert.timestamp.desc()).all()
    return jsonify([
        {
            'id': a.id,
            'timestamp': a.timestamp,
            'status': a.status,
            'senior': a.senior.username,
            'caregiver': a.caregiver.username if a.caregiver else None
        } for a in alerts
    ])

@admin_bp.route('/emergency-alerts/<int:alert_id>/resolve', methods=['PATCH'])
def resolve_alert(alert_id):
    alert = EmergencyAlert.query.get_or_404(alert_id)
    alert.status = 'resolved'
    db.session.commit()
    return jsonify({'status': 'resolved'})

@admin_bp.route('/status', methods=['GET'])
def status():
    return jsonify({'status': 'OK', 'timestamp': datetime.utcnow().isoformat()})

@admin_bp.route('/jwt-blacklist', methods=['GET'])
def jwt_blacklist():
    tokens = JWTBlacklist.query.order_by(JWTBlacklist.timestamp.desc()).all()
    return jsonify([
        {'jti': t.jti, 'timestamp': t.timestamp} for t in tokens
    ])

@admin_bp.route('/roles', methods=['GET', 'POST'])
def manage_roles():
    if request.method == 'POST':
        data = request.get_json()
        role = Role(name=data['name'], description=data.get('description'))
        db.session.add(role)
        db.session.commit()
        return jsonify({'status': 'role created'})
    roles = Role.query.all()
    return jsonify([{ 'id': r.id, 'name': r.name, 'description': r.description } for r in roles])

@admin_bp.route('/info', methods=['GET', 'POST'])
def manage_info():
    if request.method == 'POST':
        data = request.get_json()
        page = InfoPage(title=data['title'], content=data['content'])
        db.session.add(page)
        db.session.commit()
        return jsonify({'status': 'page created'})
    pages = InfoPage.query.all()
    return jsonify([{ 'id': p.id, 'title': p.title, 'content': p.content } for p in pages])
