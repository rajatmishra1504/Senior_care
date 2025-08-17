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
        type: 'medicine',
        weeklyStartDate: '',
        fromDate: '',
        toDate: '',
        grace_period_minutes: 30
      },
      reminderTypes: [
        { value: 'medicine', label: '💊 Medicine', icon: 'fa-pills' },
        { value: 'bath', label: '🛁 Bath', icon: 'fa-shower' },
        { value: 'exercise', label: '🏃 Exercise', icon: 'fa-running' },
        { value: 'meal', label: '🍽️ Meal', icon: 'fa-utensils' },
        { value: 'appointment', label: '🏥 Doctor Visit', icon: 'fa-stethoscope' },
        { value: 'therapy', label: '🧘 Therapy', icon: 'fa-heart' },
        { value: 'sleep', label: '😴 Sleep', icon: 'fa-bed' },
        { value: 'walk', label: '� Walk', icon: 'fa-walking' },
        { value: 'water', label: '� Drink Water', icon: 'fa-tint' },
        { value: 'social', label: '� Social Time', icon: 'fa-users' },
        { value: 'phone', label: '📞 Phone Call', icon: 'fa-phone' },
        { value: 'custom', label: '📝 Other', icon: 'fa-clock' }
      ],
      frequencyOptions: [
        { value: 'daily', label: 'Daily' },
        { value: 'weekly', label: 'Weekly' },
        { value: 'custom', label: 'Custom' }
      ],
      gracePeriodOptions: [
        { value: 15, label: '15 minutes' },
        { value: 30, label: '30 minutes' },
        { value: 45, label: '45 minutes' },
        { value: 60, label: '1 hour' },
        { value: 90, label: '1 hour 30 minutes' },
        { value: 120, label: '2 hours' }
      ],
      currentDate: new Date().toLocaleDateString('en-CA'), // Use local date in YYYY-MM-DD format
      selectedDate: new Date().toLocaleDateString('en-CA'),
      stats: {
        totalToday: 0,
        completed: 0,
        pending: 0,
        missed: 0,
        gracePeriod: 0
      },
      currentTime: new Date(),
      timeUpdateInterval: null,
      lastMissedCheck: null  // Throttling for duplicate prevention
    };
  },

  mounted() {
    this.loadReminders();
    this.updateStats();
    this.startTimeUpdater();
  },

  beforeDestroy() {
    if (this.timeUpdateInterval) {
      clearInterval(this.timeUpdateInterval);
    }
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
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
      const todayReminders = this.filteredTodayReminders;
      this.stats.totalToday = todayReminders.length;
      this.stats.completed = todayReminders.filter(r => r.is_done).length;
      
      // Update status based on current time and grace periods
      const now = this.currentTime;
      const today = now.toLocaleDateString('en-CA');
      
      todayReminders.forEach(reminder => {
        // CRITICAL FIX: Use the reminder's actual date, not today's date
        const reminderDate = reminder.start_date || today;
        const [hours, minutes] = reminder.time.split(':');
        
        // Create reminder datetime using the reminder's actual date
        const reminderTime = new Date(reminderDate + 'T' + reminder.time + ':00');
        
        const gracePeriod = reminder.grace_period_minutes || 30;
        const graceDeadline = new Date(reminderTime.getTime() + (gracePeriod * 60 * 1000));
        
        if (!reminder.is_done) {
          // Only rely on backend for missed status - don't override with frontend timing
          if (reminder.missed_count > 0 || reminder.grace_period_notified) {
            reminder.isMissed = true;
            reminder.inGracePeriod = false;
          } else if (now > reminderTime && now <= graceDeadline) {
            reminder.isMissed = false;
            reminder.inGracePeriod = true;
          } else {
            reminder.isMissed = false;
            reminder.inGracePeriod = false;
          }
        } else {
          reminder.isMissed = false;
          reminder.inGracePeriod = false;
        }
      });
      
      this.stats.missed = todayReminders.filter(r => r.isMissed).length;
      this.stats.gracePeriod = todayReminders.filter(r => r.inGracePeriod).length;
      this.stats.pending = todayReminders.filter(r => !r.is_done && !r.isMissed && !r.inGracePeriod).length;
    },

    startTimeUpdater() {
      // Update current time every minute and check for missed reminders
      this.timeUpdateInterval = setInterval(() => {
        this.currentTime = new Date();
        this.updateStats();
        this.checkMissedReminders(); // Auto-check for missed reminders
      }, 60000); // Update every minute
      
      // Also update every 10 seconds for more responsive timer display
      this.timerInterval = setInterval(() => {
        this.currentTime = new Date();
      }, 10000);
    },

    async checkMissedReminders() {
      // DUPLICATE PREVENTION: Throttle calls to prevent rapid repeated requests
      const now = Date.now();
      if (this.lastMissedCheck && (now - this.lastMissedCheck) < 30000) {
        console.log("Skipping missed reminder check - called too recently");
        return;
      }
      this.lastMissedCheck = now;

      // Call backend to check and update missed reminders
      try {
        const response = await fetch("/api/v1/reminders/check-missed", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data.missed_count > 0) {
            console.log(`Found ${data.missed_count} missed activities, caregivers notified`);
            // Reload reminders to get updated status
            await this.loadReminders();
          }
        }
      } catch (error) {
        console.error("Error checking missed reminders:", error);
      }
    },

    getTimeLeft(reminder) {
      if (reminder.is_done) return null;
      
      const now = this.currentTime;
      
      // CRITICAL FIX: Use reminder's actual date, not today's date
      const reminderDate = reminder.start_date || now.toLocaleDateString('en-CA');
      const reminderTime = new Date(reminderDate + 'T' + reminder.time + ':00');
      
      const gracePeriod = reminder.grace_period_minutes || 30;
      const graceDeadline = new Date(reminderTime.getTime() + (gracePeriod * 60 * 1000));
      
      // Don't override backend status - if backend says it's missed, respect that
      if (reminder.missed_count > 0 || reminder.grace_period_notified) {
        return 'MISSED';
      } else if (now > graceDeadline) {
        return 'MISSED';
      } else if (now > reminderTime) {
        // In grace period
        const graceTimeLeft = graceDeadline - now;
        const minutesLeft = Math.floor(graceTimeLeft / (1000 * 60));
        return `Grace: ${minutesLeft}m left`;
      } else {
        // Before deadline
        const timeDiff = reminderTime - now;
        const hoursLeft = Math.floor(timeDiff / (1000 * 60 * 60));
        const minutesLeft = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
        
        if (hoursLeft > 0) {
          return `${hoursLeft}h ${minutesLeft}m left`;
        } else {
          return `${minutesLeft}m left`;
        }
      }
    },

    getReminderStatus(reminder) {
      if (reminder.is_done) {
        return { status: 'Completed', class: 'bg-success', icon: 'fa-check-circle' };
      } else if (reminder.isMissed) {
        return { status: 'Missed', class: 'bg-danger', icon: 'fa-exclamation-triangle' };
      } else if (reminder.inGracePeriod) {
        return { status: 'Grace Period', class: 'bg-warning', icon: 'fa-hourglass-half' };
      } else {
        return { status: 'Pending', class: 'bg-info', icon: 'fa-clock' };
      }
    },

    getReminderCardClass(reminder) {
      if (reminder.is_done) {
        return 'border-success';
      } else if (reminder.isMissed) {
        return 'border-danger';
      } else if (reminder.inGracePeriod) {
        return 'border-warning';
      } else {
        return 'border-info';
      }
    },

    async createReminder() {
      // Date validation for past dates
      const today = new Date();
      today.setHours(0,0,0,0);
      let selectedDate = null;
      if (this.newReminder.frequency === 'daily') {
        if (!this.newReminder.start_date) {
          this.showAlert('Please select a start date.', 'error');
          return;
        }
        selectedDate = new Date(this.newReminder.start_date);
      } else if (this.newReminder.frequency === 'weekly') {
        if (!this.newReminder.weeklyStartDate) {
          this.showAlert('Please select a start date for weekly activity.', 'error');
          return;
        }
        selectedDate = new Date(this.newReminder.weeklyStartDate);
      } else if (this.newReminder.frequency === 'custom') {
        if (!this.newReminder.fromDate) {
          this.showAlert('Please select a from date for custom activity.', 'error');
          return;
        }
        selectedDate = new Date(this.newReminder.fromDate);
      }
      if (selectedDate && selectedDate < today) {
        this.showAlert('You cannot select a past date for activity.', 'error');
        return;
      }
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
        type: 'medicine',
        weeklyStartDate: '',
        fromDate: '',
        toDate: '',
        grace_period_minutes: 30
      };
      this.showAddForm = false;
      this.showEditForm = false;
      this.currentEditReminder = null;
    },

    getDayFromDate(dateString) {
      const date = new Date(dateString);
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      return days[date.getDay()];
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
      console.log('goBack() called from daily activities');
      console.log('Current route:', this.$route.path);
      console.log('Navigating to: /senior/dashboard');
      console.log('Token exists:', !!sessionStorage.getItem('token'));
      console.log('User role:', sessionStorage.getItem('role'));
      
      this.$router.push('/senior/dashboard').catch(err => {
        console.error('Navigation error:', err);
        // Fallback: try going to root and let auth guard redirect
        this.$router.push('/');
      });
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
            <div class="col-md-2 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                <div class="card-body text-white text-center">
                  <i class="fa fa-calendar-day fa-2x mb-2"></i>
                  <h4 class="mb-1">{{ stats.totalToday }}</h4>
                  <p class="mb-0 small">Total Today</p>
                </div>
              </div>
            </div>
            <div class="col-md-2 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);">
                <div class="card-body text-white text-center">
                  <i class="fa fa-check-circle fa-2x mb-2"></i>
                  <h4 class="mb-1">{{ stats.completed }}</h4>
                  <p class="mb-0 small">Completed</p>
                </div>
              </div>
            </div>
            <div class="col-md-2 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #17a2b8 0%, #138496 100%);">
                <div class="card-body text-white text-center">
                  <i class="fa fa-clock fa-2x mb-2"></i>
                  <h4 class="mb-1">{{ stats.pending }}</h4>
                  <p class="mb-0 small">Pending</p>
                </div>
              </div>
            </div>
            <div class="col-md-2 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #ffc107 0%, #ff8f00 100%);">
                <div class="card-body text-white text-center">
                  <i class="fa fa-hourglass-half fa-2x mb-2"></i>
                  <h4 class="mb-1">{{ stats.gracePeriod }}</h4>
                  <p class="mb-0 small">Grace Period</p>
                </div>
              </div>
            </div>
            <div class="col-md-2 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #ff6b6b 0%, #ee5a52 100%);">
                <div class="card-body text-white text-center">
                  <i class="fa fa-exclamation-triangle fa-2x mb-2"></i>
                  <h4 class="mb-1">{{ stats.missed }}</h4>
                  <p class="mb-0 small">Missed</p>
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
              <div class="d-flex justify-content-between mt-2 small text-muted">
                <span><i class="fa fa-check-circle text-success me-1"></i>Completed: {{ stats.completed }}</span>
                <span><i class="fa fa-clock text-info me-1"></i>Pending: {{ stats.pending }}</span>
                <span><i class="fa fa-hourglass-half text-warning me-1"></i>Grace: {{ stats.gracePeriod }}</span>
                <span><i class="fa fa-exclamation-triangle text-danger me-1"></i>Missed: {{ stats.missed }}</span>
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

          <!-- Grace Period Activities -->
          <div v-if="filteredTodayReminders.filter(r => r.inGracePeriod).length > 0" class="card mb-4">
            <div class="card-header" style="background: linear-gradient(45deg, #ffc107, #ff8f00); color: white;">
              <h5 class="mb-0">
                <i class="fa fa-hourglass-half me-2"></i>Activities in Grace Period
              </h5>
            </div>
            <div class="card-body">
              <div class="alert alert-warning" style="border-radius: 12px; border: none;">
                <i class="fa fa-exclamation-triangle me-2"></i>
                <strong>Attention!</strong> These activities are past their scheduled time but still within the grace period. Please complete them soon to avoid missing them.
              </div>
              <div class="row">
                <div v-for="reminder in filteredTodayReminders.filter(r => r.inGracePeriod)" :key="'grace-' + reminder.id" class="col-md-6 mb-3">
                  <div class="card h-100 border-warning" style="background: rgba(255, 193, 7, 0.1);">
                    <div class="card-body">
                      <div class="d-flex justify-content-between align-items-start mb-2">
                        <div class="flex-grow-1">
                          <div class="d-flex align-items-center mb-2">
                            <i :class="getReminderTypeInfo(reminder.title).icon" 
                               class="fa me-2 text-warning"></i>
                            <h6 class="mb-0 text-warning">{{ reminder.title }}</h6>
                          </div>
                          <p class="text-muted small mb-2">{{ reminder.message }}</p>
                          <div class="small">
                            <span class="badge bg-warning me-1">
                              <i class="fa fa-clock me-1"></i>Scheduled: {{ formatTime(reminder.time) }}
                            </span>
                            <span class="badge bg-warning">
                              <i class="fa fa-hourglass-half me-1"></i>{{ getTimeLeft(reminder) }}
                            </span>
                            <span v-if="reminder.creator && reminder.creator.type === 'caregiver'" 
                                  class="badge bg-info ms-1">
                              <i class="fa fa-user-md me-1"></i>Added by {{ reminder.creator.name }}
                            </span>
                            <span v-else-if="reminder.creator && reminder.creator.type === 'self'" 
                                  class="badge bg-success ms-1">
                              <i class="fa fa-user me-1"></i>Added by You
                            </span>
                          </div>
                        </div>
                      </div>
                      <div class="d-flex gap-1">
                        <button class="btn btn-sm btn-success" 
                                @click="markReminderDone(reminder.id)">
                          <i class="fa fa-check"></i> Complete Now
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

            <div class="card mb-4">
            <div class="card-header" style="background: linear-gradient(45deg, #f093fb, #f5576c); color: white;">
              <h5 class="mb-0">
                <i class="fa fa-exclamation-triangle me-2"></i>Missed Activities
              </h5>
            </div>
            <div class="card-body">
              <div v-if="filteredTodayReminders.filter(r => r.isMissed).length === 0" class="text-center py-3">
                <i class="fa fa-smile fa-2x text-success mb-2"></i>
                <p class="text-muted mb-0">Great! No missed activities today</p>
              </div>
              <div v-else class="row">
                <div v-for="reminder in filteredTodayReminders.filter(r => r.isMissed)" :key="'missed-' + reminder.id" class="col-md-6 mb-3">
                  <div class="card h-100 border-danger" style="background: rgba(248, 215, 218, 0.3);">
                    <div class="card-body">
                      <div class="d-flex justify-content-between align-items-start mb-2">
                        <div class="flex-grow-1">
                          <div class="d-flex align-items-center mb-2">
                            <i :class="getReminderTypeInfo(reminder.title).icon" 
                               class="fa me-2 text-danger"></i>
                            <h6 class="mb-0 text-danger">{{ reminder.title }}</h6>
                          </div>
                          <p class="text-muted small mb-2">{{ reminder.message }}</p>
                          <div class="small">
                            <span class="badge bg-danger me-1">
                              <i class="fa fa-exclamation-triangle me-1"></i>Missed at {{ formatTime(reminder.time) }}
                            </span>
                            <span class="badge bg-secondary">
                              <i class="fa fa-clock me-1"></i>{{ getTimeLeft(reminder) }}
                            </span>
                            <span v-if="reminder.creator && reminder.creator.type === 'caregiver'" 
                                  class="badge bg-info ms-1">
                              <i class="fa fa-user-md me-1"></i>Added by {{ reminder.creator.name }}
                            </span>
                            <span v-else-if="reminder.creator && reminder.creator.type === 'self'" 
                                  class="badge bg-success ms-1">
                              <i class="fa fa-user me-1"></i>Added by You
                            </span>
                          </div>
                        </div>
                      </div>
                      <div class="d-flex gap-1">
                        <button class="btn btn-sm btn-success" 
                                @click="markReminderDone(reminder.id)">
                          <i class="fa fa-check"></i> Mark Done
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

          <!-- Today's Activities -->
          <div class="card mb-4">
            <div class="card-header" style="background: linear-gradient(45deg, #6f42c1, #563d7c); color: white;">
              <h5 class="mb-0">
                <i class="fa fa-calendar-day me-2"></i>Today's Activities
              </h5>
            </div>
            <div class="card-body">
              <div v-if="filteredTodayReminders.filter(r => !r.isMissed && !r.inGracePeriod).length === 0" class="text-center py-4">
                <i class="fa fa-clock fa-3x text-muted mb-3"></i>
                <p class="text-muted">No activities scheduled for today</p>
                <button class="btn btn-primary" @click="openAddForm">
                  <i class="fa fa-plus me-1"></i>Add Your First Activity
                </button>
              </div>
              <div v-else class="row">
                <div v-for="reminder in filteredTodayReminders.filter(r => !r.isMissed && !r.inGracePeriod)" :key="reminder.id" class="col-md-6 mb-3">
                  <div class="card h-100" :class="getReminderCardClass(reminder)">
                    <div class="card-body">
                      <div class="d-flex justify-content-between align-items-start mb-2">
                        <div class="flex-grow-1">
                          <div class="d-flex align-items-center mb-2">
                            <i :class="[getReminderTypeInfo(reminder.title).icon, 'fa', 'me-2', {'text-success': reminder.is_done, 'text-danger': reminder.isMissed, 'text-warning': !reminder.is_done && !reminder.isMissed}]"></i>
                            <h6 class="mb-0" :class="{'text-decoration-line-through text-muted': reminder.is_done, 'text-danger': reminder.isMissed}">
                              {{ reminder.title }}
                            </h6>
                          </div>
                          <p class="text-muted small mb-2">{{ reminder.message }}</p>
                          <div class="small">
                            <span class="badge bg-info me-1">
                              <i class="fa fa-clock me-1"></i>{{ formatTime(reminder.time) }}
                            </span>
                            <span class="badge me-1" 
                                  :class="getReminderStatus(reminder).class">
                              <i :class="getReminderStatus(reminder).icon" class="fa me-1"></i>
                              {{ getReminderStatus(reminder).status }}
                            </span>
                            <span v-if="getTimeLeft(reminder) && !reminder.is_done" 
                                  class="badge" 
                                  :class="reminder.isMissed ? 'bg-danger' : 'bg-primary'">
                              <i class="fa fa-hourglass-half me-1"></i>{{ getTimeLeft(reminder) }}
                            </span>
                            <br>
                            <span v-if="reminder.creator && reminder.creator.type === 'caregiver'" 
                                  class="badge bg-info mt-1">
                              <i class="fa fa-user-md me-1"></i>Added by {{ reminder.creator.name }}
                            </span>
                            <span v-else-if="reminder.creator && reminder.creator.type === 'self'" 
                                  class="badge bg-success mt-1">
                              <i class="fa fa-user me-1"></i>Added by You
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
                        <br>
                        <span v-if="reminder.creator && reminder.creator.type === 'caregiver'" 
                              class="badge bg-info mt-1">
                          <i class="fa fa-user-md me-1"></i>Added by {{ reminder.creator.name }}
                        </span>
                        <span v-else-if="reminder.creator && reminder.creator.type === 'self'" 
                              class="badge bg-success mt-1">
                          <i class="fa fa-user me-1"></i>Added by You
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>

        <!-- Enhanced Add Reminder Modal -->
        <div v-if="showAddForm" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
          <div class="modal-dialog modal-dialog-centered modal-lg">
            <div class="modal-content" style="border-radius: 20px; border: none; backdrop-filter: blur(20px); background: rgba(255, 255, 255, 0.95);">
              <div class="modal-header" style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border-radius: 20px 20px 0 0; padding: 20px;">
                <h5 class="modal-title" style="font-weight: 600; font-size: 1.3rem;">
                  <i class="fa fa-plus-circle me-2"></i>Add New Activity
                </h5>
                <button type="button" class="btn-close btn-close-white" @click="resetForm"></button>
              </div>
              <div class="modal-body" style="padding: 30px;">
                <form @submit.prevent="createReminder">
                  <div class="row">
                    <div class="col-md-6 mb-3">
                      <label class="form-label fw-semibold text-dark">Activity Type:</label>
                      <select v-model="newReminder.type" class="form-select" style="border-radius: 12px; border: 2px solid #e9ecef; padding: 12px;">
                        <option v-for="type in reminderTypes" :key="type.value" :value="type.value">
                          {{ type.label }}
                        </option>
                      </select>
                    </div>
                    
                    <div class="col-md-6 mb-3">
                      <label class="form-label fw-semibold text-dark">Activity Title:</label>
                      <input v-model="newReminder.title" type="text" class="form-control" 
                             placeholder="e.g., Take morning medicine" style="border-radius: 12px; border: 2px solid #e9ecef; padding: 12px;" required>
                    </div>
                  </div>
                  
                  <!-- Description Field -->
                  <div class="mb-3">
                    <label class="form-label fw-semibold text-dark">Description:</label>
                    <textarea v-model="newReminder.message" class="form-control" rows="3"
                              placeholder="Additional details about this activity..." style="border-radius: 12px; border: 2px solid #e9ecef; padding: 12px;"></textarea>
                  </div>
                  
                  <div class="row">
                    <div class="col-md-6 mb-3">
                      <label class="form-label fw-semibold text-dark">Frequency:</label>
                      <select v-model="newReminder.frequency" class="form-select" style="border-radius: 12px; border: 2px solid #e9ecef; padding: 12px;">
                        <option v-for="freq in frequencyOptions" :key="freq.value" :value="freq.value">
                          {{ freq.label }}
                        </option>
                      </select>
                    </div>
                    
                    <div class="col-md-6 mb-3">
                      <label class="form-label fw-semibold text-dark">Time:</label>
                      <input v-model="newReminder.time" type="time" class="form-control" style="border-radius: 12px; border: 2px solid #e9ecef; padding: 12px;" required>
                    </div>
                  </div>
                  
                  <!-- Grace Period Field -->
                  <div class="mb-3">
                    <label class="form-label fw-semibold text-dark">
                      <i class="fa fa-hourglass-half me-2" style="color: #f093fb;"></i>Grace Period:
                    </label>
                    <select v-model="newReminder.grace_period_minutes" class="form-select" style="border-radius: 12px; border: 2px solid #e9ecef; padding: 12px;">
                      <option v-for="period in gracePeriodOptions" :key="period.value" :value="period.value">
                        {{ period.label }}
                      </option>
                    </select>
                    <div class="form-text text-muted">
                      <i class="fa fa-info-circle me-1"></i>
                      Time allowed after the deadline before marking as missed
                    </div>
                  </div>
                  
                  <!-- Enhanced Date Selection -->
                  <div v-if="newReminder.frequency === 'daily'" class="mb-3">
                    <label class="form-label fw-semibold text-dark">
                      <i class="fa fa-calendar-day me-2" style="color: #667eea;"></i>Start Date:
                    </label>
                    <input v-model="newReminder.start_date" type="date" class="form-control" style="border-radius: 12px; border: 2px solid #e9ecef; padding: 12px;">
                  </div>
                  
                  <div v-if="newReminder.frequency === 'weekly'">
                    <div class="mb-3">
                      <label class="form-label fw-semibold text-dark">
                        <i class="fa fa-calendar-week me-2" style="color: #667eea;"></i>Start Date:
                      </label>
                      <input v-model="newReminder.weeklyStartDate" type="date" class="form-control" style="border-radius: 12px; border: 2px solid #e9ecef; padding: 12px;">
                    </div>
                    <div v-if="newReminder.weeklyStartDate" class="mb-3">
                      <div class="alert alert-info" style="border-radius: 12px; border: none; background: linear-gradient(45deg, #17a2b8, #138496); color: white;">
                        <i class="fa fa-info-circle me-2"></i>
                        This will repeat every <strong>{{ getDayFromDate(newReminder.weeklyStartDate) }}</strong>
                      </div>
                    </div>
                  </div>
                  
                  <div v-if="newReminder.frequency === 'custom'">
                    <div class="row">
                      <div class="col-md-6 mb-3">
                        <label class="form-label fw-semibold text-dark">From Date:</label>
                        <input v-model="newReminder.fromDate" type="date" class="form-control" style="border-radius: 12px; border: 2px solid #e9ecef; padding: 12px;">
                      </div>
                      <div class="col-md-6 mb-3">
                        <label class="form-label fw-semibold text-dark">To Date:</label>
                        <input v-model="newReminder.toDate" type="date" class="form-control" style="border-radius: 12px; border: 2px solid #e9ecef; padding: 12px;">
                      </div>
                    </div>
                  </div>
                  
                  <div class="text-end mt-4">
                    <button type="button" class="btn btn-outline-secondary me-3" @click="resetForm" style="border-radius: 12px; padding: 10px 25px; font-weight: 500; border-width: 2px;">
                      <i class="fa fa-times me-1"></i>Cancel
                    </button>
                    <button type="submit" class="btn text-white" style="background: linear-gradient(45deg, #28a745, #20c997); border: none; border-radius: 12px; padding: 10px 25px; font-weight: 500; box-shadow: 0 4px 15px rgba(40, 167, 69, 0.3);">
                      <i class="fa fa-save me-1"></i>Save Activity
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
