# Saathi - Senior Care Management System

## Overview

**Saathi** is a web └── frontend/             # Web interface
    ├── static/           # CSS, JS, images
    └── templates/        # HTML templates
```

## New Invitation System Features

### Enhanced Family Connections
The system now supports a sophisticated invitation system that allows both seniors and family members to connect with each other through email-based invitations.

### Key Features:
1. **Email-Based Invitations**: Send invites using email addresses instead of requiring existing user IDs
2. **Specific Relationship Types**: Support for detailed relationships such as:
   - Son, Daughter
   - Father, Mother
   - Grandfather, Grandmother
   - Brother, Sister, Uncle, Aunt
   - Nephew, Niece, Cousin
   - Other family member

3. **Custom Messages**: Add personal messages to invitations for a more meaningful connection
4. **Bidirectional Invites**: Both seniors and family members can initiate connections
5. **Improved UI**: Modern, user-friendly interface for managing invitations

### How to Use:
1. **For Seniors**: Click "Manage Settings" → Use invite buttons to send invites by email
2. **For Family Members**: Click "Manage Invites" → Send family connection requests
3. **Accepting Invites**: View pending invitations and accept/decline with one click

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Commit changes: `git commit -m "Add feature"`n that helps families, caregivers, and seniors stay connected. It provides tools for medication management, emergency alerts, and care scheduling.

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

## Technology Used

- **Backend**: Flask (Python), SQLite database
- **Frontend**: Vue.js, Bootstrap, Font Awesome
- **Authentication**: JWT tokens
- **Voice**: AssemblyAI, Google Text-to-Speech

## Installation

### Requirements
- Python 3.8+
- Git

### Setup Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/Prashasti-Sarraf/soft-engg-project-may-2025-se-May-37.git
   cd soft-engg-project-may-2025-se-May-37
   ```

2. **Create virtual environment**
   ```bash
   python -m venv venv
   venv\Scripts\activate    # Windows
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the application**
   ```bash
   python app.py
   ```

5. **Open in browser**
   - Go to `http://localhost:5000`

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
