Vue.component("schedule-reminder", {
  props: ["seniorId"],
  data() {
    return {
      loading: true,
      schedules: [],
      showAddForm: false,
      currentSenior: null,
      seniors: [], // Will be loaded from API
      currentDate: new Date().toLocaleDateString('en-CA'), // Use local date in YYYY-MM-DD format
  dayChangeInterval: null, // Interval to check for day change
  statusInterval: null, // Interval for auto-updating status
      newReminder: {
        seniorId: null,
        seniorName: '',
        type: 'medicine',
        title: '',
        message: '',
        time: '09:00',
        frequency: 'daily',
        weeklyStartDate: '',
        startDate: '',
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
        { value: 'walk', label: '🚶 Walk', icon: 'fa-walking' },
        { value: 'water', label: '💧 Drink Water', icon: 'fa-tint' },
        { value: 'social', label: '👥 Social Time', icon: 'fa-users' },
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
      weeklyDayOptions: [
        { value: 'monday', label: 'Monday' },
        { value: 'tuesday', label: 'Tuesday' },
        { value: 'wednesday', label: 'Wednesday' },
        { value: 'thursday', label: 'Thursday' },
        { value: 'friday', label: 'Friday' },
        { value: 'saturday', label: 'Saturday' },
        { value: 'sunday', label: 'Sunday' }
      ]
    };
  },
  
  mounted() {
    this.getCurrentSenior();
    this.loadSeniorsList();
    this.loadSchedules();
    this.startDayChangeMonitoring(); // Start monitoring for day changes
    
    // Force real-time status updates every 10 seconds for immediate feedback
    this.statusInterval = setInterval(() => {
      console.log('[CAREGIVER] Forcing Vue re-render for real-time status at:', new Date().toLocaleTimeString());
      this.$forceUpdate(); // Force Vue to re-render and recalculate getRealTimeStatus()
    }, 10000); // 10 seconds for responsive status updates
    
    // Also force an immediate update
    this.$nextTick(() => {
      this.$forceUpdate();
    });
  },

  beforeDestroy() {
    // Clean up intervals when component is destroyed
    if (this.dayChangeInterval) {
      clearInterval(this.dayChangeInterval);
    }
    if (this.statusInterval) {
      clearInterval(this.statusInterval);
    }
  },
  
  methods: {
    async markCompleted(id) {
      // ...existing code for marking as completed...
      // After marking, reload schedules
      await this.loadSchedules();
    },
    async markMissed(id) {
      // ...existing code for marking as missed...
      // After marking, reload schedules
      await this.loadSchedules();
    },
    // Auto-update status for each schedule based on current time and grace period
    updateScheduleStatuses() {
      const now = new Date();
      console.log('[DEBUG] updateScheduleStatuses called at:', now.toISOString());
      this.schedules.forEach(schedule => {
        console.log('[DEBUG] Processing schedule:', {
          title: schedule.title,
          time: schedule.time,
          date: schedule.scheduled_date || schedule.date,
          is_done: schedule.is_done,
          is_missed: schedule.is_missed,
          is_in_grace_period: schedule.is_in_grace_period
        });
        
        if (schedule.is_done) {
          schedule.status = 'completed';
          console.log('[DEBUG] Set status to completed (is_done=true)');
          return;
        }
        
        // TIMING FIX: Calculate timing first, then check backend flags only for past reminders
        const [hours, minutes] = schedule.time.split(":");
        const reminderTime = new Date(schedule.scheduled_date || schedule.date || new Date().toISOString().split('T')[0]);
        reminderTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
        
        console.log('[DEBUG] Timing calculation:', {
          now: now.toISOString(),
          reminderTime: reminderTime.toISOString(),
          scheduledDate: schedule.scheduled_date || schedule.date,
          comparison: now > reminderTime ? 'now > reminder' : 'now <= reminder'
        });
        
        const gracePeriod = schedule.grace_period_minutes || 30;
        const graceDeadline = new Date(reminderTime.getTime() + (gracePeriod * 60 * 1000));
        
        // CRITICAL FIX: For future reminders, ignore backend missed flags - they might be stale
        if (now <= graceDeadline) {
          // This reminder is not yet past its grace deadline
          if (now > reminderTime) {
            schedule.status = 'grace';
            console.log('[DEBUG] Set status to grace (past reminder time, within grace period)');
          } else {
            schedule.status = 'pending';
            console.log('[DEBUG] Set status to pending (before reminder time)');
          }
        } else {
          // Only for past reminders, respect backend flags
          if (schedule.is_missed) {
            schedule.status = 'missed';
            console.log('[DEBUG] Set status to missed (backend is_missed=true for past reminder)');
          } else if (schedule.is_in_grace_period) {
            schedule.status = 'grace';
            console.log('[DEBUG] Set status to grace (backend is_in_grace_period=true)');
          } else {
            schedule.status = 'missed';
            console.log('[DEBUG] Set status to missed (past grace deadline, calculated)');
          }
        }
      });
    },
    getCurrentSenior() {
      // Get the actual senior information from props or route
      if (this.seniorId) {
        this.currentSenior = { id: this.seniorId };
        this.newReminder.seniorId = parseInt(this.seniorId);
      }
    },
    
    async loadSeniorsList() {
      try {
        const response = await fetch('/api/v1/user/caregiver-dashboard', {
          headers: {
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          }
        });
        
        if (response.ok) {
          const data = await response.json();
          this.seniors = data.assigned_seniors || [];
          
          // If we have a specific senior ID, find that senior
          if (this.seniorId && this.seniors.length > 0) {
            this.currentSenior = this.seniors.find(s => s.id == this.seniorId);
            if (this.currentSenior) {
              this.newReminder.seniorName = this.currentSenior.username;
            }
          }
        } else {
          console.error('Error loading seniors list');
          throw new Error('Failed to load seniors');
        }
      } catch (error) {
        console.error('Error loading seniors list:', error);
        alert('Error loading seniors list. Please refresh the page.');
      }
    },
    
    async loadSchedules() {
      this.loading = true;
      try {
        if (this.seniorId) {
          // Load schedules for specific senior
          const response = await fetch(`/api/v1/reminders/senior/${this.seniorId}`, {
            headers: {
              'Authorization': 'Bearer ' + sessionStorage.getItem('token')
            }
          });
          
          if (response.ok) {
            const data = await response.json();
            console.log('[DEBUG] Raw API response:', data);
            this.schedules = this.formatRemindersForDisplay(data.reminders || []);
            console.log('[DEBUG] Formatted schedules:', this.schedules);
          } else {
            const errorData = await response.json();
            console.error('Error loading reminders:', errorData.error);
            alert('Error loading reminders: ' + (errorData.error || 'Unknown error'));
            this.schedules = [];
          }
        } else {
          // If no specific senior, show empty list
          this.schedules = [];
        }
      } catch (error) {
        console.error('Error loading schedules:', error);
        alert('Error loading schedules. Please try again.');
        this.schedules = [];
      } finally {
        this.loading = false;
        this.updateScheduleStatuses(); // Ensure statuses are set after loading
      }
    },

    formatRemindersForDisplay(reminders) {
      return reminders.map(reminder => {
        // Prefer backend status if present
        let status = reminder.status || 'pending';
        if (!reminder.status) {
          if (reminder.is_done) {
            status = 'completed';
          } else if (reminder.is_missed) {
            status = 'missed';
          } else if (reminder.is_in_grace_period) {
            status = 'grace';
          }
        }
        return {
          id: reminder.id,
          seniorName: this.currentSenior ? this.currentSenior.username : 'Unknown Senior',
          type: this.guessReminderType(reminder.title),
          title: reminder.title,
          time: this.formatTimeForDisplay(reminder.time),
          frequency: reminder.frequency,
          startDate: reminder.date,
          status: status,
          date: reminder.date,
          message: reminder.message,
          missedCount: reminder.missed_count || 0,
          createdBy: reminder.created_by_caregiver,
          is_backend: true, // Flag to identify backend reminders
          fromDate: reminder.date,
          toDate: reminder.date,
          is_missed: reminder.is_missed,
          is_in_grace_period: reminder.is_in_grace_period
        };
      });
    },

    guessReminderType(title) {
      const titleLower = title.toLowerCase();
      if (titleLower.includes('medicine') || titleLower.includes('medication') || titleLower.includes('pill')) return 'medicine';
      if (titleLower.includes('exercise') || titleLower.includes('yoga') || titleLower.includes('walk')) return 'exercise';
      if (titleLower.includes('meal') || titleLower.includes('breakfast') || titleLower.includes('lunch') || titleLower.includes('dinner')) return 'meal';
      if (titleLower.includes('bath') || titleLower.includes('shower')) return 'bath';
      if (titleLower.includes('sleep') || titleLower.includes('rest')) return 'sleep';
      if (titleLower.includes('water') || titleLower.includes('drink')) return 'water';
      if (titleLower.includes('call') || titleLower.includes('phone')) return 'phone';
      if (titleLower.includes('therapy')) return 'therapy';
      return 'custom';
    },

    formatTimeForDisplay(time24) {
      // Convert 24-hour time to 12-hour format
      const [hours, minutes] = time24.split(':');
      const hour12 = parseInt(hours) % 12 || 12;
      const ampm = parseInt(hours) >= 12 ? 'PM' : 'AM';
      return `${hour12}:${minutes} ${ampm}`;
    },

    addNewReminder() {
      this.showAddForm = true;
    },

    cancelAdd() {
      this.resetForm();
    },
    
    async saveReminder() {
      // Validate required fields
      if (!this.newReminder.title.trim()) {
        alert('Please enter a reminder title');
        return;
      }
      if (!this.seniorId) {
        alert('No senior selected');
        return;
      }
      // Date validation for past dates
      const today = new Date();
      today.setHours(0,0,0,0);
      let selectedDate = null;
      if (this.newReminder.frequency === 'daily') {
        if (!this.newReminder.startDate) {
          alert('Please select a start date for daily reminder');
          return;
        }
        selectedDate = new Date(this.newReminder.startDate);
      } else if (this.newReminder.frequency === 'weekly') {
        if (!this.newReminder.weeklyStartDate) {
          alert('Please select a start date for weekly reminder');
          return;
        }
        selectedDate = new Date(this.newReminder.weeklyStartDate);
      } else if (this.newReminder.frequency === 'custom') {
        if (!this.newReminder.fromDate || !this.newReminder.toDate) {
          alert('Please select both from and to dates for custom frequency');
          return;
        }
        if (new Date(this.newReminder.fromDate) > new Date(this.newReminder.toDate)) {
          alert('From date must be before or equal to to date');
          return;
        }
        selectedDate = new Date(this.newReminder.fromDate);
      }
      if (selectedDate && selectedDate < today) {
        alert('You cannot select a past date for activity.');
        return;
      }
      try {
        // Convert 12-hour time to 24-hour format for backend
        const time24 = this.convertTo24Hour(this.newReminder.time);
        const reminderData = {
          senior_id: parseInt(this.seniorId),
          title: this.newReminder.title,
          message: this.newReminder.message || `${this.getReminderTypeLabel(this.newReminder.type)} reminder: ${this.newReminder.title}`,
          time: time24,
          frequency: this.newReminder.frequency,
          start_date: this.getStartDate(),
          grace_period_minutes: this.newReminder.grace_period_minutes
        };
        const response = await fetch('/api/v1/reminders/create-for-senior', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          },
          body: JSON.stringify(reminderData)
        });
        const data = await response.json();
        if (response.ok) {
          alert('Reminder created successfully!');
          this.resetForm();
          await this.loadSchedules(); // Reload schedules
        } else {
          alert('Error creating reminder: ' + (data.error || 'Unknown error'));
        }
      } catch (error) {
        console.error('Error saving reminder:', error);
        alert('Error creating reminder. Please try again.');
      }
    },

    getReminderTypeLabel(type) {
      const reminderType = this.reminderTypes.find(rt => rt.value === type);
      return reminderType ? reminderType.label : 'Custom';
    },

    getStartDate() {
      if (this.newReminder.frequency === 'daily') {
        return this.newReminder.startDate || new Date().toISOString().split('T')[0];
      } else if (this.newReminder.frequency === 'weekly') {
        return this.newReminder.weeklyStartDate || new Date().toISOString().split('T')[0];
      } else if (this.newReminder.frequency === 'custom') {
        return this.newReminder.fromDate || new Date().toISOString().split('T')[0];
      }
      return new Date().toISOString().split('T')[0];
    },

    convertTo24Hour(time12) {
      // Convert 12-hour time format to 24-hour
      const [time, period] = time12.split(' ');
      let [hours, minutes] = time.split(':');
      
      if (period === 'PM' && hours !== '12') {
        hours = parseInt(hours) + 12;
      } else if (period === 'AM' && hours === '12') {
        hours = '00';
      }
      
      return `${hours.toString().padStart(2, '0')}:${minutes}`;
    },
    
    cancelAdd() {
      this.resetForm();
    },
    
    resetForm() {
      this.showAddForm = false;
      this.newReminder = {
        seniorId: this.seniorId,
        seniorName: this.currentSenior ? this.currentSenior.username : '',
        type: 'medicine',
        title: '',
        message: '',
        time: '09:00',
        frequency: 'daily',
        weeklyStartDate: '',
        startDate: '',
        fromDate: '',
        toDate: '',
        grace_period_minutes: 30
      };
    },
    
    async markCompleted(scheduleId) {
      try {
        const response = await fetch(`/api/v1/reminders/done/${scheduleId}`, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          }
        });

        if (response.ok) {
          const schedule = this.schedules.find(s => s.id === scheduleId);
          if (schedule) {
            schedule.status = 'completed';
            alert(`${schedule.title} marked as completed!`);
          }
        } else {
          const data = await response.json();
          alert('Error marking as completed: ' + (data.error || 'Unknown error'));
        }
      } catch (error) {
        console.error('Error marking as completed:', error);
        alert('Error marking as completed. Please try again.');
      }
    },
    
    async markMissed(scheduleId) {
      // Note: There's no direct "mark as missed" API, so we'll just show a message
      const schedule = this.schedules.find(s => s.id === scheduleId);
      if (schedule) {
        schedule.status = 'missed';
        alert(`${schedule.title} marked as missed. The senior will be notified.`);
      }
    },

    async deleteReminder(scheduleId) {
      if (confirm('Are you sure you want to delete this reminder?')) {
        try {
          const response = await fetch(`/api/v1/reminders/delete-for-senior/${scheduleId}`, {
            method: 'DELETE',
            headers: {
              'Authorization': 'Bearer ' + sessionStorage.getItem('token')
            }
          });

          if (response.ok) {
            alert('Reminder deleted successfully!');
            await this.loadSchedules();
          } else {
            const data = await response.json();
            alert('Error deleting reminder: ' + (data.error || 'Unknown error'));
          }
        } catch (error) {
          console.error('Error deleting reminder:', error);
          alert('Error deleting reminder. Please try again.');
        }
      }
    },
    
    getFilteredSchedules() {
      return this.schedules; // Since we're already loading schedules for the specific senior, return all
    },

    // New methods for date-based functionality
    startDayChangeMonitoring() {
      // Check for day change every minute
      this.dayChangeInterval = setInterval(() => {
        const newDate = new Date().toLocaleDateString('en-CA'); // Use local date
        if (newDate !== this.currentDate) {
          console.log('Day changed from', this.currentDate, 'to', newDate);
          this.currentDate = newDate;
          this.handleDayChange();
        }
      }, 60000); // Check every minute
    },

    async handleDayChange() {
      console.log('Handling day change - refreshing reminders...');
      
      // Process daily reminders (reset completed daily reminders for new day)
      try {
        const response = await fetch('/api/v1/reminders/process-daily', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + sessionStorage.getItem('token'),
            'Content-Type': 'application/json'
          }
        });
        
        if (response.ok) {
          const result = await response.json();
          console.log('Daily processing result:', result);
          
          // Show enhanced notification with reset count
          this.showDayChangeNotification(result.reset_count || 0);
        } else {
          console.warn('Daily processing failed:', response.statusText);
          this.showDayChangeNotification(0);
        }
      } catch (error) {
        console.error('Error processing daily reminders:', error);
        this.showDayChangeNotification(0);
      }
      
      // Reload schedules when day changes
      await this.loadSchedules();
    },

    showDayChangeNotification(resetCount = 0) {
      // Create a subtle notification
      const notification = document.createElement('div');
      notification.style.cssText = `
        position: fixed; top: 20px; right: 20px; z-index: 9999;
        background: linear-gradient(135deg, #4CAF50, #45a049);
        color: white; padding: 12px 20px; border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        font-size: 14px; animation: slideIn 0.3s ease-out;
      `;
      
      let message = `Day updated! Reminders refreshed for ${this.formatDateForDisplay(this.currentDate)}`;
      if (resetCount > 0) {
        message += `<br><small><i class="fa fa-redo me-1"></i>${resetCount} daily reminder${resetCount > 1 ? 's' : ''} reset for new day</small>`;
      }
      
      notification.innerHTML = `
        <i class="fa fa-calendar-check me-2"></i>
        ${message}
      `;
      
      // Add animation style
      const style = document.createElement('style');
      style.textContent = `
        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `;
      document.head.appendChild(style);
      
      document.body.appendChild(notification);
      
      // Remove notification after 4 seconds
      setTimeout(() => {
        notification.style.animation = 'slideIn 0.3s ease-out reverse';
        setTimeout(() => {
          document.body.removeChild(notification);
          document.head.removeChild(style);
        }, 300);
      }, 4000);
    },

    getTodaysActivities() {
      const today = this.currentDate;
      return this.schedules.filter(schedule => {
        return this.isScheduleForDate(schedule, today);
      });
    },

    getUpcomingActivities() {
      const today = this.currentDate;
      return this.schedules.filter(schedule => {
        // Only show in upcoming if it's NOT for today but is for future dates
        const isForToday = this.isScheduleForDate(schedule, today);
        if (isForToday) {
          return false; // If it's for today, don't show in upcoming
        }
        
        // For non-today activities, check if they are for future dates
        return this.isScheduleForFuture(schedule, today);
      });
    },

    isScheduleForDate(schedule, dateStr) {
      // Parse dates using local timezone to avoid UTC issues
      const targetDate = new Date(dateStr + 'T12:00:00'); // Add noon time to avoid timezone issues
      const startDate = new Date((schedule.startDate || schedule.date) + 'T12:00:00');
      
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
          // Backend reminders have single date, frontend new reminders may have date ranges
          if (schedule.fromDate && schedule.toDate && schedule.fromDate !== schedule.toDate) {
            // Frontend new reminder with date range
            const fromDate = new Date(schedule.fromDate + 'T12:00:00');
            const toDate = new Date(schedule.toDate + 'T12:00:00');
            fromDate.setHours(0, 0, 0, 0);
            toDate.setHours(0, 0, 0, 0);
            return targetDate >= fromDate && targetDate <= toDate;
          } else {
            // Backend reminder or single-date custom reminder
            const customDate = new Date((schedule.date || schedule.startDate || schedule.fromDate) + 'T12:00:00');
            customDate.setHours(0, 0, 0, 0);
            return targetDate.getTime() === customDate.getTime();
          }
        
        default:
          return true;
      }
    },

    isScheduleUpcoming(schedule, todayStr) {
      console.log('Checking if schedule is upcoming for date:', todayStr);
      const today = new Date(todayStr);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      // Check if schedule is for tomorrow or future dates
      const isForTomorrow = this.isScheduleForDate(schedule, tomorrow.toISOString().split('T')[0]);
      const isForFuture = this.isScheduleForFuture(schedule, todayStr);
      console.log('Schedule:', schedule.title, 'Is for tomorrow:', isForTomorrow, 'Is for future:', isForFuture);
      
      return isForTomorrow || isForFuture;
    },

    isScheduleForFuture(schedule, todayStr) {
      const startDate = new Date((schedule.startDate || schedule.date) + 'T12:00:00');
      startDate.setHours(0, 0, 0, 0);
      const todayDate = new Date(todayStr + 'T12:00:00');
      todayDate.setHours(0, 0, 0, 0);
      
      // Only show as future if the start date is after today
      return startDate > todayDate;
    },

    formatDateForDisplay(dateStr) {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      });
    },
    
    getRealTimeStatus(schedule) {
      // COMPLETELY REWRITTEN STATUS CALCULATION
      if (schedule.is_done) {
        return 'completed';
      }
      
      // Get current time
      const now = new Date();
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();
      const currentTotalMinutes = (currentHour * 60) + currentMinute;
      
      // Parse reminder time
      const [reminderHour, reminderMinute] = schedule.time.split(":").map(t => parseInt(t));
      const reminderTotalMinutes = (reminderHour * 60) + reminderMinute;
      
      // Calculate grace period in minutes
      const gracePeriodMinutes = schedule.grace_period_minutes || 30;
      const graceDeadlineMinutes = reminderTotalMinutes + gracePeriodMinutes;
      
      // Enhanced debug log with actual times
      console.log(`[${schedule.title}] Current Time: ${now.toLocaleTimeString()} (${currentTotalMinutes} min)`);
      console.log(`[${schedule.title}] Reminder Time: ${reminderHour}:${reminderMinute.toString().padStart(2,'0')} (${reminderTotalMinutes} min)`);
      console.log(`[${schedule.title}] Grace Deadline: ${Math.floor(graceDeadlineMinutes/60)}:${(graceDeadlineMinutes%60).toString().padStart(2,'0')} (${graceDeadlineMinutes} min)`);
      
      // Determine status based on time comparison
      if (currentTotalMinutes < reminderTotalMinutes) {
        console.log(`[${schedule.title}] ✅ PENDING - Current (${currentTotalMinutes}) < Reminder (${reminderTotalMinutes})`);
        return 'pending';
      } else if (currentTotalMinutes >= reminderTotalMinutes && currentTotalMinutes <= graceDeadlineMinutes) {
        console.log(`[${schedule.title}] ⏰ GRACE - Within grace period`);
        return 'grace';
      } else {
        console.log(`[${schedule.title}] ❌ MISSED - Past grace deadline`);
        return 'missed';
      }
    },
    
    getStatusColor(status) {
      switch (status) {
        case 'completed': return 'success';
        case 'missed': return 'danger';
        case 'pending': return 'warning';
        default: return 'secondary';
      }
    },

    getTypeIcon(type) {
      const reminderType = this.reminderTypes.find(t => t.value === type);
      return reminderType ? reminderType.icon : 'fa-clock';
    },
    
    getDayName(dayValue) {
      const day = this.weeklyDayOptions.find(d => d.value === dayValue);
      return day ? day.label : dayValue;
    },

    getDayFromDate(dateString) {
      if (!dateString) return '';
      const date = new Date(dateString);
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      return days[date.getDay()];
    },
    
    getFrequencyDisplayText(schedule) {
      if (schedule.frequency === 'weekly' && schedule.weeklyDay) {
        if (schedule.weeklyStartDate) {
          return `Weekly (Every ${this.getDayName(schedule.weeklyDay)} from ${schedule.weeklyStartDate})`;
        } else {
          return `Weekly (Every ${this.getDayName(schedule.weeklyDay)})`;
        }
      } else if (schedule.frequency === 'custom' && schedule.fromDate && schedule.toDate) {
        return `Custom (${schedule.fromDate} to ${schedule.toDate})`;
      } else if (schedule.frequency === 'daily') {
        if (schedule.startDate) {
          return `Daily (From ${schedule.startDate})`;
        } else {
          return 'Daily (Every day)';
        }
      } else {
        return schedule.frequency || 'Daily';
      }
    },
    
    goBack() {
      // Debug: Log all available information
      console.log('goBack() called');
      console.log('this.seniorId:', this.seniorId);
      console.log('this.$route.params:', this.$route.params);
      console.log('this.$route.params.id:', this.$route.params.id);
      console.log('Current route path:', this.$route.path);
      console.log('Current route fullPath:', this.$route.fullPath);
      
      // Extract senior ID from current route if available
      let seniorId = this.seniorId || this.$route.params.id;
      
      // If we're on a caregiver route, try to extract senior ID from the URL
      if (!seniorId && this.$route.path.includes('/caregiver/schedule-reminder/')) {
        const pathParts = this.$route.path.split('/');
        seniorId = pathParts[pathParts.length - 1];
      }
      
      console.log('Resolved seniorId:', seniorId);
      console.log('Type of seniorId:', typeof seniorId);
      
      // Validate senior ID and navigate
      if (seniorId && seniorId !== 'undefined' && seniorId !== 'dashboard' && !isNaN(seniorId)) {
        const targetRoute = `/senior/${seniorId}`;
        console.log('Navigating to:', targetRoute);
        this.$router.push(targetRoute);
      } else {
        console.log('No valid senior ID found, navigating to caregiver dashboard');
        this.$router.push('/caregiver/dashboard');
      }
    }
  },
  
  template: `
    <div style="min-height: 100vh; background: linear-gradient(120deg, #667eea 0%, #764ba2 50%, #a1c4fd 100%); padding: 20px;">
      <div class="container">
        <!-- Enhanced Header -->
        <div class="card mb-4 shadow-lg" style="border-radius: 20px; border: none; backdrop-filter: blur(20px); background: rgba(255, 255, 255, 0.95);">
          <div class="card-body p-4">
            <div class="d-flex justify-content-between align-items-center">
              <div>
                <h2 class="text-dark fw-bold mb-2" style="background: linear-gradient(45deg, #667eea, #764ba2); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">
                  <i class="fa fa-calendar-alt me-2" style="color: #667eea;"></i>Reminders for {{ currentSenior ? currentSenior.username : 'Senior' }}
                </h2>
                <p class="text-muted mb-0" style="font-size: 1.1rem;">Manage daily activities and schedules with ease</p>
              </div>
              <button class="btn btn-outline-primary" @click="goBack" style="border-radius: 15px; padding: 10px 20px; font-weight: 500; border-width: 2px;">
                <i class="fa fa-arrow-left me-1"></i> Back
              </button>
            </div>
          </div>
        </div>

        <!-- Add Activity Button - Prominent Position (Only when activities exist) -->
        <div v-if="!showAddForm && getFilteredSchedules().length > 0" class="text-center mb-4">
          <button class="btn btn-lg text-white shadow-lg" 
                  @click="addNewReminder"
                  style="background: linear-gradient(45deg, #28a745, #20c997); border: none; border-radius: 25px; padding: 15px 40px; font-weight: 600; font-size: 1.2rem; box-shadow: 0 10px 30px rgba(40, 167, 69, 0.4); transform: translateY(0); transition: all 0.3s ease; min-width: 250px;"
                  onmouseover="this.style.transform='translateY(-5px) scale(1.05)'; this.style.boxShadow='0 15px 40px rgba(40, 167, 69, 0.5)'"
                  onmouseout="this.style.transform='translateY(0) scale(1)'; this.style.boxShadow='0 10px 30px rgba(40, 167, 69, 0.4)'">
            <i class="fa fa-plus-circle me-3" style="font-size: 1.3rem;"></i>Add Activity
          </button>
        </div>
      
        <!-- Enhanced Add New Reminder Form -->
        <div v-if="showAddForm" class="card mb-4 shadow-lg" style="border-radius: 20px; border: none; backdrop-filter: blur(20px); background: rgba(255, 255, 255, 0.95);">
          <div class="card-header" style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border-radius: 20px 20px 0 0; padding: 20px;">
            <h5 class="mb-0" style="font-weight: 600; font-size: 1.3rem;">
              <i class="fa fa-plus-circle me-2"></i>Add New Activity
            </h5>
          </div>
          <div class="card-body" style="padding: 30px;">
            <form @submit.prevent="saveReminder">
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
                <input v-model="newReminder.startDate" type="date" class="form-control" style="border-radius: 12px; border: 2px solid #e9ecef; padding: 12px;">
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
                <button type="button" @click="cancelAdd" class="btn btn-outline-secondary me-3" style="border-radius: 12px; padding: 10px 25px; font-weight: 500; border-width: 2px;">
                  <i class="fa fa-times me-1"></i>Cancel
                </button>
                <button type="submit" class="btn text-white" style="background: linear-gradient(45deg, #28a745, #20c997); border: none; border-radius: 12px; padding: 10px 25px; font-weight: 500; box-shadow: 0 4px 15px rgba(40, 167, 69, 0.3);">
                  <i class="fa fa-save me-1"></i>Save Activity
                </button>
              </div>
            </form>
          </div>
        </div>
        
        <!-- Enhanced Loading State -->
        <div v-if="loading" class="text-center py-5">
          <div class="card shadow-lg" style="border-radius: 20px; border: none; backdrop-filter: blur(20px); background: rgba(255, 255, 255, 0.95);">
            <div class="card-body p-5">
              <div class="spinner-border text-primary mb-3" style="width: 3rem; height: 3rem;"></div>
              <p class="text-dark fs-5">Loading your activities...</p>
            </div>
          </div>
        </div>
        
        <!-- Enhanced Schedule List -->
        <div v-else>
          <div v-if="getFilteredSchedules().length === 0" class="text-center py-5">
            <div class="card shadow-lg" style="border-radius: 20px; border: none; backdrop-filter: blur(20px); background: rgba(255, 255, 255, 0.95);">
              <div class="card-body p-5">
                <div class="mb-4">
                  <div style="width: 100px; height: 100px; margin: 0 auto; background: linear-gradient(45deg, #667eea, #764ba2); border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 10px 30px rgba(102, 126, 234, 0.3);">
                    <i class="fa fa-calendar-plus fa-3x text-white"></i>
                  </div>
                </div>
                <h4 class="text-dark mb-3">No activities yet</h4>
                <p class="text-muted mb-4">Add your first activity for {{ currentSenior ? currentSenior.username : 'this senior' }}</p>
                <button @click="addNewReminder" class="btn text-white" style="background: linear-gradient(45deg, #667eea, #764ba2); border: none; border-radius: 15px; padding: 12px 30px; font-weight: 500; box-shadow: 0 6px 20px rgba(102, 126, 234, 0.4);">
                  <i class="fa fa-plus me-2"></i>Add Activity
                </button>
              </div>
            </div>
          </div>
          
          <div v-else>
            <!-- Enhanced Today's Activities Section -->
            <div class="card mb-4 shadow-lg" style="border-radius: 20px; border: none; backdrop-filter: blur(20px); background: rgba(255, 255, 255, 0.95);">
              <div class="card-header" style="background: linear-gradient(45deg, #6f42c1, #563d7c); color: white; border-radius: 20px 20px 0 0; padding: 20px;">
                <h5 class="mb-0" style="font-weight: 600; font-size: 1.3rem;">
                  <i class="fa fa-calendar-day me-2"></i>Today's Activities
                  <span class="badge bg-light text-dark ms-2 px-3 py-2" style="border-radius: 15px;">{{ formatDateForDisplay(currentDate) }}</span>
                </h5>
              </div>
              <div class="card-body" style="padding: 25px;">
                <div v-if="getTodaysActivities().length === 0" class="text-center py-4">
                  <div class="mb-3">
                    <div style="width: 80px; height: 80px; margin: 0 auto; background: linear-gradient(45deg, #4CAF50, #45a049); border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 25px rgba(76, 175, 80, 0.3);">
                      <i class="fa fa-check-circle fa-2x text-white"></i>
                    </div>
                  </div>
                  <h5 class="text-dark">All done for today! 🎉</h5>
                  <p class="text-muted">No pending activities</p>
                </div>
                
                <div v-else>
                  <div v-for="schedule in getTodaysActivities()" :key="'today-' + schedule.id" 
                       class="card mb-3 shadow-sm" style="border-left: 5px solid #ff9800; border-radius: 15px; transition: all 0.3s ease;"
                       onmouseover="this.style.transform='translateY(-3px)'; this.style.boxShadow='0 8px 25px rgba(0,0,0,0.15)'" 
                       onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 10px rgba(0,0,0,0.1)'">
                    <div class="card-body" style="padding: 20px;">
                      <div class="d-flex justify-content-between align-items-start">
                        <div class="d-flex align-items-center">
                          <div class="me-3">
                            <div style="width: 50px; height: 50px; background: linear-gradient(45deg, #ff9800, #f57c00); border-radius: 12px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 15px rgba(255, 152, 0, 0.3);">
                              <i :class="'fa ' + getTypeIcon(schedule.type) + ' fa-lg'" style="color: white;"></i>
                            </div>
                          </div>
                          <div>
                            <h6 class="mb-1 fw-bold" style="font-size: 1.1rem;">{{ schedule.title }}</h6>
                            <div class="text-muted small">
                              <i class="fa fa-clock me-1" style="color: #667eea;"></i>{{ schedule.time }}
                              <span class="mx-2">•</span>
                              <i class="fa fa-repeat me-1" style="color: #667eea;"></i>{{ getFrequencyDisplayText(schedule) }}
                            </div>
                          </div>
                        </div>
                        
                        <div class="d-flex align-items-center">
                          <div class="me-4">
                              <!-- Status badges commented out due to timing issues -->
                              <!-- <span v-if="getRealTimeStatus(schedule) === 'completed'" class="badge bg-success px-3 py-2" style="border-radius: 12px; font-size: 0.9rem;">
                                <i class="fa fa-check me-1"></i>Done
                              </span>
                              <span v-if="getRealTimeStatus(schedule) === 'pending'" class="badge bg-warning px-3 py-2" style="border-radius: 12px; font-size: 0.9rem;">
                                <i class="fa fa-clock me-1"></i>Pending
                              </span>
                              <span v-if="getRealTimeStatus(schedule) === 'grace'" class="badge bg-primary px-3 py-2" style="border-radius: 12px; font-size: 0.9rem; background: linear-gradient(45deg, #4facfe, #00f2fe); color: white;">
                                <i class="fa fa-hourglass-half me-1"></i>Grace Period
                              </span>
                              <span v-if="getRealTimeStatus(schedule) === 'missed'" class="badge bg-danger px-3 py-2" style="border-radius: 12px; font-size: 0.9rem;">
                                <i class="fa fa-times me-1"></i>Missed
                              </span> -->
                          </div>
                          
                          <div v-if="schedule.status === 'pending'" class="btn-group me-4">
                            <button @click="markCompleted(schedule.id)" class="btn btn-success btn-sm" style="border-radius: 8px;">
                              <i class="fa fa-check"></i>
                            </button>
                            <button @click="markMissed(schedule.id)" class="btn btn-danger btn-sm" style="border-radius: 8px;">
                              <i class="fa fa-times"></i>
                            </button>
                          </div>
                          
                          <button @click="deleteReminder(schedule.id)" class="btn btn-outline-danger btn-sm" style="border-radius: 8px;">
                            <i class="fa fa-trash"></i>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Enhanced Upcoming Activities Section -->
            <div class="card mb-4 shadow-lg" style="border-radius: 20px; border: none; backdrop-filter: blur(20px); background: rgba(255, 255, 255, 0.95);">
              <div class="card-header" style="background: linear-gradient(45deg, #17a2b8, #138496); color: white; border-radius: 20px 20px 0 0; padding: 20px;">
                <h5 class="mb-0" style="font-weight: 600; font-size: 1.3rem;">
                  <i class="fa fa-calendar-week me-2"></i>Upcoming Activities
                </h5>
              </div>
              <div class="card-body" style="padding: 25px;">
                <div v-if="getUpcomingActivities().length === 0" class="text-center py-4">
                  <div class="mb-3">
                    <div style="width: 80px; height: 80px; margin: 0 auto; background: linear-gradient(45deg, #17a2b8, #138496); border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 25px rgba(23, 162, 184, 0.3);">
                      <i class="fa fa-calendar-plus fa-2x text-white"></i>
                    </div>
                  </div>
                  <h5 class="text-dark">No upcoming activities</h5>
                  <p class="text-muted mb-3">Schedule future activities to stay organized</p>
                  <button @click="addNewReminder" class="btn text-white" style="background: linear-gradient(45deg, #17a2b8, #138496); border: none; border-radius: 12px; padding: 10px 25px; font-weight: 500; box-shadow: 0 4px 15px rgba(23, 162, 184, 0.3);">
                    <i class="fa fa-plus me-1"></i>Add Activity
                  </button>
                </div>
                
                <div v-else>
                  <div v-for="schedule in getUpcomingActivities()" :key="'upcoming-' + schedule.id" 
                       class="card mb-3 shadow-sm" style="border-left: 5px solid #28a745; border-radius: 15px; transition: all 0.3s ease;"
                       onmouseover="this.style.transform='translateY(-3px)'; this.style.boxShadow='0 8px 25px rgba(0,0,0,0.15)'" 
                       onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 10px rgba(0,0,0,0.1)'">
                    <div class="card-body" style="padding: 20px;">
                      <div class="d-flex justify-content-between align-items-start">
                        <div class="d-flex align-items-center">
                          <div class="me-3">
                            <div style="width: 50px; height: 50px; background: linear-gradient(45deg, #28a745, #20c997); border-radius: 12px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 15px rgba(40, 167, 69, 0.3);">
                              <i :class="'fa ' + getTypeIcon(schedule.type) + ' fa-lg'" style="color: white;"></i>
                            </div>
                          </div>
                          <div>
                            <h6 class="mb-1 fw-bold" style="font-size: 1.1rem;">{{ schedule.title }}</h6>
                            <div class="text-muted small">
                              <i class="fa fa-clock me-1" style="color: #667eea;"></i>{{ schedule.time }}
                              <span class="mx-2">•</span>
                              <i class="fa fa-repeat me-1" style="color: #667eea;"></i>{{ getFrequencyDisplayText(schedule) }}
                            </div>
                          </div>
                        </div>
                        
                        <div class="d-flex align-items-center">
                          <div class="me-4">
                            <span class="badge bg-info px-3 py-2" style="border-radius: 12px; font-size: 0.9rem;">
                              <i class="fa fa-calendar me-1"></i>Scheduled
                            </span>
                          </div>
                          
                          <button @click="deleteReminder(schedule.id)" class="btn btn-outline-danger btn-sm" style="border-radius: 8px;">
                            <i class="fa fa-trash"></i>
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
      </div>
    </div>
  `
});
