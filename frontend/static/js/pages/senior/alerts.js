// Senior Alerts Page (not modal)
Vue.component("alerts-page", {
  name: "alerts-page",
  data() {
    return {
      alerts: [],
      loading: false,
      filter: 'all',
      search: '',
      dismissing: {}  // Track which alerts are being dismissed
    };
  },
  computed: {
    filteredAlerts() {
      // Show all alerts including caregiver alerts
      let filtered = this.alerts;
      if (this.filter !== 'all') {
        filtered = filtered.filter(a => a.type === this.filter);
      }
      if (this.search.trim()) {
        const q = this.search.trim().toLowerCase();
        filtered = filtered.filter(a => (a.message && a.message.toLowerCase().includes(q)) || (a.from && a.from.toLowerCase().includes(q)));
      }
      return filtered;
    }
  },
  mounted() {
    this.fetchAlerts();
    this.setupWebSocket();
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
        
        // Listen for caregiver alarm notifications
        socket.on("alarm_notification", (data) => {
          this.alerts.unshift({
            id: `alarm-${data.id}`,
            type: 'caregiver',
            message: `🚨 ${data.subject}: ${data.content}`,
            from: data.sender_name,
            date: new Date(data.timestamp).toISOString().split('T')[0],
            time: new Date(data.timestamp).toTimeString().slice(0, 5),
            priority: data.priority,
            timestamp: data.timestamp
          });
        });
      }
    },
    formatDate(dateString) {
      if (!dateString || dateString === 'null' || dateString === 'undefined') return 'Today';
      try {
        // Handle ISO date strings
        if (dateString.includes('T')) {
          return new Date(dateString).toLocaleDateString();
        }
        // Handle YYYY-MM-DD format
        return new Date(dateString + 'T00:00:00').toLocaleDateString();
      } catch (e) {
        console.warn('Date formatting error:', e);
        return 'Today';
      }
    },
    formatTime(timeString) {
      if (!timeString || timeString === 'null' || timeString === 'undefined') return '';
      try {
        // Handle HH:MM format
        if (timeString.includes(':') && !timeString.includes('T')) {
          const [hours, minutes] = timeString.split(':');
          const date = new Date();
          date.setHours(parseInt(hours), parseInt(minutes), 0, 0);
          return date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        }
        // Handle full timestamp
        return new Date(timeString).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
      } catch (e) {
        console.warn('Time formatting error:', e);
        return timeString;
      }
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
    async dismissAlert(alert) {
      this.$set(this.dismissing, alert.id, true);
      try {
        const response = await fetch("/api/v1/user/dismiss-alert", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
          body: JSON.stringify({ alert_id: alert.id })
        });
        
        if (response.ok) {
          // Remove the alert from the local array
          this.alerts = this.alerts.filter(a => a.id !== alert.id);
          console.log('Alert dismissed successfully');
        } else {
          const data = await response.json();
          console.error("Error dismissing alert:", data);
          alert('Failed to dismiss alert');
        }
      } catch (error) {
        console.error("Error dismissing alert:", error);
        alert('Failed to dismiss alert');
      } finally {
        this.$set(this.dismissing, alert.id, false);
      }
    }
  },
  template: `
    <div class="container py-5">
      <div class="d-flex flex-column flex-md-row justify-content-between align-items-center mb-4 gap-3">
        <h2 class="fw-bold mb-0 text-center text-md-left"><i class="fa fa-bell me-2"></i>Alerts & Notifications</h2>
        <div class="d-flex gap-2 align-items-center mt-3 mt-md-0">
          <input v-model="search" class="form-control me-2" style="min-width: 200px;" placeholder="Search alerts...">
          <div class="btn-group" role="group">
            <button class="btn btn-outline-secondary" :class="{active: filter==='all'}" @click="filter='all'">All</button>
            <button class="btn btn-outline-danger" :class="{active: filter==='missed'}" @click="filter='missed'">Missed</button>
            <button class="btn btn-outline-primary" :class="{active: filter==='caregiver'}" @click="filter='caregiver'">Caregiver</button>
            <button class="btn btn-outline-info" :class="{active: filter==='family'}" @click="filter='family'">Family</button>
            <button class="btn btn-outline-warning" :class="{active: filter==='reminder'}" @click="filter='reminder'">Reminder</button>
          </div>
        </div>
      </div>
      <div v-if="loading" class="text-center py-5">
        <div class="spinner-border text-primary"></div>
        <p class="text-dark mt-2">Loading alerts...</p>
      </div>
      <transition-group name="fade" tag="div">
        <div v-for="alert in filteredAlerts" :key="alert.id" :class="['alert-card', alert.type, 'fade-item']">
          <div class="alert-icon">
            <i :class="getAlertIcon(alert.type)"></i>
          </div>
          <div class="flex-grow-1">
            <div class="alert-title">{{ getAlertTitle(alert) }}</div>
            <div class="alert-message">{{ alert.message }}</div>
            <div class="alert-meta">
              <span v-if="alert.from">From: <b>{{ alert.from }}</b></span>
              <span v-if="alert.date"> &middot; {{ formatDate(alert.date) }}</span>
              <span v-if="alert.time">, {{ formatTime(alert.time) }}</span>
            </div>
          </div>
          <div class="alert-actions">
            <button 
              class="btn btn-sm btn-outline-secondary" 
              @click="dismissAlert(alert)"
              :disabled="dismissing[alert.id]"
              title="Dismiss alert">
              <span v-if="dismissing[alert.id]" class="spinner-border spinner-border-sm me-1"></span>
              <i v-else class="fa fa-times me-1"></i>
              {{ dismissing[alert.id] ? 'Dismissing...' : 'Dismiss' }}
            </button>
          </div>
        </div>
      </transition-group>
      <div v-if="!loading && filteredAlerts.length === 0" class="text-center py-5">
        <img src="/static/nothing_here.jpeg" alt="No alerts" style="max-width: 180px; opacity: 0.7;" class="mb-3">
        <p class="text-muted">No alerts found. Try changing the filter or search above.</p>
      </div>
    </div>
  `
});
