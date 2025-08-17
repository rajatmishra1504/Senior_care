# Saathi - Senior Care Management System

## Overview

**Saathi** is a comprehensive web application that helps families, caregivers, and seniors stay connected. It provides tools for medication management, emergency alerts, care scheduling, and enhanced communication features.

## Features

### User Roles
- **Family**: Monitor senior members and receive alerts
- **Caregiver**: Manage medications, schedules, and emergencies
- **Senior**: Access tutorials, settings, and health resources

### Key Features
- Medicine scheduling and reminders
- Emergency alert system
- Call scheduling
- **Enhanced Invitation System** - Send invites by email with custom messages and specific relationships
- **Bidirectional Family Connections** - Both seniors and family members can invite each other
- **Detailed Relationship Types** - Support for specific relationships (son, daughter, father, mother, etc.)
- User-friendly interface with consistent design
- Voice processing capabilities

### Latest Feature Updates

#### 🎥 **Video Calling System**
- **Jitsi Meet Integration**: High-quality video calls for family-senior communication
- **Emergency Video Calls**: Instant video calling during emergencies with email invitations
- **Call Scheduling**: Schedule video calls with automatic reminders
- **Contact Management**: Real-time contact loading with profile pictures and details
- **Multi-platform Support**: Works on desktop and mobile browsers

#### 🏠 **Enhanced Family Dashboard**
- **Family Care Hub**: Centralized access to explore and educational features
- **Real-time Alerts**: Emergency and message alerts with badge notifications
- **Connected Seniors View**: Visual cards showing all connected senior family members
- **Quick Actions**: Direct calling, messaging, and profile viewing capabilities

#### 📚 **Educational Resources for Family Caregivers**
- **Caregiver Care Blogs**: 8+ comprehensive articles on caregiving best practices
- **Topics Covered**:
  - Understanding and preventing caregiver burnout
  - Creating safe home environments for seniors
  - Nutrition planning for elderly family members
  - Communication strategies with memory loss
  - Medication management and safety
  - Building support networks
  - Legal and financial planning
  - Technology tools for remote monitoring

#### 🔍 **Family Explore Features**
- **Latest News**: Stay updated with current events
- **Weather Updates**: Real-time weather information
- **Health Tips**: Wellness and health information
- **Family Activities**: Ideas for family bonding
- **Tech Help**: Technology tutorials and tips
- **Financial Tips**: Budgeting and financial planning advice

#### 🔔 **Advanced Alert System**
- **Real-time Notifications**: Instant emergency and message alerts
- **Socket.IO Integration**: Live updates without page refresh
- **Alert History**: Track and manage all notifications
- **Priority Levels**: Different alert types with visual indicators

#### 📱 **Enhanced User Experience**
- **Responsive Design**: Optimized for all screen sizes
- **Modern UI Components**: Card-based layouts with hover effects
- **Gradient Styling**: Professional visual design
- **Accessibility Features**: Senior-friendly interface design

### Enhanced Family Connections & Invitation System

#### Key Features:
1. **Email-Based Invitations**: Send invites using email addresses instead of requiring existing user IDs
2. **Specific Relationship Types**: Support for detailed relationships such as:
   - Son, Daughter, Father, Mother
   - Grandfather, Grandmother
   - Brother, Sister, Uncle, Aunt
   - Nephew, Niece, Cousin
   - Other family member

3. **Custom Messages**: Add personal messages to invitations for a more meaningful connection
4. **Bidirectional Invites**: Both seniors and family members can initiate connections
5. **Improved UI**: Modern, user-friendly interface for managing invitations

#### How to Use:
1. **For Seniors**: Click "Manage Settings" → Use invite buttons to send invites by email
2. **For Family Members**: Click "Manage Invites" → Send family connection requests
3. **Accepting Invites**: View pending invitations and accept/decline with one click

## Technology Stack

### Backend Technologies
- **Flask 3.0.0**: Python web framework
- **SQLAlchemy 2.0.22**: Database ORM
- **Flask-SocketIO 5.5.1**: Real-time communication
- **Flask-JWT-Extended 4.7.1**: Authentication
- **Flask-Mail 0.10.0**: Email functionality
- **SQLite**: Database storage

### Frontend Technologies
- **Vue.js 2**: JavaScript framework for reactive UI
- **Bootstrap 5**: CSS framework for responsive design
- **Font Awesome**: Icon library
- **Socket.IO Client**: Real-time communication

