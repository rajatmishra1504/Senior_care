Vue.component("senior-alerts", {
  data() {
    return {
      alerts: [],
      loading: false,
      showModal: false
    };
  },
  mounted() {
    this.fetchAlerts();
    this.setupWebSocket();
    // Apply global display settings
    if (window.DisplaySettings) {
      window.DisplaySettings.applySettings();
    }
  },
  methods: {
    async fetchAlerts() {
      this.loading = true;
      try {
        const response = await fetch("/api/v1/user/senior-alerts", {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const data = await response.json();
        this.alerts = data.alerts || [];
      } catch (error) {
        console.error("Error fetching alerts:", error);
      } finally {
        this.loading = false;
      }
    },
    setupWebSocket() {
      if (typeof socket !== 'undefined') {
        socket.on("senior_alert", (data) => {
          this.alerts.unshift(data);
        });
      }
    },
    formatDate(dateString) {
      return new Date(dateString).toLocaleDateString();
    },
    formatTime(timeString) {
      return new Date(timeString).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    },
    getAlertIcon(type) {
      switch(type) {
        case 'missed': return 'fa fa-exclamation-circle text-danger';
        case 'caregiver': return 'fa fa-user-nurse text-primary';
        case 'family': return 'fa fa-users text-info';
        case 'reminder': return 'fa fa-bell text-warning';
        default: return 'fa fa-info-circle text-secondary';
      }
    },
    getAlertTitle(alert) {
      if(alert.type === 'missed') return 'Missed Activity';
      if(alert.type === 'caregiver') return 'Caregiver Alert';
      if(alert.type === 'family') return 'Family Alert';
      if(alert.type === 'reminder') return 'Reminder';
      return 'Alert';
    },
    openModal() {
      this.showModal = true;
    },
    closeModal() {
      this.showModal = false;
    }
  },
  template: `
    <div style="display: inline-block; position: relative;">
      <button class="btn btn-light position-relative" @click="openModal" style="border-radius: 50%; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
        <i class="fa fa-bell fa-lg"></i>
        <span v-if="alerts.length" class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">{{ alerts.length }}</span>
      </button>
      <div v-if="showModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(248, 248, 248, 0.8); backdrop-filter: blur(6px);">
        <div class="modal-dialog modal-dialog-centered modal-lg">
          <div class="modal-content" style="background: linear-gradient(120deg, var(--app-primary-color, #a1c4fd) 0%, var(--app-secondary-color, #c2e9fb) 100%); border-radius: 16px; border: none; box-shadow: 0 10px 30px rgba(0,0,0,0.2); font-size: var(--app-font-size, 16px); opacity: var(--app-brightness, 1.0);">
            <div class="modal-header border-0">
              <h5 class="modal-title text-dark fw-bold"><i class="fa fa-bell me-2"></i>Alerts & Notifications</h5>
              <button type="button" class="btn-close" @click="closeModal"></button>
            </div>
            <div class="modal-body" style="max-height: 500px; overflow-y: auto;">
              <div v-if="loading" class="text-center py-4">
                <div class="spinner-border text-primary"></div>
                <p class="text-dark mt-2">Loading alerts...</p>
              </div>
              <div v-else-if="alerts.length">
                <div v-for="alert in alerts" :key="alert.id" class="card mb-2 shadow-sm" :class="{'border-danger': alert.type === 'missed', 'border-primary': alert.type === 'caregiver', 'border-info': alert.type === 'family'}">
                  <div class="card-body d-flex align-items-center">
                    <div class="me-3">
                      <i :class="getAlertIcon(alert.type)" style="font-size: 1.7em;"></i>
                    </div>
                    <div class="flex-grow-1">
                      <h6 class="mb-1 fw-bold">{{ getAlertTitle(alert) }}</h6>
                      <div class="text-muted small">{{ alert.message }}</div>
                      <div class="small mt-1">
                        <span v-if="alert.from">From: <strong>{{ alert.from }}</strong></span>
                        <span v-if="alert.date"> | {{ formatDate(alert.date) }}</span>
                        <span v-if="alert.time">, {{ formatTime(alert.time) }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div v-else class="text-center py-4">
                <i class="fa fa-bell fa-3x text-muted mb-3"></i>
                <p class="text-muted">No alerts at the moment. Stay tuned for important updates from your caregivers and family.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
});
