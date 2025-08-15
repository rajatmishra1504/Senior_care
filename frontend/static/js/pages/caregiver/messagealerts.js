Vue.component('message-alerts', {
  name: 'message-alerts',
  
  data() {
    return {
      missedActivities: [],
      loading: true,
      error: null,
      groupedActivities: {},
      lastUpdated: null,
      refreshInterval: null,
      messageForm: {
        type: 'general',
        priority: 'medium',
        subject: '',
        message: '',
        receiverId: null
      },
      sending: false,
      messageModal: null,
      currentActivity: null
    };
  },

  created() {
    this.fetchMissedActivities();
    // Refresh data every minute
    this.refreshInterval = setInterval(this.fetchMissedActivities, 60000);
  },

  beforeDestroy() {
    // Clean up the interval when component is destroyed
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  },

  methods: {
    formatDateTime(date) {
      return new Date(date).toLocaleString();
    },

    async fetchMissedActivities() {
      try {
        this.error = null;
        const token = sessionStorage.getItem('token');
        
        if (!token) {
          this.error = 'Not logged in. Please log in again.';
          this.loading = false;
          return;
        }

        const response = await fetch('/api/v1/alerts/caregiver/missed', {
          headers: {
            'Authorization': 'Bearer ' + token
          }
        });

        if (!response.ok) {
          throw new Error('Failed to fetch missed activities');
        }

        const data = await response.json();
        this.missedActivities = data.alerts || [];
        this.lastUpdated = new Date();
        this.groupActivitiesBySenior();
        
      } catch (error) {
        console.error('Error fetching missed activities:', error);
        this.error = error.message;
      } finally {
        this.loading = false;
      }
    },

    groupActivitiesBySenior() {
      this.groupedActivities = this.missedActivities.reduce((groups, activity) => {
        if (!activity.senior_id || !activity.senior_name) {
          console.warn('Invalid activity data:', activity);
          return groups;
        }
        
        if (!groups[activity.senior_id]) {
          groups[activity.senior_id] = {
            seniorName: activity.senior_name,
            activities: []
          };
        }
        
        groups[activity.senior_id].activities.push(activity);
        groups[activity.senior_id].activities.sort((a, b) => 
          new Date(a.scheduled_time) - new Date(b.scheduled_time)
        );
        
        return groups;
      }, {});
    },

    getActivityIcon(type) {
      switch(type.toLowerCase()) {
        case 'medication':
          return 'fas fa-pills';
        case 'appointment':
          return 'fas fa-calendar-check';
        case 'reminder':
          return 'fas fa-bell';
        default:
          return 'fas fa-exclamation-circle';
      }
    },

    getActivityIconColor(type) {
      switch(type.toLowerCase()) {
        case 'medication':
          return 'text-danger';
        case 'appointment':
          return 'text-primary';
        case 'reminder':
          return 'text-warning';
        default:
          return 'text-secondary';
      }
    },

    openMessageForm(activity) {
      this.currentActivity = activity;
      this.messageForm = {
        type: activity.type.toLowerCase(),
        priority: 'medium',
        subject: `Re: Missed ${activity.title}`,
        message: `Regarding the missed ${activity.type.toLowerCase()}: ${activity.title}`,
        receiverId: activity.senior_id
      };
      if (!this.messageModal) {
        this.messageModal = new bootstrap.Modal(document.getElementById('messageModal'));
      }
      this.messageModal.show();
    },

    async sendMessage() {
      // Form validation
      const form = document.querySelector('.needs-validation');
      form.classList.add('was-validated');
      
      if (!this.messageForm.subject || !this.messageForm.message) {
        return;
      }

      this.sending = true;
      try {
        // Prepare message data with formatting based on type and priority
        const priorityIcons = {
          low: '📝',
          medium: '⚠️',
          high: '🚨'
        };

        const typePrefix = {
          medication: '💊',
          appointment: '📅',
          reminder: '⏰',
          general: '📢'
        };

        const messageData = {
          senior_id: this.messageForm.receiverId,
          title: this.messageForm.subject,
          content: `${typePrefix[this.messageForm.type]} ${this.messageForm.message}`,
          priority: this.messageForm.priority,
          message_type: 'alert',
          metadata: {
            activity_type: this.messageForm.type,
            activity_id: this.currentActivity?.id,
            original_scheduled_time: this.currentActivity?.scheduled_time
          }
        };

        const response = await fetch('/api/v1/message-alerts/send-reminder-message', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          },
          body: JSON.stringify(messageData)
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to send message');
        }

        // Add the priority icon to success message
        const icon = priorityIcons[this.messageForm.priority];
        this.messageModal.hide();
        
        // Show toast notification
        const toast = new bootstrap.Toast(document.createElement('div'));
        toast._element.innerHTML = `
          <div class="toast-container position-fixed top-0 end-0 p-3">
            <div class="toast show" role="alert">
              <div class="toast-header bg-success text-white">
                <i class="fas fa-check-circle me-2"></i>
                <strong class="me-auto">Success</strong>
                <button type="button" class="btn-close btn-close-white" data-dismiss="toast"></button>
              </div>
              <div class="toast-body">
                ${icon} Message sent successfully to ${this.currentActivity?.senior_name}
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(toast._element);
        setTimeout(() => toast._element.remove(), 3000);

        // Clear form
        this.messageForm = {
          type: 'general',
          priority: 'medium',
          subject: '',
          message: '',
          receiverId: null
        };
        form.classList.remove('was-validated');
        
      } catch (error) {
        console.error('Error sending message:', error);
        // Show error toast
        const toast = new bootstrap.Toast(document.createElement('div'));
        toast._element.innerHTML = `
          <div class="toast-container position-fixed top-0 end-0 p-3">
            <div class="toast show" role="alert">
              <div class="toast-header bg-danger text-white">
                <i class="fas fa-exclamation-circle me-2"></i>
                <strong class="me-auto">Error</strong>
                <button type="button" class="btn-close btn-close-white" data-dismiss="toast"></button>
              </div>
              <div class="toast-body">
                ❌ ${error.message}
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(toast._element);
        setTimeout(() => toast._element.remove(), 5000);
      } finally {
        this.sending = false;
      }
    },

    async ignoreActivity(activity) {
      if (!confirm('Are you sure you want to ignore this missed activity for today?')) {
        return;
      }

      try {
        const response = await fetch(`/api/v1/message-alerts/ignore-activity/${activity.id}`, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          }
        });

        if (!response.ok) {
          throw new Error('Failed to ignore activity');
        }

        // Remove the activity from the list
        this.missedActivities = this.missedActivities.filter(a => a.id !== activity.id);
        this.groupActivitiesBySenior();
        
      } catch (error) {
        console.error('Error ignoring activity:', error);
        alert('Failed to ignore activity: ' + error.message);
      }
    }
  },
  
  template: `
    <div class="py-4" style="min-height: 100vh; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
      <div class="container">
        <!-- Header Section -->
        <div class="card shadow-sm mb-4">
          <div class="card-body d-flex justify-content-between align-items-center">
            <div>
              <h2 class="mb-0">
                <i class="fas fa-exclamation-triangle text-warning me-2"></i>
                Missed Activities Alerts
              </h2>
              <p class="text-muted mb-0" v-if="!loading">
                <small>
                  <i class="fas fa-clock me-1"></i>
                  Last updated: {{ lastUpdated ? formatDateTime(lastUpdated) : 'Never' }}
                </small>
              </p>
            </div>
            <button class="btn btn-primary" @click="fetchMissedActivities" :disabled="loading">
              <i class="fas fa-sync-alt me-1" :class="{'fa-spin': loading}"></i>
              Refresh
            </button>
          </div>
        </div>

        <!-- Loading State -->
        <div v-if="loading" class="card shadow-sm">
          <div class="card-body text-center py-5">
            <div class="spinner-border text-primary mb-3" role="status">
              <span class="visually-hidden">Loading...</span>
            </div>
            <h5 class="text-muted">Loading missed activities...</h5>
          </div>
        </div>

        <!-- Error State -->
        <div v-else-if="error" class="card shadow-sm border-danger">
          <div class="card-body text-center py-4">
            <i class="fas fa-exclamation-circle text-danger fa-3x mb-3"></i>
            <h5 class="text-danger">Error Loading Data</h5>
            <p class="text-muted">{{ error }}</p>
            <button class="btn btn-outline-primary" @click="fetchMissedActivities">
              <i class="fas fa-redo me-1"></i> Try Again
            </button>
          </div>
        </div>

        <!-- No Activities State -->
        <div v-else-if="Object.keys(groupedActivities).length === 0" class="card shadow-sm">
          <div class="card-body text-center py-5">
            <i class="fas fa-check-circle text-success fa-3x mb-3"></i>
            <h5>No Missed Activities</h5>
            <p class="text-muted mb-0">All activities are up to date!</p>
          </div>
        </div>

        <!-- Activities List -->
        <div v-else class="row">
          <div v-for="(group, seniorId) in groupedActivities" 
               :key="seniorId"
               class="col-12 col-md-6 col-lg-4 mb-4">
            <div class="card shadow-sm h-100 border-warning">
              <!-- Senior Header -->
              <div class="card-header bg-warning bg-opacity-75">
                <div class="d-flex justify-content-between align-items-center">
                  <h5 class="mb-0">
                    <i class="fas fa-user me-2"></i>
                    {{ group.seniorName }}
                  </h5>
                  <span class="badge bg-danger">
                    {{ group.activities.length }} missed
                  </span>
                </div>
              </div>
              
              <!-- Activities List -->
              <div class="card-body p-0">
                <div class="list-group list-group-flush">
                  <div v-for="activity in group.activities" 
                       :key="activity.id"
                       class="list-group-item">
                    <div class="d-flex align-items-start gap-3">
                      <div class="activity-icon">
                        <i :class="[getActivityIcon(activity.type), getActivityIconColor(activity.type)]"></i>
                      </div>
                      <div class="flex-grow-1">
                        <div class="d-flex justify-content-between align-items-start">
                          <h6 class="mb-1">{{ activity.title }}</h6>
                          <small class="text-danger" v-if="activity.missed_count > 0">
                            <i class="fas fa-exclamation-circle me-1"></i>
                            Missed {{ activity.missed_count }} times
                          </small>
                        </div>
                        <p class="mb-2 text-muted">
                          <small>
                            <i class="far fa-clock me-1"></i>
                            {{ formatDateTime(activity.scheduled_time) }}
                          </small>
                        </p>
                        <p class="mb-2 text-muted" v-if="activity.description">
                          {{ activity.description }}
                        </p>
                        <div class="mb-2" v-if="activity.is_event || activity.is_appointment">
                          <span class="badge"
                                :class="activity.is_event ? 'bg-info' : 'bg-primary'">
                            {{ activity.is_event ? 'Event' : 'Appointment' }}
                          </span>
                        </div>
                        <div class="d-flex gap-2">
                          <button class="btn btn-sm btn-outline-primary" @click="openMessageForm(activity)">
                            <i class="fas fa-comment me-1"></i> Send Message
                          </button>
                          <button class="btn btn-sm btn-outline-secondary" @click="ignoreActivity(activity)">
                            <i class="fas fa-times me-1"></i> Ignore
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

        <!-- Message Form Modal -->
        <div class="modal fade" id="messageModal" tabindex="-1" role="dialog" aria-labelledby="messageModalLabel" aria-hidden="true">
          <div class="modal-dialog" role="document">
            <div class="modal-content shadow">
              <div class="modal-header bg-primary text-white">
                <h5 class="modal-title" id="messageModalLabel">
                  <i class="fa fa-paper-plane me-2"></i> Send Message to {{ currentActivity?.senior_name || 'Senior' }}
                </h5>
                <button type="button" class="btn-close btn-close-white" data-dismiss="modal" aria-label="Close">
                </button>
              </div>
              <div class="modal-body">
                <form @submit.prevent="sendMessage" class="needs-validation" novalidate>
                  <div class="row">
                    <div class="col-md-6 mb-3">
                      <label class="form-label">Message Type</label>
                      <select v-model="messageForm.type" class="form-select" required>
                        <option value="medication">Medication Reminder</option>
                        <option value="reminder">General Reminder</option>
                        <option value="appointment">Appointment</option>
                        <option value="general">General Message</option>
                      </select>
                    </div>
                    <div class="col-md-6 mb-3">
                      <label class="form-label">Priority</label>
                      <select v-model="messageForm.priority" class="form-select" required>
                        <option value="low">Low Priority</option>
                        <option value="medium">Medium Priority</option>
                        <option value="high">High Priority</option>
                      </select>
                    </div>
                  </div>
                  <div class="mb-3">
                    <label class="form-label">Subject</label>
                    <input type="text" v-model="messageForm.subject" 
                           class="form-control" 
                           placeholder="Enter message subject..."
                           required>
                    <div class="invalid-feedback">
                      Please provide a subject.
                    </div>
                  </div>
                  <div class="mb-3">
                    <label class="form-label">Message</label>
                    <textarea v-model="messageForm.message" 
                              class="form-control" 
                              rows="5" 
                              placeholder="Type your message here..."
                              required></textarea>
                    <div class="invalid-feedback">
                      Please provide a message.
                    </div>
                  </div>
                </form>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">
                  <i class="fa fa-times me-2"></i> Cancel
                </button>
                <button type="button" class="btn btn-success" @click="sendMessage" :disabled="sending">
                  <i class="fa fa-paper-plane me-2"></i>
                  <span v-if="!sending">Send Message</span>
                  <span v-else>
                    <span class="spinner-border spinner-border-sm me-1" role="status"></span>
                    Sending...
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  
  data() {
    return {
      missedActivities: [],
      loading: true,
      error: null,
      groupedActivities: {},
      lastUpdated: null,
      refreshInterval: null,
      messageForm: {
        type: 'general',
        priority: 'medium',
        subject: '',
        message: '',
        receiverId: null
      },
      sending: false,
      messageModal: null,
      currentActivity: null
    };
  },
  
  created() {
    this.fetchMissedActivities();
    // Refresh data every minute
    this.refreshInterval = setInterval(this.fetchMissedActivities, 60000);
  },

  beforeDestroy() {
    // Clean up the interval when component is destroyed
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  },

  methods: {
    formatDateTime(date) {
      return new Date(date).toLocaleString();
    },
    <div class="py-4" style="min-height: 100vh; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
      <div class="container">
        <!-- Header Section -->
        <div class="card shadow-sm mb-4">
          <div class="card-body d-flex justify-content-between align-items-center">
            <div>
              <h2 class="mb-0">
                <i class="fas fa-exclamation-triangle text-warning me-2"></i>
                Missed Activities Alerts
              </h2>
              <p class="text-muted mb-0" v-if="!loading">
                <small>
                  <i class="fas fa-clock me-1"></i>
                  Last updated: {{ lastUpdated ? formatDateTime(lastUpdated) : 'Never' }}
                </small>
              </p>
            </div>
            <button class="btn btn-primary" @click="fetchMissedActivities" :disabled="loading">
              <i class="fas fa-sync-alt me-1" :class="{'fa-spin': loading}"></i>
              Refresh
            </button>
          </div>
        </div>

        <!-- Loading State -->
        <div v-if="loading" class="card shadow-sm">
          <div class="card-body text-center py-5">
            <div class="spinner-border text-primary mb-3" role="status">
              <span class="visually-hidden">Loading...</span>
            </div>
            <h5 class="text-muted">Loading missed activities...</h5>
          </div>
        </div>

        <!-- Error State -->
        <div v-else-if="error" class="card shadow-sm border-danger">
          <div class="card-body text-center py-4">
            <i class="fas fa-exclamation-circle text-danger fa-3x mb-3"></i>
            <h5 class="text-danger">Error Loading Data</h5>
            <p class="text-muted">{{ error }}</p>
            <button class="btn btn-outline-primary" @click="fetchMissedActivities">
              <i class="fas fa-redo me-1"></i> Try Again
            </button>
          </div>
        </div>

        <!-- No Activities State -->
        <div v-else-if="Object.keys(groupedActivities).length === 0" class="card shadow-sm">
          <div class="card-body text-center py-5">
            <i class="fas fa-check-circle text-success fa-3x mb-3"></i>
            <h5>No Missed Activities</h5>
            <p class="text-muted mb-0">All activities are up to date!</p>
          </div>
        </div>

        <!-- Activities List -->
        <div v-else class="row">
          <div v-for="(group, seniorId) in groupedActivities" 
               :key="seniorId"
               class="col-12 col-md-6 col-lg-4 mb-4">
            <div class="card shadow-sm h-100 border-warning">
              <!-- Senior Header -->
              <div class="card-header bg-warning bg-opacity-75">
                <div class="d-flex justify-content-between align-items-center">
                  <h5 class="mb-0">
                    <i class="fas fa-user me-2"></i>
                    {{ group.seniorName }}
                  </h5>
                  <span class="badge bg-danger">
                    {{ group.activities.length }} missed
                  </span>
                </div>
              </div>
              
              <!-- Activities List -->
              <div class="card-body p-0">
                <div class="list-group list-group-flush">
                  <div v-for="activity in group.activities" 
                       :key="activity.id"
                       class="list-group-item">
                    <div class="d-flex align-items-start gap-3">
                      <div class="activity-icon">
                        <i :class="[getActivityIcon(activity.type), getActivityIconColor(activity.type)]"></i>
                      </div>
                      <div class="flex-grow-1">
                        <div class="d-flex justify-content-between align-items-start">
                          <h6 class="mb-1">{{ activity.title }}</h6>
                          <small class="text-danger" v-if="activity.missed_count > 0">
                            <i class="fas fa-exclamation-circle me-1"></i>
                            Missed {{ activity.missed_count }} times
                          </small>
                        </div>
                        <p class="mb-2 text-muted">
                          <small>
                            <i class="far fa-clock me-1"></i>
                            {{ formatDateTime(activity.scheduled_time) }}
                          </small>
                        </p>
                        <p class="mb-2 text-muted" v-if="activity.description">
                          {{ activity.description }}
                        </p>
                        <div class="mb-2" v-if="activity.is_event || activity.is_appointment">
                          <span class="badge"
                                :class="activity.is_event ? 'bg-info' : 'bg-primary'">
                            {{ activity.is_event ? 'Event' : 'Appointment' }}
                          </span>
                        </div>
                        <div class="d-flex gap-2">
                          <button class="btn btn-sm btn-outline-primary" @click="openMessageForm(activity)">
                            <i class="fas fa-comment me-1"></i> Send Message
                          </button>
                          <button class="btn btn-sm btn-outline-secondary" @click="ignoreActivity(activity)">
                            <i class="fas fa-times me-1"></i> Ignore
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

        <!-- Message Form Modal -->
        <div class="modal fade" id="messageModal" tabindex="-1" role="dialog" aria-labelledby="messageModalLabel" aria-hidden="true">
          <div class="modal-dialog" role="document">
            <div class="modal-content shadow">
              <div class="modal-header bg-primary text-white">
                <h5 class="modal-title" id="messageModalLabel">
                  <i class="fa fa-paper-plane me-2"></i> Send Message to {{ currentActivity?.senior_name || 'Senior' }}
                </h5>
                <button type="button" class="btn-close btn-close-white" data-dismiss="modal" aria-label="Close">
                </button>
              </div>
              <div class="modal-body">
                <form @submit.prevent="sendMessage" class="needs-validation" novalidate>
                  <div class="row">
                    <div class="col-md-6 mb-3">
                      <label class="form-label">Message Type</label>
                      <select v-model="messageForm.type" class="form-select" required>
                        <option value="medication">Medication Reminder</option>
                        <option value="reminder">General Reminder</option>
                        <option value="appointment">Appointment</option>
                        <option value="general">General Message</option>
                      </select>
                    </div>
                    <div class="col-md-6 mb-3">
                      <label class="form-label">Priority</label>
                      <select v-model="messageForm.priority" class="form-select" required>
                        <option value="low">Low Priority</option>
                        <option value="medium">Medium Priority</option>
                        <option value="high">High Priority</option>
                      </select>
                    </div>
                  </div>
                  <div class="mb-3">
                    <label class="form-label">Subject</label>
                    <input type="text" v-model="messageForm.subject" 
                           class="form-control" 
                           placeholder="Enter message subject..."
                           required>
                    <div class="invalid-feedback">
                      Please provide a subject.
                    </div>
                  </div>
                  <div class="mb-3">
                    <label class="form-label">Message</label>
                    <textarea v-model="messageForm.message" 
                              class="form-control" 
                              rows="5" 
                              placeholder="Type your message here..."
                              required></textarea>
                    <div class="invalid-feedback">
                      Please provide a message.
                    </div>
                  </div>
                </form>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">
                  <i class="fa fa-times me-2"></i> Cancel
                </button>
                <button type="button" class="btn btn-success" @click="sendMessage" :disabled="sending">
                  <i class="fa fa-paper-plane me-2"></i>
                  <span v-if="!sending">Send Message</span>
                  <span v-else>
                    <span class="spinner-border spinner-border-sm me-1" role="status"></span>
                    Sending...
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,

  data() {
    return {
      missedActivities: [],
      loading: true,
      error: null,
      groupedActivities: {},
      lastUpdated: null,
      refreshInterval: null,
      messageForm: {
        type: 'general',
        priority: 'medium',
        subject: '',
        message: '',
        receiverId: null
      },
      sending: false,
      messageModal: null,
      currentActivity: null
    };
  },
  
  created() {
    this.fetchMissedActivities();
    // Refresh data every minute
    this.refreshInterval = setInterval(this.fetchMissedActivities, 60000);
  },

  beforeDestroy() {
    // Clean up the interval when component is destroyed
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  },

  methods: {
    formatDateTime(date) {
      return new Date(date).toLocaleString();
    },

    async fetchMissedActivities() {
      try {
        this.error = null;
        const token = sessionStorage.getItem('token');
        
        if (!token) {
          this.error = 'Not logged in. Please log in again.';
          this.loading = false;
          return;
        }

        const response = await fetch('/api/v1/alerts/caregiver/missed', {
          headers: {
            'Authorization': 'Bearer ' + token
          }
        });

        if (!response.ok) {
          throw new Error('Failed to fetch missed activities');
        }

        const data = await response.json();
        this.missedActivities = data.alerts || [];
        this.lastUpdated = new Date();
        this.groupActivitiesBySenior();
        
      } catch (error) {
        console.error('Error fetching missed activities:', error);
        this.error = error.message;
      } finally {
        this.loading = false;
      }
    },

    groupActivitiesBySenior() {
      this.groupedActivities = this.missedActivities.reduce((groups, activity) => {
        if (!activity.senior_id || !activity.senior_name) {
          console.warn('Invalid activity data:', activity);
          return groups;
        }
        
        if (!groups[activity.senior_id]) {
          groups[activity.senior_id] = {
            seniorName: activity.senior_name,
            activities: []
          };
        }
        
        groups[activity.senior_id].activities.push(activity);
        groups[activity.senior_id].activities.sort((a, b) => 
          new Date(a.scheduled_time) - new Date(b.scheduled_time)
        );
        
        return groups;
      }, {});
    },

  template: `
    <div class="py-4" style="min-height: 100vh; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
      <div class="container">
        <!-- Header Section -->
        <div class="card shadow-sm mb-4">
          <div class="card-body d-flex justify-content-between align-items-center">
            <div>
              <h2 class="mb-0">
                <i class="fas fa-exclamation-triangle text-warning me-2"></i>
                Missed Activities Alerts
              </h2>
              <p class="text-muted mb-0" v-if="!loading">
                <small>
                  <i class="fas fa-clock me-1"></i>
                  Last updated: {{ lastUpdated ? formatDateTime(lastUpdated) : 'Never' }}
                </small>
              </p>
            </div>
            <button class="btn btn-primary" @click="fetchMissedActivities" :disabled="loading">
              <i class="fas fa-sync-alt me-1" :class="{'fa-spin': loading}"></i>
              Refresh
            </button>
          </div>
        </div>

        <!-- Loading State -->
        <div v-if="loading" class="card shadow-sm">
          <div class="card-body text-center py-5">
            <div class="spinner-border text-primary mb-3" role="status">
              <span class="visually-hidden">Loading...</span>
            </div>
            <h5 class="text-muted">Loading missed activities...</h5>
          </div>
        </div>

        <!-- Error State -->
        <div v-else-if="error" class="card shadow-sm border-danger">
          <div class="card-body text-center py-4">
            <i class="fas fa-exclamation-circle text-danger fa-3x mb-3"></i>
            <h5 class="text-danger">Error Loading Data</h5>
            <p class="text-muted">{{ error }}</p>
            <button class="btn btn-outline-primary" @click="fetchMissedActivities">
              <i class="fas fa-redo me-1"></i> Try Again
            </button>
          </div>
        </div>

        <!-- No Activities State -->
        <div v-else-if="Object.keys(groupedActivities).length === 0" class="card shadow-sm">
          <div class="card-body text-center py-5">
            <i class="fas fa-check-circle text-success fa-3x mb-3"></i>
            <h5>No Missed Activities</h5>
            <p class="text-muted mb-0">All activities are up to date!</p>
          </div>
        </div>

        <!-- Activities List -->
        <div v-else class="row">
          <div v-for="(group, seniorId) in groupedActivities" 
               :key="seniorId"
               class="col-12 col-md-6 col-lg-4 mb-4">
            <div class="card shadow-sm h-100 border-warning">
              <!-- Senior Header -->
              <div class="card-header bg-warning bg-opacity-75">
                <div class="d-flex justify-content-between align-items-center">
                  <h5 class="mb-0">
                    <i class="fas fa-user me-2"></i>
                    {{ group.seniorName }}
                  </h5>
                  <span class="badge bg-danger">
                    {{ group.activities.length }} missed
                  </span>
                </div>
              </div>
              
              <!-- Activities List -->
              <div class="card-body p-0">
                <div class="list-group list-group-flush">
                  <div v-for="activity in group.activities" 
                       :key="activity.id"
                       class="list-group-item">
                    <div class="d-flex align-items-start gap-3">
                      <div class="activity-icon">
                        <i :class="[getActivityIcon(activity.type), getActivityIconColor(activity.type)]"></i>
                      </div>
                      <div class="flex-grow-1">
                        <div class="d-flex justify-content-between align-items-start">
                          <h6 class="mb-1">{{ activity.title }}</h6>
                          <small class="text-danger" v-if="activity.missed_count > 0">
                            <i class="fas fa-exclamation-circle me-1"></i>
                            Missed {{ activity.missed_count }} times
                          </small>
                        </div>
                        <p class="mb-2 text-muted">
                          <small>
                            <i class="far fa-clock me-1"></i>
                            {{ formatDateTime(activity.scheduled_time) }}
                          </small>
                        </p>
                        <p class="mb-2 text-muted" v-if="activity.description">
                          {{ activity.description }}
                        </p>
                        <div class="mb-2" v-if="activity.is_event || activity.is_appointment">
                          <span class="badge"
                                :class="activity.is_event ? 'bg-info' : 'bg-primary'">
                            {{ activity.is_event ? 'Event' : 'Appointment' }}
                          </span>
                        </div>
                        <div class="d-flex gap-2">
                          <button class="btn btn-sm btn-outline-primary" @click="openMessageForm(activity)">
                            <i class="fas fa-comment me-1"></i> Send Message
                          </button>
                          <button class="btn btn-sm btn-outline-secondary" @click="ignoreActivity(activity)">
                            <i class="fas fa-times me-1"></i> Ignore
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

        <!-- Message Form Modal -->
        <div class="modal fade" id="messageModal" tabindex="-1" role="dialog" aria-labelledby="messageModalLabel" aria-hidden="true">
          <div class="modal-dialog" role="document">
            <div class="modal-content shadow">
              <div class="modal-header bg-primary text-white">
                <h5 class="modal-title" id="messageModalLabel">
                  <i class="fa fa-paper-plane me-2"></i> Send Message to {{ currentActivity?.senior_name || 'Senior' }}
                </h5>
                <button type="button" class="btn-close btn-close-white" data-dismiss="modal" aria-label="Close">
                </button>
              </div>
              <div class="modal-body">
                <form @submit.prevent="sendMessage" class="needs-validation" novalidate>
                  <div class="row">
                    <div class="col-md-6 mb-3">
                      <label class="form-label">Message Type</label>
                      <select v-model="messageForm.type" class="form-select" required>
                        <option value="medication">Medication Reminder</option>
                        <option value="reminder">General Reminder</option>
                        <option value="appointment">Appointment</option>
                        <option value="general">General Message</option>
                      </select>
                    </div>
                    <div class="col-md-6 mb-3">
                      <label class="form-label">Priority</label>
                      <select v-model="messageForm.priority" class="form-select" required>
                        <option value="low">Low Priority</option>
                        <option value="medium">Medium Priority</option>
                        <option value="high">High Priority</option>
                      </select>
                    </div>
                  </div>
                  <div class="mb-3">
                    <label class="form-label">Subject</label>
                    <input type="text" v-model="messageForm.subject" 
                           class="form-control" 
                           placeholder="Enter message subject..."
                           required>
                    <div class="invalid-feedback">
                      Please provide a subject.
                    </div>
                  </div>
                  <div class="mb-3">
                    <label class="form-label">Message</label>
                    <textarea v-model="messageForm.message" 
                              class="form-control" 
                              rows="5" 
                              placeholder="Type your message here..."
                              required></textarea>
                    <div class="invalid-feedback">
                      Please provide a message.
                    </div>
                  </div>
                </form>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">
                  <i class="fa fa-times me-2"></i> Cancel
                </button>
                <button type="button" class="btn btn-success" @click="sendMessage" :disabled="sending">
                  <i class="fa fa-paper-plane me-2"></i>
                  <span v-if="!sending">Send Message</span>
                  <span v-else>
                    <span class="spinner-border spinner-border-sm me-1" role="status"></span>
                    Sending...
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  `
});
  data() {
    return {
      missedActivities: [],
      loading: true,
      error: null,
      groupedActivities: {},
      lastUpdated: null,
      refreshInterval: null,
      messageForm: {
        type: 'general',
        priority: 'medium',
        subject: '',
        message: '',
        receiverId: null
      },
      sending: false,
      messageModal: null,
      currentActivity: null
    };
  },

  created() {
    this.fetchMissedActivities();
    // Refresh data every minute
    this.refreshInterval = setInterval(this.fetchMissedActivities, 60000);
  },

  beforeDestroy() {
    // Clean up the interval when component is destroyed
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  },

  methods: {
    async fetchMissedActivities() {
      try {
        console.log('Fetching missed activities...'); // Debug log
        this.error = null; // Clear any previous errors
        const token = sessionStorage.getItem('token');
        
        if (!token) {
          this.error = 'Not logged in. Please log in again.';
          this.loading = false;
          return;
        }

        const response = await fetch('/api/v1/alerts/caregiver/missed', {
          headers: {
            'Authorization': 'Bearer ' + token
          }
        });

        let data;
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          data = await response.json();
        } else {
          const text = await response.text();
          console.error('Unexpected response type:', contentType);
          console.error('Response text:', text);
          throw new Error('Unexpected response type from server');
        }

        if (!response.ok) {
          console.error('Server error response:', data);
          
          if (data.error) {
            this.error = data.error;
            if (data.details) console.error('Error details:', data.details);
            if (data.trace) console.error('Stack trace:', data.trace);
          } else {
            this.error = 'Failed to fetch missed activities';
          }
          
          this.loading = false;
          return;
        }
        // Store the activities and update last updated time
        this.missedActivities = Array.isArray(data) ? data : [];
        this.lastUpdated = new Date();
        
        // Group activities by senior
        this.groupActivitiesBySenior();
        this.loading = false;
      } catch (err) {
        this.error = 'Error: ' + (err.message || 'Failed to fetch missed activities');
        this.loading = false;
        console.error('Error fetching missed activities:', err);
        if (err.stack) console.error(err.stack);
      }
    },

    groupActivitiesBySenior() {
      this.groupedActivities = this.missedActivities.reduce((groups, activity) => {
        if (!activity.senior_id || !activity.senior_name) {
          console.warn('Invalid activity data:', activity);
          return groups;
        }
        
        if (!groups[activity.senior_id]) {
          groups[activity.senior_id] = {
            seniorName: activity.senior_name,
            activities: []
          };
        }
        
        // Sort activities by scheduled time
        groups[activity.senior_id].activities.push(activity);
        groups[activity.senior_id].activities.sort((a, b) => 
          new Date(a.scheduled_time) - new Date(b.scheduled_time)
        );
        
        return groups;
      }, {});
    },

    formatDateTime(dateTimeStr) {
      return new Date(dateTimeStr).toLocaleString();
    },

    getActivityIcon(type) {
      switch(type.toLowerCase()) {
        case 'medication':
          return 'fas fa-pills';
        case 'appointment':
          return 'fas fa-calendar-check';
        case 'reminder':
          return 'fas fa-bell';
        default:
          return 'fas fa-exclamation-circle';
      }
    },

    getActivityIconColor(type) {
      switch(type.toLowerCase()) {
        case 'medication':
          return 'text-danger';
        case 'appointment':
          return 'text-primary';
        case 'reminder':
          return 'text-warning';
        default:
          return 'text-secondary';
      }
    },

    openMessageForm(activity) {
      this.currentActivity = activity;
      this.messageForm = {
        type: activity.type.toLowerCase(),
        priority: 'medium',
        subject: `Re: Missed ${activity.title}`,
        message: `Regarding the missed ${activity.type.toLowerCase()}: ${activity.title}`,
        receiverId: activity.senior_id
      };
      if (!this.messageModal) {
        this.messageModal = new bootstrap.Modal(document.getElementById('messageModal'));
      }
      this.messageModal.show();
    },

    async sendMessage() {
      // Form validation
      const form = document.querySelector('.needs-validation');
      form.classList.add('was-validated');
      
      if (!this.messageForm.subject || !this.messageForm.message) {
        return;
      }

      this.sending = true;
      try {
        // Prepare message data with formatting based on type and priority
        const priorityIcons = {
          low: '📝',
          medium: '⚠️',
          high: '🚨'
        };

        const typePrefix = {
          medication: '💊',
          appointment: '📅',
          reminder: '⏰',
          general: '📢'
        };

        const messageData = {
          senior_id: this.messageForm.receiverId,
          title: this.messageForm.subject,
          content: `${typePrefix[this.messageForm.type]} ${this.messageForm.message}`,
          priority: this.messageForm.priority,
          message_type: 'alert', // Mark as alert to show in senior's alerts page
          metadata: {
            activity_type: this.messageForm.type,
            activity_id: this.currentActivity?.id,
            original_scheduled_time: this.currentActivity?.scheduled_time
          }
        };

        const response = await fetch('/api/v1/message-alerts/send-reminder-message', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          },
          body: JSON.stringify(messageData)
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to send message');
        }

        // Add the priority icon to success message
        const icon = priorityIcons[this.messageForm.priority];
        this.messageModal.hide();
        
        // Show toast notification
        const toast = new bootstrap.Toast(document.createElement('div'));
        toast._element.innerHTML = `
          <div class="toast-container position-fixed top-0 end-0 p-3">
            <div class="toast show" role="alert">
              <div class="toast-header bg-success text-white">
                <i class="fas fa-check-circle me-2"></i>
                <strong class="me-auto">Success</strong>
                <button type="button" class="btn-close btn-close-white" data-dismiss="toast"></button>
              </div>
              <div class="toast-body">
                ${icon} Message sent successfully to ${this.currentActivity?.senior_name}
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(toast._element);
        setTimeout(() => toast._element.remove(), 3000);

        // Clear form
        this.messageForm = {
          type: 'general',
          priority: 'medium',
          subject: '',
          message: '',
          receiverId: null
        };
        form.classList.remove('was-validated');
        
      } catch (error) {
        console.error('Error sending message:', error);
        // Show error toast
        const toast = new bootstrap.Toast(document.createElement('div'));
        toast._element.innerHTML = `
          <div class="toast-container position-fixed top-0 end-0 p-3">
            <div class="toast show" role="alert">
              <div class="toast-header bg-danger text-white">
                <i class="fas fa-exclamation-circle me-2"></i>
                <strong class="me-auto">Error</strong>
                <button type="button" class="btn-close btn-close-white" data-dismiss="toast"></button>
              </div>
              <div class="toast-body">
                ❌ ${error.message}
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(toast._element);
        setTimeout(() => toast._element.remove(), 5000);
      } finally {
        this.sending = false;
      }
    },

    async ignoreActivity(activity) {
      if (!confirm('Are you sure you want to ignore this missed activity for today?')) {
        return;
      }

      try {
        const response = await fetch(`/api/v1/message-alerts/ignore-activity/${activity.id}`, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          }
        });

        if (!response.ok) {
          throw new Error('Failed to ignore activity');
        }

        // Remove the activity from the list
        this.missedActivities = this.missedActivities.filter(a => a.id !== activity.id);
        this.groupActivitiesBySenior();
        
      } catch (error) {
        console.error('Error ignoring activity:', error);
        alert('Failed to ignore activity: ' + error.message);
      }
    }
  },

  template: `
    <div class="container mt-4">
      <h2 class="mb-4">
        <i class="fas fa-exclamation-triangle text-warning me-2"></i>
        Missed Activities Alerts
      </h2>

      <div v-if="loading" class="text-center my-5">
        <div class="spinner-border text-primary" role="status">
          <span class="visually-hidden">Loading...</span>
        </div>
      </div>

      <div v-else-if="error" class="alert alert-danger" role="alert">
        {{ error }}
      </div>

      <div v-else-if="Object.keys(groupedActivities).length === 0" 
           class="alert alert-info" role="alert">
        No missed activities to display.
      </div>

      <div v-else>
        <div class="d-flex justify-content-between align-items-center mb-4">
          <h4 class="mb-0">Missed Activities</h4>
          <div>
            <small class="text-muted" v-if="lastUpdated">
              Last updated: {{ formatDateTime(lastUpdated) }}
            </small>
            <button class="btn btn-sm btn-outline-primary ms-2" @click="fetchMissedActivities">
              <i class="fas fa-sync-alt"></i> Refresh
            </button>
          </div>
        </div>

        <div class="row">
          <div v-for="(group, seniorId) in groupedActivities" 
               :key="seniorId"
               class="col-12 col-md-6 col-lg-4 mb-4">
            <div class="card shadow-sm">
              <div class="card-header bg-warning text-dark">
                <div class="d-flex justify-content-between align-items-center">
                  <h5 class="mb-0">
                    <i class="fas fa-user me-2"></i>
                    {{ group.seniorName }}
                  </h5>
                  <small class="badge bg-danger">
                    {{ group.activities.length }} missed
                  </small>
                </div>
              </div>
              <div class="card-body">
                <div class="list-group list-group-flush">
                  <div v-for="activity in group.activities" 
                       :key="activity.id"
                       class="list-group-item">
                    <div class="d-flex align-items-center">
                      <i :class="getActivityIcon(activity.type)" class="me-3"></i>
                      <div class="flex-grow-1">
                        <div class="d-flex justify-content-between align-items-top">
                          <h6 class="mb-1">{{ activity.title }}</h6>
                          <small class="text-danger" v-if="activity.missed_count > 0">
                            Missed {{ activity.missed_count }} times
                          </small>
                        </div>
                        <small class="text-muted d-block">
                          <i class="fas fa-clock me-1"></i>
                          {{ formatDateTime(activity.scheduled_time) }}
                        </small>
                        <p class="mb-0 text-muted" v-if="activity.description">
                          {{ activity.description }}
                        </p>
                        <div class="mt-2" v-if="activity.is_event || activity.is_appointment">
                          <span class="badge"
                                :class="activity.is_event ? 'bg-info' : 'bg-primary'">
                            {{ activity.is_event ? 'Event' : 'Appointment' }}
                          </span>
                        </div>
                        <div class="mt-3 d-flex gap-2">
                          <button class="btn btn-sm btn-outline-primary" @click="openMessageForm(activity)">
                            <i class="fas fa-comment me-1"></i> Send Message
                          </button>
                          <button class="btn btn-sm btn-outline-secondary" @click="ignoreActivity(activity)">
                            <i class="fas fa-times me-1"></i> Ignore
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

        <!-- Message Form Modal -->
        <div class="modal fade" id="messageModal" tabindex="-1" role="dialog" aria-labelledby="messageModalLabel" aria-hidden="true">
          <div class="modal-dialog" role="document">
            <div class="modal-content">
              <div class="modal-header bg-primary text-white">
                <h5 class="modal-title" id="messageModalLabel">
                  <i class="fa fa-paper-plane mr-2"></i> Send Message to Senior
                </h5>
                <button type="button" class="close text-white" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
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
                      <label class="form-label">Priority</label>
                      <select v-model="messageForm.priority" class="form-select">
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </div>
                  </div>
                  <div class="mb-3">
                    <label class="form-label">Subject</label>
                    <input type="text" v-model="messageForm.subject" 
                           class="form-control" 
                           placeholder="Enter message subject..."
                           required>
                  </div>
                  <div class="mb-3">
                    <label class="form-label">Message</label>
                    <textarea v-model="messageForm.message" 
                              class="form-control" 
                              rows="5" 
                              placeholder="Type your message here..."
                              required></textarea>
                  </div>
                </form>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">
                  <i class="fa fa-times mr-2"></i> Cancel
                </button>
                <button type="button" class="btn btn-success" @click="sendMessage" :disabled="sending">
                  <i class="fa fa-paper-plane mr-2"></i>
                  <span v-if="sending" class="spinner-border spinner-border-sm mr-1" role="status"></span>
                  Send Message
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,

  created() {
    this.fetchMissedActivities();
    // Refresh data every minute
    this.refreshInterval = setInterval(this.fetchMissedActivities, 60000);
  },

  beforeDestroy() {
    // Clean up the interval when component is destroyed
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  },

  methods: {
    formatDateTime(date) {
      return new Date(date).toLocaleString();
    },

    async fetchMissedActivities() {
      try {
        this.error = null;
        const token = sessionStorage.getItem('token');
        
        if (!token) {
          this.error = 'Not logged in. Please log in again.';
          this.loading = false;
          return;
        }

        const response = await fetch('/api/v1/alerts/caregiver/missed', {
          headers: {
            'Authorization': 'Bearer ' + token
          }
        });

        if (!response.ok) {
          throw new Error('Failed to fetch missed activities');
        }

        const data = await response.json();
        this.missedActivities = data.alerts || [];
        this.lastUpdated = new Date();
        this.groupActivitiesBySenior();
        
      } catch (error) {
        console.error('Error fetching missed activities:', error);
        this.error = error.message;
      } finally {
        this.loading = false;
      }
    },

    groupActivitiesBySenior() {
      this.groupedActivities = this.missedActivities.reduce((groups, activity) => {
        if (!activity.senior_id || !activity.senior_name) {
          console.warn('Invalid activity data:', activity);
          return groups;
        }
        
        if (!groups[activity.senior_id]) {
          groups[activity.senior_id] = {
            seniorName: activity.senior_name,
            activities: []
          };
        }
        
        groups[activity.senior_id].activities.push(activity);
        groups[activity.senior_id].activities.sort((a, b) => 
          new Date(a.scheduled_time) - new Date(b.scheduled_time)
        );
        
        return groups;
      }, {});
    },

    getActivityIcon(type) {
      switch(type.toLowerCase()) {
        case 'medication':
          return 'fas fa-pills';
        case 'appointment':
          return 'fas fa-calendar-check';
        case 'reminder':
          return 'fas fa-bell';
        default:
          return 'fas fa-exclamation-circle';
      }
    },

    getActivityIconColor(type) {
      switch(type.toLowerCase()) {
        case 'medication':
          return 'text-danger';
        case 'appointment':
          return 'text-primary';
        case 'reminder':
          return 'text-warning';
        default:
          return 'text-secondary';
      }
    },

    openMessageForm(activity) {
      this.currentActivity = activity;
      this.messageForm = {
        type: activity.type.toLowerCase(),
        priority: 'medium',
        subject: `Re: Missed ${activity.title}`,
        message: `Regarding the missed ${activity.type.toLowerCase()}: ${activity.title}`,
        receiverId: activity.senior_id
      };
      if (!this.messageModal) {
        this.messageModal = new bootstrap.Modal(document.getElementById('messageModal'));
      }
      this.messageModal.show();
    },

    async sendMessage() {
      // Form validation
      const form = document.querySelector('.needs-validation');
      form.classList.add('was-validated');
      
      if (!this.messageForm.subject || !this.messageForm.message) {
        return;
      }

      this.sending = true;
      try {
        // Prepare message data with formatting based on type and priority
        const priorityIcons = {
          low: '📝',
          medium: '⚠️',
          high: '🚨'
        };

        const typePrefix = {
          medication: '💊',
          appointment: '📅',
          reminder: '⏰',
          general: '📢'
        };

        const messageData = {
          senior_id: this.messageForm.receiverId,
          title: this.messageForm.subject,
          content: `${typePrefix[this.messageForm.type]} ${this.messageForm.message}`,
          priority: this.messageForm.priority,
          message_type: 'alert',
          metadata: {
            activity_type: this.messageForm.type,
            activity_id: this.currentActivity?.id,
            original_scheduled_time: this.currentActivity?.scheduled_time
          }
        };

        const response = await fetch('/api/v1/message-alerts/send-reminder-message', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          },
          body: JSON.stringify(messageData)
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to send message');
        }

        // Add the priority icon to success message
        const icon = priorityIcons[this.messageForm.priority];
        this.messageModal.hide();
        
        // Show toast notification
        const toast = new bootstrap.Toast(document.createElement('div'));
        toast._element.innerHTML = `
          <div class="toast-container position-fixed top-0 end-0 p-3">
            <div class="toast show" role="alert">
              <div class="toast-header bg-success text-white">
                <i class="fas fa-check-circle me-2"></i>
                <strong class="me-auto">Success</strong>
                <button type="button" class="btn-close btn-close-white" data-dismiss="toast"></button>
              </div>
              <div class="toast-body">
                ${icon} Message sent successfully to ${this.currentActivity?.senior_name}
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(toast._element);
        setTimeout(() => toast._element.remove(), 3000);

        // Clear form
        this.messageForm = {
          type: 'general',
          priority: 'medium',
          subject: '',
          message: '',
          receiverId: null
        };
        form.classList.remove('was-validated');
        
      } catch (error) {
        console.error('Error sending message:', error);
        // Show error toast
        const toast = new bootstrap.Toast(document.createElement('div'));
        toast._element.innerHTML = `
          <div class="toast-container position-fixed top-0 end-0 p-3">
            <div class="toast show" role="alert">
              <div class="toast-header bg-danger text-white">
                <i class="fas fa-exclamation-circle me-2"></i>
                <strong class="me-auto">Error</strong>
                <button type="button" class="btn-close btn-close-white" data-dismiss="toast"></button>
              </div>
              <div class="toast-body">
                ❌ ${error.message}
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(toast._element);
        setTimeout(() => toast._element.remove(), 5000);
      } finally {
        this.sending = false;
      }
    },

    async ignoreActivity(activity) {
      if (!confirm('Are you sure you want to ignore this missed activity for today?')) {
        return;
      }

      try {
        const response = await fetch(`/api/v1/message-alerts/ignore-activity/${activity.id}`, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          }
        });

        if (!response.ok) {
          throw new Error('Failed to ignore activity');
        }

        // Remove the activity from the list
        this.missedActivities = this.missedActivities.filter(a => a.id !== activity.id);
        this.groupActivitiesBySenior();
        
      } catch (error) {
        console.error('Error ignoring activity:', error);
        alert('Failed to ignore activity: ' + error.message);
      }
    }
  }
});