Vue.component("message-alerts", {
  name: "message-alerts",
  mounted() {
    // Automatically load alerts and statistics when the component is mounted
    this.loadAlerts();
    this.loadStatistics && this.loadStatistics();
    this.initSocket && this.initSocket();
  },
  data() {
    return {
      loading: true,
      alerts: [],
      selectedAlert: null,
      showMessageModal: false,
      showPingModal: false,
      stats: {
        unread_alerts: 0,
        today_alerts: 0,
        total_seniors: 0
      }
    };
  },
  beforeDestroy() {
    if (this.socket) {
      this.socket.disconnect();
    }
  },

  methods: {
    initSocket() {
      // Use the same token as API
      const token = sessionStorage.getItem('token');
      if (!token || !window.io) return;
      this.socket = window.io('/alerts', {
        path: '/socket.io',
        transports: ['websocket'],
        auth: { token }
      });

      this.socket.on('connect', () => {
        // console.log('Socket connected for alerts');
      });

      this.socket.on('reminder_notification', (data) => {
        if (data.type === 'reminder_missed') {
          // Instead of adding a temp alert, reload from backend for accuracy
          this.loadAlerts();
          this.loadStatistics && this.loadStatistics();
          this.showAlert('Missed reminder alert received!', 'info');
        }
      });

      this.socket.on('disconnect', () => {
        // console.log('Socket disconnected for alerts');
      });
    },
    async loadAlerts() {
      this.loading = true;
      try {
        const response = await fetch('/api/v1/message-alerts/missed-reminders', {
          headers: {
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          }
        });

        if (response.ok) {
          const data = await response.json();
          this.alerts = data.alerts || [];
        } else {
          this.showAlert('Error loading alerts', 'error');
        }
      } catch (error) {
        console.error('Error loading alerts:', error);
        this.showAlert('Error loading alerts', 'error');
      } finally {
        this.loading = false;
      }
    },
    async loadStatistics() {
      try {
        const response = await fetch('/api/v1/message-alerts/alert-statistics', {
          headers: {
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          }
        });

        if (response.ok) {
          const data = await response.json();
          this.stats = data;
        }
      } catch (error) {
        console.error('Error loading statistics:', error);
      }
    },
    async markAsRead(alert) {
      try {
        const response = await fetch(`/api/v1/message-alerts/mark-read/${alert.id}`, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          }
        });

        if (response.ok) {
          alert.is_read = true;
          this.stats.unread_alerts = Math.max(0, this.stats.unread_alerts - 1);
          this.showAlert('Alert marked as read', 'success');
        }
      } catch (error) {
        console.error('Error marking alert as read:', error);
        this.showAlert('Error updating alert', 'error');
      }
    },
    openMessageModal(alert) {
      this.selectedAlert = alert;
      this.messageForm.content = `Hi ${alert.senior_name}, I noticed you missed your reminder for "${alert.reminder_title}". Please let me know if you need any assistance with your daily activities.`;
      this.showMessageModal = true;
      // Mark as read when caregiver opens to respond
      if (!alert.is_read) {
        this.markAsRead(alert);
      }
    },
    openPingModal(alert) {
      this.selectedAlert = alert;
      this.showPingModal = true;
      // Mark as read when caregiver opens to respond
      if (!alert.is_read) {
        this.markAsRead(alert);
      }
    },
    async sendMessage() {
      if (!this.messageForm.content.trim()) {
        this.showAlert('Please enter a message', 'warning');
        return;
      }
      try {
        const response = await fetch('/api/v1/message-alerts/send-reminder-message', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          },
          body: JSON.stringify({
            senior_id: this.selectedAlert.senior_id,
            content: this.messageForm.content,
            priority: this.messageForm.priority,
            reminder_title: this.selectedAlert.reminder_title
          })
        });
        if (response.ok) {
          this.showAlert('Message sent successfully!', 'success');
          this.closeMessageModal();
        } else {
          const data = await response.json();
          this.showAlert(data.error || 'Error sending message', 'error');
        }
      } catch (error) {
        console.error('Error sending message:', error);
        this.showAlert('Error sending message', 'error');
      }
    },
    async sendPing() {
      try {
        const response = await fetch('/api/v1/message-alerts/ping-senior', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          },
          body: JSON.stringify({
            senior_id: this.selectedAlert.senior_id,
            ping_type: this.pingForm.ping_type
          })
        });
        if (response.ok) {
          this.showAlert('Ping sent successfully!', 'success');
          this.closePingModal();
        } else {
          const data = await response.json();
          this.showAlert(data.error || 'Error sending ping', 'error');
        }
      } catch (error) {
        console.error('Error sending ping:', error);
        this.showAlert('Error sending ping', 'error');
      }
    },
    goToSeniorProfile(alert) {
      if (alert.senior_id) {
        this.$router.push(`/senior/${alert.senior_id}`);
      } else {
        this.showAlert('Senior profile not available', 'warning');
      }
    },
    closeMessageModal() {
      this.showMessageModal = false;
      this.selectedAlert = null;
      this.messageForm.content = '';
      this.messageForm.priority = 'Medium';
    },
    closePingModal() {
      this.showPingModal = false;
      this.selectedAlert = null;
      this.pingForm.ping_type = 'general';
    },
    formatTimestamp(timestamp) {
      return new Date(timestamp).toLocaleString();
    },
    formatTimeAgo(timestamp) {
      const now = new Date();
      const time = new Date(timestamp);
      const diffMs = now - time;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      return `${diffDays}d ago`;
    },
    showAlert(message, type = 'info') {
      const alertTypes = {
        success: "✅",
        error: "❌", 
        info: "ℹ️",
        warning: "⚠️"
      };
      alert(`${alertTypes[type] || "ℹ️"} ${message}`);
    },
    goBack() {
      this.$router.push('/caregiver/dashboard');
    },
    refreshAlerts() {
      this.loadAlerts();
      this.loadStatistics();
    }
  },
  computed: {
    unreadAlerts() {
      return this.alerts.filter(alert => !alert.is_read);
    },
    readAlerts() {
      return this.alerts.filter(alert => alert.is_read);
    },
    selectedPriorityInfo() {
      return this.priorityOptions.find(p => p.value === this.messageForm.priority);
    },
    selectedPingInfo() {
      return this.pingOptions.find(p => p.value === this.pingForm.ping_type);
    },
    groupedUnreadAlerts() {
    const grouped = {};
    this.alerts.forEach(alert => {
      if (!alert.is_read) {
        if (!grouped[alert.senior_name]) grouped[alert.senior_name] = [];
        grouped[alert.senior_name].push(alert);
      }
    });
    return grouped;
  },
  },
  template: `
    <div style="min-height: 100vh; background: linear-gradient(120deg, #a8edea 0%, #fed6e3 100%); padding: 20px;">
      <div class="container">
        <!-- Header -->
        <div class="d-flex justify-content-between align-items-center mb-4">
          <div>
            <h2 class="text-dark fw-bold mb-1">
              <i class="fa fa-bell me-2" style="color: #e74c3c;"></i>Message Alerts
            </h2>
            <p class="text-muted mb-0">Manage missed reminder notifications and communicate with seniors</p>
          </div>
          <div class="d-flex gap-2">
            <button class="btn btn-outline-primary" @click="refreshAlerts">
              <i class="fa fa-refresh me-1"></i> Refresh
            </button>
            <button class="btn btn-outline-secondary" @click="goBack">
              <i class="fa fa-arrow-left me-1"></i> Back to Dashboard
            </button>
          </div>
        </div>

        <!-- Statistics Cards -->
        <div class="row mb-4">
          <div class="col-md-4 mb-3">
            <div class="card h-100" style="background: linear-gradient(135deg, #ff6b6b 0%, #ee5a52 100%);">
              <div class="card-body text-white text-center">
                <i class="fa fa-exclamation-circle fa-2x mb-2"></i>
                <h4 class="mb-1">{{ stats.unread_alerts }}</h4>
                <p class="mb-0 small">Unread Alerts</p>
              </div>
            </div>
          </div>
          <div class="col-md-4 mb-3">
            <div class="card h-100" style="background: linear-gradient(135deg, #4ecdc4 0%, #44a08d 100%);">
              <div class="card-body text-white text-center">
                <i class="fa fa-calendar-day fa-2x mb-2"></i>
                <h4 class="mb-1">{{ stats.today_alerts }}</h4>
                <p class="mb-0 small">Today's Alerts</p>
              </div>
            </div>
          </div>
          <div class="col-md-4 mb-3">
            <div class="card h-100" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
              <div class="card-body text-white text-center">
                <i class="fa fa-users fa-2x mb-2"></i>
                <h4 class="mb-1">{{ stats.total_seniors }}</h4>
                <p class="mb-0 small">Assigned Seniors</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Loading State -->
        <div v-if="loading" class="text-center py-5">
          <div class="spinner-border text-primary mb-3" style="width: 3rem; height: 3rem;"></div>
          <p class="text-dark">Loading message alerts...</p>
        </div>

        <div v-else>
          <!-- Unread Alerts Section (One Card per Senior) -->
          <div v-if="Object.keys(groupedUnreadAlerts).length > 0">
            <div v-for="(alerts, senior) in groupedUnreadAlerts" :key="senior" class="card mb-4">
              <div class="card-header d-flex justify-content-between align-items-center" style="background: linear-gradient(45deg, #ff6b6b, #ee5a52); color: white;">
                <div>
                  <h5 class="mb-0">
                    <i class="fa fa-user-circle me-2"></i>{{ senior }}
                  </h5>
                  <span class="small">Unread Alerts: {{ alerts.length }}</span>
                </div>
                <button class="btn btn-info" @click="goToSeniorProfile(alerts[0])" :disabled="!alerts[0].senior_id">
                  <i class="fa fa-user me-1"></i>Visit Profile
                </button>
              </div>
              <div class="card-body">
                <div class="row">
                  <div v-for="alert in alerts" :key="alert.id" class="col-lg-6 mb-3">
                    <div class="unread-alert-card h-100">
                      <div class="card-body p-0">
                        <div class="d-flex justify-content-between align-items-start mb-3">
                          <div class="flex-grow-1">
                            <div class="unread-alert-content">{{ alert.content }}</div>
                            <div class="unread-alert-time">
                              <i class="fa fa-clock me-1"></i>{{ formatTimeAgo(alert.timestamp) }}
                            </div>
                          </div>
                        </div>
                        <div class="d-flex flex-column align-items-center mt-3">
                          <div class="btn-group" role="group" aria-label="Alert Actions">
                            <button class="btn btn-sm btn-primary mx-1 alert-action-btn" @click="openMessageModal(alert)" :disabled="!alert.senior_id">
                              <i class="fa fa-paper-plane me-1"></i>Send Message
                            </button>
                            <button class="btn btn-sm btn-outline-secondary mx-1 alert-action-btn" @click="markAsRead(alert)">
                              <i class="fa fa-check me-1"></i>Ignore
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- No Alerts State -->
          <div v-if="alerts.length === 0" class="card">
            <div class="card-body text-center py-5">
              <i class="fa fa-check-circle fa-4x text-success mb-3"></i>
              <h4 class="text-muted">No Alert Messages</h4>
              <p class="text-muted">All seniors are keeping up with their daily activities!</p>
              <button class="btn btn-primary" @click="goBack">
                <i class="fa fa-arrow-left me-1"></i>Back to Dashboard
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  `
});
