Vue.component("message-alerts", {
  name: "message-alerts",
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
      // ...existing code...
    },
    async loadAlerts() {
      this.loading = true;
      try {
        const response = await fetch("/api/v1/message-alerts/missed-reminders", {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
          }
        });
        if (!response.ok) {
          throw new Error("Failed to load alerts");
        }
        const data = await response.json();
        this.alerts = data.alerts || [];
      } catch (error) {
        console.error("Error loading alerts:", error);
        this.alerts = [];
      } finally {
        this.loading = false;
      }
    },
    async loadStatistics() {
      try {
  const response = await fetch("/api/v1/message-alerts/alert-statistics", {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
          }
        });
        if (!response.ok) {
          throw new Error("Failed to load statistics");
        }
        const data = await response.json();
        this.stats.unread_alerts = data.unread_alerts || 0;
        this.stats.today_alerts = data.today_alerts || 0;
        this.stats.total_seniors = data.total_seniors || 0;
      } catch (error) {
        console.error("Error loading statistics:", error);
        this.stats.unread_alerts = 0;
        this.stats.today_alerts = 0;
        this.stats.total_seniors = 0;
      }
    },
    async markAsRead(alert) {
      if (!alert || !alert.id) return;
      try {
        const response = await fetch(`/api/v1/message-alerts/mark-read/${alert.id}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
          }
        });
        if (!response.ok) {
          throw new Error('Failed to delete alert');
        }
        // Remove the alert from the UI immediately
        this.alerts = this.alerts.filter(a => a.id !== alert.id);
        // Optionally refresh statistics
        this.loadStatistics && this.loadStatistics();
      } catch (error) {
        console.error('Error deleting alert:', error);
      }
    },
    openMessageModal(alert) {
      // ...existing code...
    },
    openPingModal(alert) {
      // ...existing code...
    },
    async sendMessage() {
      // ...existing code...
    },
    async sendPing() {
      // ...existing code...
    },
    goToSeniorProfile(alert) {
      // ...existing code...
    },
    closeMessageModal() {
      // ...existing code...
    },
    closePingModal() {
      // ...existing code...
    },
    formatTimestamp(timestamp) {
      // ...existing code...
    },
    formatTimeAgo(timestamp) {
      // ...existing code...
    },
    showAlert(message, type = 'info') {
      // ...existing code...
    },
    goBack() {
      // ...existing code...
    },
    refreshAlerts() {
      // ...existing code...
    },
    getFirstAlertWithSeniorId(alerts) {
      if (!Array.isArray(alerts)) return null;
      return alerts.find(a => a.senior_id);
    },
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
      // Group by both senior_id and senior_name for uniqueness
      const grouped = {};
      this.alerts.forEach(alert => {
        if (!alert.is_read && alert.senior_id && alert.senior_name) {
          const key = `${alert.senior_id}|||${alert.senior_name}`;
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(alert);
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
            <div v-for="(alerts, key) in groupedUnreadAlerts" :key="key" class="card mb-4">
              <div class="card-header d-flex justify-content-between align-items-center visit-profile-header-fix" style="background: linear-gradient(45deg, #ff6b6b, #ee5a52); color: white; position: relative; z-index: 100;">
                <div>
                  <h5 class="mb-0">
                    <i class="fa fa-user-circle me-2"></i>{{ key.split('|||')[1] }}
                  </h5>
                  <span class="small">Unread Alerts: {{ alerts.length }}</span>
                </div>
                <router-link
                  class="btn btn-info visit-profile-link-fix"
                  :to="'/senior/' + key.split('|||')[0]"
                  tabindex="0"
                >
                  <i class="fa fa-user me-1"></i>Visit Profile
                </router-link>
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
