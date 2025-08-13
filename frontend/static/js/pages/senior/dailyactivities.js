Vue.component("daily-activities", {
  data() {
    return {
      loading: true,
      reminders: [],
      todayReminders: [],
      upcomingReminders: [],
      completedReminders: [],
      showAddForm: false,
      showEditForm: false,
      currentEditReminder: null,
      newReminder: {
        title: '',
        message: '',
        time: '09:00',
        frequency: 'daily',
        start_date: '',
        type: 'custom'
      },
      reminderTypes: [
        { value: 'medicine', label: '💊 Medicine', icon: 'fa-pills', color: '#e74c3c' },
        { value: 'exercise', label: '🏃 Exercise', icon: 'fa-running', color: '#3498db' },
        { value: 'meal', label: '🍽️ Meal', icon: 'fa-utensils', color: '#f39c12' },
        { value: 'bath', label: '🛁 Bath', icon: 'fa-shower', color: '#9b59b6' },
        { value: 'sleep', label: '😴 Sleep', icon: 'fa-bed', color: '#34495e' },
        { value: 'water', label: '💧 Drink Water', icon: 'fa-tint', color: '#1abc9c' },
        { value: 'walk', label: '🚶 Walk', icon: 'fa-walking', color: '#27ae60' },
        { value: 'phone', label: '📞 Phone Call', icon: 'fa-phone', color: '#8e44ad' },
        { value: 'therapy', label: '🧘 Therapy', icon: 'fa-heart', color: '#e67e22' },
        { value: 'custom', label: '📝 Other', icon: 'fa-clock', color: '#95a5a6' }
      ],
      frequencyOptions: [
        { value: 'daily', label: 'Daily' },
        { value: 'weekly', label: 'Weekly' },
        { value: 'custom', label: 'Custom' }
      ],
      currentDate: new Date().toLocaleDateString('en-CA'), // Use local date in YYYY-MM-DD format
      selectedDate: new Date().toLocaleDateString('en-CA'),
      stats: {
        totalToday: 0,
        completed: 0,
        pending: 0,
        missed: 0
      }
    };
  },

  mounted() {
    this.loadReminders();
    this.updateStats();
  },

  computed: {
    filteredTodayReminders() {
      // Use the same frequency-aware logic as categorizeReminders
      const today = new Date().toLocaleDateString('en-CA');
      return this.reminders.filter(reminder => {
        return this.isScheduleForDate(reminder, today);
      });
    },

    completionPercentage() {
      if (this.stats.totalToday === 0) return 0;
      return Math.round((this.stats.completed / this.stats.totalToday) * 100);
    }
  },

  methods: {
    async loadReminders() {
      this.loading = true;
      try {
        const response = await fetch("/api/v1/reminders/all", {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          this.reminders = data.reminders || [];
          this.categorizeReminders();
          this.updateStats();
        } else {
          this.showAlert("Error loading reminders", "error");
        }
      } catch (error) {
        console.error("Error fetching reminders:", error);
        this.showAlert("Error loading reminders", "error");
      } finally {
        this.loading = false;
      }
    },

    categorizeReminders() {
      const today = new Date().toLocaleDateString('en-CA');
      const now = new Date();
      
      this.todayReminders = [];
      this.upcomingReminders = [];
      this.completedReminders = [];

      this.reminders.forEach(reminder => {
        // Use frequency-aware filtering like in caregiver's page
        if (this.isScheduleForDate(reminder, today)) {
          this.todayReminders.push(reminder);
        } else if (this.isScheduleForFuture(reminder, today)) {
          this.upcomingReminders.push(reminder);
        }
        
        if (reminder.is_done) {
          this.completedReminders.push(reminder);
        }
      });
    },

    // Add frequency-aware filtering methods (same as caregiver page with timezone fixes)
    isScheduleForDate(schedule, dateStr) {
      // Parse dates using local timezone to avoid UTC issues
      const targetDate = new Date(dateStr + 'T12:00:00'); // Add noon time to avoid timezone issues
      const startDate = new Date((schedule.start_date || schedule.date) + 'T12:00:00');
      
      // Normalize to just date comparison
      targetDate.setHours(0, 0, 0, 0);
      startDate.setHours(0, 0, 0, 0);
      
      if (startDate > targetDate) {
        return false; // Schedule hasn't started yet
      }
      
      switch (schedule.frequency) {
        case 'daily':
          return true; // Daily schedules are active every day after start date
        
        case 'weekly':
          // Check if the day of week matches
          const targetDay = targetDate.getDay(); // 0 = Sunday, 1 = Monday, etc.
          const startDay = startDate.getDay();
          return targetDay === startDay;
        
        case 'custom':
          // For custom frequency, check if target date matches the activity date
          const customDate = new Date((schedule.date || schedule.start_date) + 'T12:00:00');
          customDate.setHours(0, 0, 0, 0);
          return targetDate.getTime() === customDate.getTime();
        
        default:
          return true;
      }
    },

    isScheduleForFuture(schedule, todayStr) {
      const startDate = new Date((schedule.start_date || schedule.date) + 'T12:00:00');
      startDate.setHours(0, 0, 0, 0);
      const todayDate = new Date(todayStr + 'T12:00:00');
      todayDate.setHours(0, 0, 0, 0);
      
      // Only show as future if the start date is after today
      return startDate > todayDate;
    },

    updateStats() {
      this.stats.totalToday = this.filteredTodayReminders.length;
      this.stats.completed = this.filteredTodayReminders.filter(r => r.is_done).length;
      this.stats.pending = this.filteredTodayReminders.filter(r => !r.is_done).length;
      this.stats.missed = this.filteredTodayReminders.filter(r => r.missed_count > 0).length;
    },

    async createReminder() {
      try {
        const response = await fetch("/api/v1/reminders/create", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
          body: JSON.stringify(this.newReminder),
        });

        const data = await response.json();
        if (response.ok) {
          this.showAlert("Reminder created successfully!", "success");
          this.resetForm();
          await this.loadReminders();
        } else {
          this.showAlert(data.error || "Error creating reminder", "error");
        }
      } catch (error) {
        console.error("Error creating reminder:", error);
        this.showAlert("Error creating reminder", "error");
      }
    },

    async markReminderDone(reminderId) {
      try {
        const response = await fetch(`/api/v1/reminders/done/${reminderId}`, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        
        if (response.ok) {
          this.showAlert("Reminder marked as done!", "success");
          await this.loadReminders();
        } else {
          this.showAlert("Error marking reminder as done", "error");
        }
      } catch (error) {
        console.error("Error marking reminder as done:", error);
        this.showAlert("Error marking reminder as done", "error");
      }
    },

    async deleteReminder(reminderId) {
      if (!confirm("Are you sure you want to delete this reminder?")) {
        return;
      }
      
      try {
        const response = await fetch(`/api/v1/reminders/delete/${reminderId}`, {
          method: "DELETE",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        
        if (response.ok) {
          this.showAlert("Reminder deleted successfully!", "success");
          await this.loadReminders();
        } else {
          const data = await response.json();
          this.showAlert(data.error || "Error deleting reminder", "error");
        }
      } catch (error) {
        console.error("Error deleting reminder:", error);
        this.showAlert("Error deleting reminder", "error");
      }
    },

    openAddForm() {
      this.resetForm();
      this.showAddForm = true;
    },

    resetForm() {
      this.newReminder = {
        title: '',
        message: '',
        time: '09:00',
        frequency: 'daily',
        start_date: new Date().toISOString().split('T')[0],
        type: 'custom'
      };
      this.showAddForm = false;
      this.showEditForm = false;
      this.currentEditReminder = null;
    },

    getReminderTypeInfo(title) {
      // Try to guess the type from the title
      const titleLower = title.toLowerCase();
      for (const type of this.reminderTypes) {
        if (titleLower.includes(type.value) || titleLower.includes(type.label.toLowerCase())) {
          return type;
        }
      }
      return this.reminderTypes.find(t => t.value === 'custom');
    },

    formatTime(timeString) {
      return new Date(`2000-01-01T${timeString}`).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    },

    formatDate(dateString) {
      return new Date(dateString).toLocaleDateString();
    },

    showAlert(message, type = "info") {
      const alertTypes = {
        success: "✅",
        error: "❌", 
        info: "ℹ️",
        warning: "⚠️"
      };
      alert(`${alertTypes[type] || "ℹ️"} ${message}`);
    },

    goBack() {
      this.$router.push('/senior-dashboard');
    }
  },

  template: `
    <div style="min-height: 100vh; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 20px;">
      <div class="container">
        <!-- Header -->
        <div class="d-flex justify-content-between align-items-center mb-4">
          <div>
            <h2 class="text-dark fw-bold mb-1">
              <i class="fa fa-running me-2"></i>Daily Activities
            </h2>
            <p class="text-muted mb-0">Manage your daily reminders and activities</p>
          </div>
          <button class="btn btn-outline-secondary" @click="goBack">
            <i class="fa fa-arrow-left me-1"></i> Back to Dashboard
          </button>
        </div>

        <!-- Loading State -->
        <div v-if="loading" class="text-center py-5">
          <div class="spinner-border text-primary mb-3" style="width: 3rem; height: 3rem;"></div>
          <p class="text-dark">Loading your daily activities...</p>
        </div>

        <div v-else>
          <!-- Stats Cards -->
          <div class="row mb-4">
            <div class="col-md-3 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                <div class="card-body text-white text-center">
                  <i class="fa fa-calendar-day fa-2x mb-2"></i>
                  <h4 class="mb-1">{{ stats.totalToday }}</h4>
                  <p class="mb-0 small">Today's Activities</p>
                </div>
              </div>
            </div>
            <div class="col-md-3 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);">
                <div class="card-body text-white text-center">
                  <i class="fa fa-check-circle fa-2x mb-2"></i>
                  <h4 class="mb-1">{{ stats.completed }}</h4>
                  <p class="mb-0 small">Completed</p>
                </div>
              </div>
            </div>
            <div class="col-md-3 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);">
                <div class="card-body text-white text-center">
                  <i class="fa fa-clock fa-2x mb-2"></i>
                  <h4 class="mb-1">{{ stats.pending }}</h4>
                  <p class="mb-0 small">Pending</p>
                </div>
              </div>
            </div>
            <div class="col-md-3 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%);">
                <div class="card-body text-dark text-center">
                  <i class="fa fa-percentage fa-2x mb-2"></i>
                  <h4 class="mb-1">{{ completionPercentage }}%</h4>
                  <p class="mb-0 small">Completion Rate</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Progress Bar -->
          <div v-if="stats.totalToday > 0" class="card mb-4">
            <div class="card-body">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="mb-0">Today's Progress</h6>
                <span class="text-muted">{{ stats.completed }}/{{ stats.totalToday }}</span>
              </div>
              <div class="progress" style="height: 10px;">
                <div class="progress-bar bg-success" 
                     :style="{width: completionPercentage + '%'}"
                     role="progressbar"></div>
              </div>
            </div>
          </div>

          <!-- Add New Reminder Button -->
          <div class="text-center mb-4">
            <button class="btn btn-lg rounded-pill px-4" 
                    @click="openAddForm"
                    style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; box-shadow: 0 4px 8px rgba(0,0,0,0.2);">
              <i class="fa fa-plus me-2"></i>Add New Activity
            </button>
          </div>

          <!-- Today's Activities -->
          <div class="card mb-4">
            <div class="card-header" style="background: linear-gradient(45deg, #6f42c1, #563d7c); color: white;">
              <h5 class="mb-0">
                <i class="fa fa-calendar-day me-2"></i>Today's Activities
              </h5>
            </div>
            <div class="card-body">
              <div v-if="filteredTodayReminders.length === 0" class="text-center py-4">
                <i class="fa fa-clock fa-3x text-muted mb-3"></i>
                <p class="text-muted">No activities scheduled for today</p>
                <button class="btn btn-primary" @click="openAddForm">
                  <i class="fa fa-plus me-1"></i>Add Your First Activity
                </button>
              </div>
              <div v-else class="row">
                <div v-for="reminder in filteredTodayReminders" :key="reminder.id" class="col-md-6 mb-3">
                  <div class="card h-100" :class="{'border-success': reminder.is_done, 'border-warning': !reminder.is_done}">
                    <div class="card-body">
                      <div class="d-flex justify-content-between align-items-start mb-2">
                        <div class="flex-grow-1">
                          <div class="d-flex align-items-center mb-2">
                            <i :class="getReminderTypeInfo(reminder.title).icon" 
                               class="fa me-2"
                               :style="{color: getReminderTypeInfo(reminder.title).color}"></i>
                            <h6 class="mb-0" :class="{'text-decoration-line-through text-muted': reminder.is_done}">
                              {{ reminder.title }}
                            </h6>
                          </div>
                          <p class="text-muted small mb-2">{{ reminder.message }}</p>
                          <div class="small">
                            <span class="badge bg-info me-1">
                              <i class="fa fa-clock me-1"></i>{{ formatTime(reminder.time) }}
                            </span>
                            <span class="badge me-1" 
                                  :class="reminder.is_done ? 'bg-success' : 'bg-warning'">
                              {{ reminder.is_done ? 'Completed' : 'Pending' }}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div class="d-flex gap-1">
                        <button v-if="!reminder.is_done" 
                                class="btn btn-sm btn-success" 
                                @click="markReminderDone(reminder.id)">
                          <i class="fa fa-check"></i> Done
                        </button>
                        <button v-if="!reminder.is_event && !reminder.is_appointment" 
                                class="btn btn-sm btn-outline-danger" 
                                @click="deleteReminder(reminder.id)">
                          <i class="fa fa-trash"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Upcoming Activities -->
          <div v-if="upcomingReminders.length > 0" class="card mb-4">
            <div class="card-header" style="background: linear-gradient(45deg, #17a2b8, #138496); color: white;">
              <h5 class="mb-0">
                <i class="fa fa-calendar-alt me-2"></i>Upcoming Activities
              </h5>
            </div>
            <div class="card-body">
              <div class="row">
                <div v-for="reminder in upcomingReminders.slice(0, 6)" :key="reminder.id" class="col-md-4 mb-3">
                  <div class="card h-100">
                    <div class="card-body">
                      <div class="d-flex align-items-center mb-2">
                        <i :class="getReminderTypeInfo(reminder.title).icon" 
                           class="fa me-2"
                           :style="{color: getReminderTypeInfo(reminder.title).color}"></i>
                        <h6 class="mb-0">{{ reminder.title }}</h6>
                      </div>
                      <p class="text-muted small mb-2">{{ reminder.message }}</p>
                      <div class="small">
                        <span class="badge bg-primary me-1">
                          <i class="fa fa-calendar me-1"></i>{{ formatDate(reminder.date || reminder.start_date) }}
                        </span>
                        <span class="badge bg-info">
                          <i class="fa fa-clock me-1"></i>{{ formatTime(reminder.time) }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>

        <!-- Add Reminder Modal -->
        <div v-if="showAddForm" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
          <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content" style="border-radius: 16px;">
              <div class="modal-header" style="background: linear-gradient(45deg, #28a745, #20c997); color: white;">
                <h5 class="modal-title">Add New Activity</h5>
                <button type="button" class="btn-close btn-close-white" @click="resetForm"></button>
              </div>
              <div class="modal-body">
                <form @submit.prevent="createReminder">
                  <div class="mb-3">
                    <label class="form-label fw-semibold">Activity Type</label>
                    <select v-model="newReminder.type" class="form-control">
                      <option v-for="type in reminderTypes" :value="type.value" :key="type.value">
                        {{ type.label }}
                      </option>
                    </select>
                  </div>
                  
                  <div class="mb-3">
                    <label class="form-label fw-semibold">Title *</label>
                    <input type="text" v-model="newReminder.title" class="form-control" 
                           placeholder="e.g., Take morning medication" required>
                  </div>
                  
                  <div class="mb-3">
                    <label class="form-label fw-semibold">Description</label>
                    <textarea v-model="newReminder.message" class="form-control" rows="3"
                              placeholder="Additional details about this activity..."></textarea>
                  </div>
                  
                  <div class="row">
                    <div class="col-md-6 mb-3">
                      <label class="form-label fw-semibold">Time *</label>
                      <input type="time" v-model="newReminder.time" class="form-control" required>
                    </div>
                    <div class="col-md-6 mb-3">
                      <label class="form-label fw-semibold">Start Date</label>
                      <input type="date" v-model="newReminder.start_date" class="form-control">
                    </div>
                  </div>
                  
                  <div class="mb-3">
                    <label class="form-label fw-semibold">Frequency</label>
                    <select v-model="newReminder.frequency" class="form-control">
                      <option v-for="freq in frequencyOptions" :value="freq.value" :key="freq.value">
                        {{ freq.label }}
                      </option>
                    </select>
                  </div>
                  
                  <div class="text-end">
                    <button type="button" class="btn btn-secondary me-2" @click="resetForm">Cancel</button>
                    <button type="submit" class="btn btn-success">
                      <i class="fa fa-plus me-1"></i>Create Activity
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  `
});