### External Integrations
- **Jitsi Meet**: Video calling platform
- **AssemblyAI**: Voice processing
- **Google Text-to-Speech**: Voice synthesis
- **SMTP**: Email delivery system

### Development Tools
- **Flask-Migrate**: Database migrations
- **Werkzeug 3.1.3**: WSGI utility library
- **Python 3.8+**: Programming language

## Installation & Setup

### Prerequisites
- Python 3.8 or higher
- Git
- A modern web browser (Chrome, Firefox, Safari, Edge)

### Quick Start

1. **Clone the Repository**
   ```bash
   git clone https://github.com/Prashasti-Sarraf/soft-engg-project-may-2025-se-May-37.git
   cd soft-engg-project-may-2025-se-May-37
   ```

2. **Set Up Virtual Environment**
   ```bash
   # Windows
   python -m venv venv
   venv\Scripts\activate
   
   # Linux/Mac
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install Dependencies**
   ```bash
   pip install -r requirements_updated.txt
   ```

4. **Initialize Database**
   ```bash
   python migrate_database.py
   ```

5. **Run the Application**
   ```bash
   python app.py
   ```

6. **Access the Application**
   - Open your browser and go to `http://127.0.0.1:5000`
   - Register as Family, Caregiver, or Senior user
   - Start exploring the features!

### Configuration Options

The application can be configured through environment variables or by modifying `backend/config.py`:

- **Database URL**: SQLite database location
- **JWT Secret**: Security key for authentication
- **Mail Settings**: SMTP configuration for email features
- **Socket.IO Settings**: Real-time communication configuration

5. **Open in browser**
   - Go to `http://127.0.0.1:5000`

## User Guide

### For Family Members
1. **Dashboard Overview**: View connected seniors, alerts, and quick actions
2. **Video Calling**: 
   - Click "Call" button on senior cards for instant video calls
   - Use emergency calling for urgent situations
   - Schedule calls through the appointment system
3. **Educational Resources**: Access caregiver care tips and best practices
4. **Explore Features**: Stay informed with news, weather, and health tips
5. **Messaging**: Send and receive real-time messages with seniors and caregivers

### For Seniors
1. **Dashboard Features**: Access reminders, explore content, and communication tools
2. **Explore Page**: Discover news, weather, entertainment, and health information
3. **Video Calling**: Receive and make video calls with family members
4. **Voice Assistant**: Use voice commands for hands-free interaction
5. **Settings Management**: Update profile and manage family connections

### For Caregivers
1. **Medication Management**: Create and monitor medicine schedules
2. **Emergency Alerts**: Receive and respond to senior emergencies
3. **Call Scheduling**: Manage appointment and call schedules
4. **Patient Monitoring**: Track senior health and activity status
5. **Family Communication**: Coordinate care with family members

## API Documentation

### Authentication
- `POST /api/v1/auth/login` - User login
- `POST /api/v1/auth/register` - User registration
- `POST /api/v1/auth/logout` - User logout

### User Management
- `GET /api/v1/user/me` - Get current user profile
- `PUT /api/v1/user/me` - Update user profile
- `GET /api/v1/user/family-dashboard` - Family dashboard data

### Communication
- `GET /api/v1/emergency/contacts` - Get emergency contacts
- `POST /api/v1/emergency/invite` - Send emergency call invitation
- `GET /api/v1/relationship/connected` - Get connected users

### Real-time Features
- **Socket.IO Events**:
  - `emergency_alert` - Emergency notifications
  - `reminder_notification` - Reminder alerts
  - `message_notification` - Chat messages

## Usage

1. **Register** - Create account (Family, Caregiver, or Senior)
2. **Login** - Access your dashboard
3. **Explore** - Use the features based on your role

## Project Structure

```
saathi/
├── app.py                 # Main application
├── requirements.txt       # Dependencies
├── backend/               # Python backend code
│   ├── models.py         # Database models
│   ├── config.py         # Settings
│   └── routes/           # API endpoints
└── frontend/             # Web interface
    ├── static/           # CSS, JS, images
    └── templates/        # HTML templates
```

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Commit changes: `git commit -m "Add feature"`
4. Push to branch: `git push origin feature-name`
5. Open a Pull Request
