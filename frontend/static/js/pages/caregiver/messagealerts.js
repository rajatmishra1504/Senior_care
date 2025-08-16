Vue.component("message-alerts", {
  data() {
    return {
      loading: true,
      error: null,
      alerts: [],
      seniors: {},
      showMessageForm: false,
      currentSenior: null,
      messageForm: {
        type: 'general',
        priority: 'High',  // Default to High for alarm functionality
        subject: '',
        message: ''
      },
      refreshInterval: null,
      soundEnabled: localStorage.getItem('soundEnabled') !== 'false', // Default to true
      lastAlertCheck: null
    };
  },

  mounted() {
    this.loadMissedAlerts();
    
    // Initialize sound system
    this.initializeSoundSystem();
    
    // Auto-refresh alerts every 30 seconds
    this.refreshInterval = setInterval(() => {
      this.loadMissedAlerts();
    }, 30000);
    
    // Request notification permission
    this.requestNotificationPermission();
  },

  beforeDestroy() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
    
    // Stop any playing alarms
    if (window.AlertSoundManager) {
      window.AlertSoundManager.stopCurrentAlarm();
    }
  },

  methods: {
    async loadMissedAlerts() {
      this.loading = true;
      this.error = null;
      
      const token = sessionStorage.getItem('token');
      if (!token) {
        this.error = 'No authentication token found. Please log in again.';
        this.loading = false;
        return;
      }

      try {
        const response = await fetch('/api/v1/message-alerts/missed-reminders', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || `HTTP ${response.status}`);
        }

        const data = await response.json();
        const newAlerts = data.alerts || [];
        
        // Check for new high-priority alerts before processing
        this.checkForNewHighPriorityAlerts(newAlerts);
        
        this.processAlerts(newAlerts);
        this.loading = false;
      } catch (error) {
        console.error('Error loading missed alerts:', error);
        this.error = error.message || 'Failed to load missed alerts';
        this.loading = false;
      }
    },

    /**
     * Initialize sound notification system
     */
    initializeSoundSystem() {
      // Load sound manager and synthesizer scripts if not already loaded
      if (!window.AlertSoundManager && !document.querySelector('script[src*="alert-sound-manager"]')) {
        const soundScript = document.createElement('script');
        soundScript.src = '/static/js/utils/alert-sound-manager.js';
        document.head.appendChild(soundScript);
      }
      
      if (!window.AudioSynthesizer && !document.querySelector('script[src*="audio-synthesizer"]')) {
        const synthScript = document.createElement('script');
        synthScript.src = '/static/js/utils/audio-synthesizer.js';
        document.head.appendChild(synthScript);
      }
    },

    /**
     * Request browser notification permission
     */
    requestNotificationPermission() {
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }
    },

    /**
     * Check for new high-priority alerts and trigger sounds
     */
    checkForNewHighPriorityAlerts(newAlerts) {
      if (!this.soundEnabled || !window.AlertSoundManager) return;
      
      const currentTime = new Date().toISOString();
      
      newAlerts.forEach(alert => {
        // Only sound for high-priority alerts
        if (alert.priority === 'High') {
          // Check if this is a new alert (not seen before)
          const isNewAlert = !this.lastAlertCheck || 
                             new Date(alert.timestamp) > new Date(this.lastAlertCheck);
          
          if (isNewAlert) {
            const soundType = this.getSoundTypeForAlert(alert);
            window.AlertSoundManager.playAlert(alert, soundType, true);
          }
        }
      });
      
      this.lastAlertCheck = currentTime;
    },

    /**
     * Determine sound type based on alert content and priority
     */
    getSoundTypeForAlert(alert) {
      const content = alert.content.toLowerCase();
      
      // Critical health-related alerts
      if (content.includes('emergency') || content.includes('medication') || 
          content.includes('urgent') || content.includes('critical')) {
        return 'critical';
      }
      
      // High priority alerts
      if (alert.priority === 'High') {
        return 'urgent';
      }
      
      // Medium priority alerts
      if (alert.priority === 'Medium') {
        return 'reminder';
      }
      
      return 'gentle';
    },

    /**
     * Toggle sound notifications on/off
     */
    toggleSound() {
      this.soundEnabled = !this.soundEnabled;
      
      if (!this.soundEnabled && window.AlertSoundManager) {
        window.AlertSoundManager.stopCurrentAlarm();
      }
      
      // Save preference to localStorage
      localStorage.setItem('soundEnabled', this.soundEnabled.toString());
    },

    /**
     * Test sound system
     */
    testSound(soundType = 'urgent') {
      if (window.AlertSoundManager) {
        window.AlertSoundManager.testSound(soundType);
      }
    },

    processAlerts(alerts) {
      // Group alerts by senior
      const seniorGroups = {};
      
      alerts.forEach(alert => {
        const seniorId = alert.senior_id || 'unknown';
        const seniorName = alert.senior_name || 'Unknown Senior';
        
        if (!seniorGroups[seniorId]) {
          seniorGroups[seniorId] = {
            id: seniorId,
            name: seniorName,
            alerts: []
          };
        }
        
        seniorGroups[seniorId].alerts.push(alert);
      });

      this.seniors = seniorGroups;
      this.alerts = alerts;
    },

    async ignoreAlert(alertId, seniorId) {
      if (!confirm('Are you sure you want to ignore this alert? It will be permanently removed.')) {
        return;
      }

      const token = sessionStorage.getItem('token');
      
      try {
        const response = await fetch(`/api/v1/message-alerts/mark-read/${alertId}`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to ignore alert');
        }

        // Remove the alert from the local state
        if (this.seniors[seniorId]) {
          this.seniors[seniorId].alerts = this.seniors[seniorId].alerts.filter(alert => alert.id !== alertId);
          
          // Remove senior if no alerts left
          if (this.seniors[seniorId].alerts.length === 0) {
            this.$delete(this.seniors, seniorId);
          }
        }

        // Also remove from alerts array
        this.alerts = this.alerts.filter(alert => alert.id !== alertId);
        
        // Acknowledge the alert in the sound system
        if (window.AlertSoundManager) {
          window.AlertSoundManager.acknowledgeAlert(alertId);
        }
        
        // Show success message
        this.showToast('Alert ignored successfully', 'success');
        
      } catch (error) {
        console.error('Error ignoring alert:', error);
        this.showToast('Failed to ignore alert: ' + error.message, 'error');
      }
    },

    openMessageForm(senior) {
      this.currentSenior = senior;
      this.showMessageForm = true;
      this.messageForm = {
        type: 'general',
        priority: 'Medium',
        subject: `Regarding missed reminder alert for ${senior.name}`,
        message: ''
      };
    },

    closeMessageForm() {
      this.showMessageForm = false;
      this.currentSenior = null;
      this.messageForm = {
        type: 'general',
        priority: 'Medium',
        subject: '',
        message: ''
      };
    },

    async sendMessage() {
      if (!this.messageForm.subject || !this.messageForm.message) {
        alert('Please fill in all required fields');
        return;
      }

      if (!this.currentSenior || !this.currentSenior.id) {
        alert('Senior information not available');
        return;
      }

      const token = sessionStorage.getItem('token');
      
      try {
        // Use caregiver alert endpoint for reminder messages
        const isAlarmMessage = this.messageForm.priority === 'High';
        const endpoint = isAlarmMessage 
          ? '/api/v1/message-alerts/send-alarm-message'
          : '/api/v1/message-alerts/send-reminder-message';
          
        const requestBody = isAlarmMessage 
          ? {
              senior_id: this.currentSenior.id,
              subject: this.messageForm.subject,
              content: this.messageForm.message,
              alarm_type: 'urgent'
            }
          : {
              senior_id: this.currentSenior.id,
              content: `Subject: ${this.messageForm.subject}\n\n${this.messageForm.message}`,
              priority: this.messageForm.priority,
              reminder_title: this.messageForm.subject
            };
        
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.msg || errorData.error || 'Failed to send message');
        }

        const result = await response.json();
        
        // If sending high-priority message, trigger alarm sound for the senior
        if (this.messageForm.priority === 'High' && window.AlertSoundManager) {
          const alarmAlert = {
            id: Date.now(),
            senior_name: this.currentSenior.name,
            content: `Alarm Message: ${this.messageForm.subject}`,
            priority: 'High',
            type: 'alarm'
          };
          
          // Note: In a real implementation, this would trigger an alarm on the senior's device
          // For now, we just log it and could send a special alarm message type
          console.log('🚨 High-priority alarm message sent to senior:', alarmAlert);
        }
        
        this.showToast('Message sent successfully!', 'success');
        this.closeMessageForm();
        
        // Optionally reload alerts to see if any were resolved
        setTimeout(() => {
          this.loadMissedAlerts();
        }, 1000);
        
      } catch (error) {
        console.error('Error sending message:', error);
        this.showToast('Failed to send message: ' + error.message, 'error');
      }
    },

    visitSeniorProfile(seniorId) {
      if (seniorId && seniorId !== 'unknown') {
        this.$router.push(`/senior/${seniorId}`);
      } else {
        this.showToast('Senior profile not available', 'warning');
      }
    },

    showToast(message, type = 'info') {
      // Create a simple toast notification
      const toastContainer = document.getElementById('toast-container') || this.createToastContainer();
      
      const toast = document.createElement('div');
      toast.className = `alert alert-${type === 'error' ? 'danger' : type === 'success' ? 'success' : type === 'warning' ? 'warning' : 'info'} alert-dismissible fade show`;
      toast.style.cssText = 'position: relative; margin-bottom: 10px; animation: slideIn 0.3s ease-out;';
      toast.innerHTML = `
        ${message}
        <button type="button" class="close" data-dismiss="alert">
          <span>&times;</span>
        </button>
      `;
      
      toastContainer.appendChild(toast);
      
      // Auto-remove after 5 seconds
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 5000);
    },

    createToastContainer() {
      const container = document.createElement('div');
      container.id = 'toast-container';
      container.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 9999; max-width: 350px;';
      document.body.appendChild(container);
      
      // Add CSS for slide-in animation
      if (!document.getElementById('toast-styles')) {
        const style = document.createElement('style');
        style.id = 'toast-styles';
        style.textContent = `
          @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
          }
        `;
        document.head.appendChild(style);
      }
      
      return container;
    },

    formatTimestamp(timestamp) {
      if (!timestamp) return 'Unknown time';
      
      try {
        const date = new Date(timestamp);
        return date.toLocaleString();
      } catch (error) {
        return 'Invalid date';
      }
    },

    getPriorityClass(priority) {
      switch (priority?.toLowerCase()) {
        case 'high':
          return 'border-danger text-danger';
        case 'medium':
          return 'border-warning text-warning';
        case 'low':
          return 'border-info text-info';
        default:
          return 'border-secondary text-secondary';
      }
    },

    getPriorityIcon(priority) {
      switch (priority?.toLowerCase()) {
        case 'high':
          return 'fas fa-exclamation-triangle';
        case 'medium':
          return 'fas fa-exclamation-circle';
        case 'low':
          return 'fas fa-info-circle';
        default:
          return 'fas fa-bell';
      }
    },

    goBack() {
      this.$router.push('/caregiver/dashboard');
    }
  },

  template: `
    <div style="background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); min-height: 100vh;">
      <div class="container py-4">
        <!-- Header -->
        <div class="d-flex justify-content-between align-items-center mb-4">
          <div>
            <h2 class="text-primary mb-0">
              <i class="fas fa-bell me-2"></i> Message Alerts
            </h2>
            <!-- Sound Controls -->
            <div class="mt-2">
              <button @click="toggleSound" 
                      :class="soundEnabled ? 'btn btn-sm btn-success' : 'btn btn-sm btn-secondary'">
                <i :class="soundEnabled ? 'fas fa-volume-up' : 'fas fa-volume-mute'"></i>
                {{ soundEnabled ? 'Sound On' : 'Sound Off' }}
              </button>
              <button @click="testSound('urgent')" class="btn btn-sm btn-outline-primary ms-2">
                <i class="fas fa-music"></i> Test Alert
              </button>
            </div>
          </div>
          <button @click="goBack" class="btn btn-outline-secondary">
            <i class="fas fa-arrow-left me-1"></i> Back to Dashboard
          </button>
        </div>

        <!-- Loading State -->
        <div v-if="loading" class="text-center py-5">
          <div class="spinner-border text-primary" role="status">
            <span class="sr-only">Loading alerts...</span>
          </div>
          <p class="mt-2">Loading missed alerts...</p>
        </div>

        <!-- Error State -->
        <div v-else-if="error" class="alert alert-danger">
          <h5><i class="fas fa-exclamation-triangle me-2"></i>Error</h5>
          {{ error }}
          <br>
          <button @click="loadMissedAlerts" class="btn btn-sm btn-outline-danger mt-2">
            <i class="fas fa-redo me-1"></i> Retry
          </button>
        </div>

        <!-- No Alerts State -->
        <div v-else-if="Object.keys(seniors).length === 0" class="text-center py-5">
          <div class="card border-0 shadow-sm" style="background: rgba(255, 255, 255, 0.9);">
            <div class="card-body py-5">
              <i class="fas fa-check-circle text-success mb-3" style="font-size: 3rem;"></i>
              <h4 class="text-success mb-2">All Clear!</h4>
              <p class="text-muted mb-3">No missed reminder alerts at the moment.</p>
              <button @click="loadMissedAlerts" class="btn btn-primary">
                <i class="fas fa-refresh me-1"></i> Refresh
              </button>
            </div>
          </div>
        </div>

        <!-- Alerts by Senior -->
        <div v-else class="row">
          <div v-for="senior in seniors" :key="senior.id" class="col-lg-6 col-xl-4 mb-4">
            <div class="card h-100 shadow-sm border-0" style="background: rgba(255, 255, 255, 0.95);">
              <!-- Senior Card Header -->
              <div class="card-header bg-primary text-white d-flex justify-content-between align-items-center">
                <div>
                  <h5 class="mb-0">
                    <i class="fas fa-user me-2"></i>{{ senior.name }}
                  </h5>
                  <small>{{ senior.alerts.length }} missed alert(s)</small>
                </div>
                <div class="dropdown">
                  <button class="btn btn-sm btn-outline-light dropdown-toggle" 
                          type="button" 
                          :id="'dropdown-' + senior.id" 
                          data-toggle="dropdown">
                    <i class="fas fa-ellipsis-v"></i>
                  </button>
                  <div class="dropdown-menu dropdown-menu-right">
                    <button @click="visitSeniorProfile(senior.id)" 
                            class="dropdown-item">
                      <i class="fas fa-user-circle me-2"></i>Visit Profile
                    </button>
                    <button @click="openMessageForm(senior)" 
                            class="dropdown-item">
                      <i class="fas fa-paper-plane me-2"></i>Send Message
                    </button>
                  </div>
                </div>
              </div>

              <!-- Alerts List -->
              <div class="card-body p-0">
                <div v-for="alert in senior.alerts" :key="alert.id" 
                     class="border-bottom p-3">
                  <div class="d-flex justify-content-between align-items-start mb-2">
                    <div class="flex-grow-1">
                      <div class="d-flex align-items-center mb-2">
                        <i :class="[getPriorityIcon(alert.priority), getPriorityClass(alert.priority), 'me-2']"></i>
                        <span class="badge" 
                              :class="'bg-' + (alert.priority === 'High' ? 'danger' : alert.priority === 'Medium' ? 'warning' : 'info')">
                          {{ alert.priority || 'Medium' }}
                        </span>
                      </div>
                      <p class="mb-1 text-dark">{{ alert.content }}</p>
                      <small class="text-muted">
                        <i class="fas fa-clock me-1"></i>
                        {{ formatTimestamp(alert.timestamp) }}
                      </small>
                    </div>
                  </div>
                  
                  <!-- Alert Actions -->
                  <div class="d-flex gap-2 mt-3">
                    <button @click="openMessageForm(senior)" 
                            class="btn btn-sm btn-primary flex-grow-1">
                      <i class="fas fa-paper-plane me-1"></i> Send Message
                    </button>
                    <button @click="ignoreAlert(alert.id, senior.id)" 
                            class="btn btn-sm btn-outline-danger">
                      <i class="fas fa-times me-1"></i> Ignore
                    </button>
                  </div>
                </div>
              </div>

              <!-- Senior Card Footer -->
              <div class="card-footer bg-light text-center">
                <div class="btn-group w-100" role="group">
                  <button @click="visitSeniorProfile(senior.id)" 
                          class="btn btn-outline-primary">
                    <i class="fas fa-user-circle me-1"></i> Visit Profile
                  </button>
                  <button @click="openMessageForm(senior)" 
                          class="btn btn-outline-success">
                    <i class="fas fa-paper-plane me-1"></i> Send Message
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Refresh Button -->
        <div class="text-center mt-4" v-if="!loading && Object.keys(seniors).length > 0">
          <button @click="loadMissedAlerts" class="btn btn-outline-primary">
            <i class="fas fa-sync-alt me-1"></i> Refresh Alerts
          </button>
        </div>
      </div>

      <!-- Message Form Modal -->
      <div v-if="showMessageForm" class="modal fade show d-block" style="background: rgba(0,0,0,0.5);">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">
            <div class="modal-header bg-primary text-white">
              <h5 class="modal-title">
                <i class="fas fa-paper-plane me-2"></i>
                Send Message to {{ currentSenior?.name || 'Senior' }}
              </h5>
              <button @click="closeMessageForm" class="btn-close btn-close-white"></button>
            </div>
            <div class="modal-body">
              <form @submit.prevent="sendMessage">
                <div class="row">
                  <div class="col-md-6 mb-3">
                    <label class="form-label">Message Type</label>
                    <select v-model="messageForm.type" class="form-select">
                      <option value="medication">Medication Reminder</option>
                      <option value="reminder">General Reminder</option>
                      <option value="appointment">Appointment</option>
                      <option value="general">General Message</option>
                    </select>
                  </div>
                  <div class="col-md-6 mb-3">
                    <label class="form-label">
                      Priority 
                      <span v-if="messageForm.priority === 'High'" class="badge bg-danger ms-2">
                        <i class="fas fa-exclamation-triangle"></i> Alarm Mode
                      </span>
                    </label>
                    <select v-model="messageForm.priority" class="form-select">
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High (Triggers Alarm Sound)</option>
                    </select>
                    <small v-if="messageForm.priority === 'High'" class="text-muted">
                      <i class="fas fa-info-circle"></i> High priority messages will trigger alarm notifications on the senior's device
                    </small>
                  </div>
                </div>
                <div class="mb-3">
                  <label class="form-label">Subject *</label>
                  <input type="text" 
                         v-model="messageForm.subject" 
                         class="form-control" 
                         placeholder="Enter message subject..."
                         required>
                </div>
                <div class="mb-3">
                  <label class="form-label">Message *</label>
                  <textarea v-model="messageForm.message" 
                            class="form-control" 
                            rows="5" 
                            placeholder="Type your message here..."
                            required></textarea>
                </div>
              </form>
            </div>
            <div class="modal-footer">
              <button @click="closeMessageForm" class="btn btn-secondary">
                <i class="fas fa-times me-1"></i> Cancel
              </button>
              <button @click="sendMessage" class="btn btn-success">
                <i class="fas fa-paper-plane me-1"></i> Send Message
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
});