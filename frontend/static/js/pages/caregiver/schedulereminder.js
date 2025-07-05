Vue.component("schedule-reminder", {
  props: ["seniorId"],
  data() {
    return {
      loading: true,
      schedules: [],
      showAddForm: false,
      currentSenior: null,
      seniors: ['Pradhan Ji', 'Sharma Uncle', 'Banrakash', 'Gupta Uncle'],
      newReminder: {
        seniorName: '',
        type: 'medicine',
        title: '',
        time: '09:00',
        frequency: 'daily',
        weeklyStartDate: '',
        startDate: '',
        fromDate: '',
        toDate: ''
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
    this.loadSchedules();
  },
  
  methods: {
    getCurrentSenior() {
      // Map senior ID to name (this could be enhanced with real data)
      const seniorMap = {
        '1': 'Pradhan Ji',
        '2': 'Sharma Uncle', 
        '3': 'Banrakash',
        '4': 'Gupta Uncle'
      };
      
      this.currentSenior = seniorMap[this.seniorId] || 'Pradhan Ji';
      this.newReminder.seniorName = this.currentSenior;
    },
    
    loadSchedules() {
      // Demo schedule data - different for each senior
      const allSchedules = [
        // Pradhan Ji's schedules
        {
          id: 1,
          seniorName: 'Pradhan Ji',
          type: 'exercise',
          title: 'Morning Yoga & Breathing',
          time: '06:00 AM',
          frequency: 'daily',
          startDate: '2025-07-01',
          status: 'completed',
          date: '2025-01-03'
        },
        {
          id: 2,
          seniorName: 'Pradhan Ji',
          type: 'medicine',
          title: 'Blood Pressure Medication',
          time: '09:00 AM',
          frequency: 'daily',
          startDate: '2025-06-15',
          status: 'completed',
          date: '2025-01-03'
        },
        {
          id: 3,
          seniorName: 'Pradhan Ji',
          type: 'bath',
          title: 'Morning Shower',
          time: '12:00 PM',
          frequency: 'daily',
          startDate: '2025-06-20',
          status: 'missed',
          date: '2025-01-03'
        },
        {
          id: 4,
          seniorName: 'Pradhan Ji',
          type: 'meal',
          title: 'Healthy Lunch',
          time: '02:00 PM',
          frequency: 'daily',
          startDate: '2025-07-01',
          status: 'pending',
          date: '2025-01-03'
        },
        // Sharma Uncle's schedules
        {
          id: 5,
          seniorName: 'Sharma Uncle',
          type: 'medicine',
          title: 'Diabetes Medicine',
          time: '08:00 AM',
          frequency: 'daily',
          startDate: '2025-06-10',
          status: 'completed',
          date: '2025-01-03'
        },
        {
          id: 6,
          seniorName: 'Sharma Uncle',
          type: 'exercise',
          title: 'Evening Walk',
          time: '06:00 PM',
          frequency: 'weekly',
          weeklyDay: 'sunday',
          weeklyStartDate: '2025-07-06',
          status: 'pending',
          date: '2025-01-03'
        },
        // Banrakash's schedules
        {
          id: 7,
          seniorName: 'Banrakash',
          type: 'medicine',
          title: 'Heart Medication',
          time: '07:00 AM',
          frequency: 'daily',
          startDate: '2025-05-15',
          status: 'missed',
          date: '2025-01-03'
        },
        {
          id: 8,
          seniorName: 'Banrakash',
          type: 'water',
          title: 'Drink Water',
          time: '09:00 AM',
          frequency: 'daily',
          startDate: '2025-07-01',
          status: 'pending',
          date: '2025-01-03'
        },
        {
          id: 10,
          seniorName: 'Banrakash',
          type: 'appointment',
          title: 'Cardiology Checkup',
          time: '02:00 PM',
          frequency: 'weekly',
          weeklyDay: 'friday',
          weeklyStartDate: '2025-07-11',
          status: 'pending',
          date: '2025-01-03'
        },
        // Gupta Uncle's schedules
        {
          id: 9,
          seniorName: 'Gupta Uncle',
          type: 'exercise',
          title: 'Physical Therapy',
          time: '10:00 AM',
          frequency: 'weekly',
          weeklyDay: 'wednesday',
          weeklyStartDate: '2025-07-09',
          status: 'pending',
          date: '2025-01-03'
        },
        {
          id: 11,
          seniorName: 'Gupta Uncle',
          type: 'reading',
          title: 'Read Newspaper',
          time: '08:00 AM',
          frequency: 'daily',
          startDate: '2025-06-01',
          status: 'completed',
          date: '2025-01-03'
        },
        {
          id: 12,
          seniorName: 'Sharma Uncle',
          type: 'music',
          title: 'Listen to Classical Music',
          time: '07:00 PM',
          frequency: 'daily',
          startDate: '2025-06-20',
          status: 'pending',
          date: '2025-01-03'
        },
        {
          id: 13,
          seniorName: 'Pradhan Ji',
          type: 'vitamins',
          title: 'Take Vitamin D',
          time: '08:00 AM',
          frequency: 'daily',
          startDate: '2025-06-01',
          status: 'completed',
          date: '2025-01-03'
        }
      ];
      
      this.schedules = allSchedules;
      this.loading = false;
    },
    
    addNewReminder() {
      this.showAddForm = true;
    },
    
    saveReminder() {
      if (!this.newReminder.title.trim()) {
        alert('Please enter a reminder title');
        return;
      }
      
      // Validate date range for custom frequency
      if (this.newReminder.frequency === 'custom') {
        if (!this.newReminder.fromDate || !this.newReminder.toDate) {
          alert('Please select both from and to dates for custom frequency');
          return;
        }
        if (new Date(this.newReminder.fromDate) > new Date(this.newReminder.toDate)) {
          alert('From date must be before or equal to to date');
          return;
        }
      }
      
      // Validate start date for daily frequency
      if (this.newReminder.frequency === 'daily') {
        if (!this.newReminder.startDate) {
          alert('Please select a start date for daily reminder');
          return;
        }
      }

      // Validate start date for weekly frequency
      if (this.newReminder.frequency === 'weekly') {
        if (!this.newReminder.weeklyStartDate) {
          alert('Please select a start date for weekly reminder');
          return;
        }
      }
      
      const newSchedule = {
        id: Date.now(),
        seniorName: this.newReminder.seniorName,
        type: this.newReminder.type,
        title: this.newReminder.title,
        time: this.newReminder.time,
        frequency: this.newReminder.frequency,
        status: 'pending',
        date: new Date().toISOString().split('T')[0]
      };
      
      // Add date range for custom frequency
      if (this.newReminder.frequency === 'custom') {
        newSchedule.fromDate = this.newReminder.fromDate;
        newSchedule.toDate = this.newReminder.toDate;
      }
      
      // Add weekly day for weekly frequency
      if (this.newReminder.frequency === 'weekly') {
        newSchedule.weeklyStartDate = this.newReminder.weeklyStartDate;
        newSchedule.weeklyDay = this.getDayFromDate(this.newReminder.weeklyStartDate).toLowerCase();
      }
      
      // Add start date for daily frequency
      if (this.newReminder.frequency === 'daily') {
        newSchedule.startDate = this.newReminder.startDate;
      }
      
      this.schedules.push(newSchedule);
      this.resetForm();
      alert('Reminder added successfully!');
    },
    
    cancelAdd() {
      this.resetForm();
    },
    
    resetForm() {
      this.showAddForm = false;
      this.newReminder = {
        seniorName: this.currentSenior,
        type: 'medicine',
        title: '',
        time: '09:00',
        frequency: 'daily',
        weeklyStartDate: '',
        startDate: '',
        fromDate: '',
        toDate: ''
      };
    },
    
    markCompleted(scheduleId) {
      const schedule = this.schedules.find(s => s.id === scheduleId);
      if (schedule) {
        schedule.status = 'completed';
        alert(`${schedule.title} marked as completed!`);
      }
    },
    
    markMissed(scheduleId) {
      const schedule = this.schedules.find(s => s.id === scheduleId);
      if (schedule) {
        schedule.status = 'missed';
        alert(`${schedule.title} marked as missed!`);
      }
    },
    
    deleteReminder(scheduleId) {
      if (confirm('Delete this reminder?')) {
        this.schedules = this.schedules.filter(s => s.id !== scheduleId);
        alert('Reminder deleted!');
      }
    },
    
    getFilteredSchedules() {
      return this.schedules.filter(s => s.seniorName === this.currentSenior);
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
      this.$router.push(`/senior/${this.seniorId}`);
    }
  },
  
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
    <div class="container mt-4">
      <!-- Header -->
      <div style="background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%); padding: 20px; border-radius: 10px; margin-bottom: 20px;">
        <div class="d-flex justify-content-between align-items-center">
          <button @click="goBack" class="btn btn-secondary">
            <i class="fa fa-arrow-left me-2"></i>Back
          </button>
          <div class="text-center">
            <h3 class="mb-1"><i class="fa fa-calendar me-2"></i>Reminders for {{ currentSenior }}</h3>
          </div>
          <button @click="addNewReminder" class="btn btn-primary">
            <i class="fa fa-plus me-2"></i>Add New
          </button>
        </div>
      </div>
      
      <!-- Add New Reminder Form -->
      <div v-if="showAddForm" class="card mb-4" style="background: linear-gradient(135deg, #f3e5f5 0%, #e1bee7 100%); border: none;">
        <div class="card-body">
          <h5 class="mb-3"><i class="fa fa-plus-circle me-2"></i>Add New Reminder</h5>
          
          <div class="mb-3">
            <label class="form-label">Type:</label>
            <select v-model="newReminder.type" class="form-select">
              <option v-for="type in reminderTypes" :key="type.value" :value="type.value">
                {{ type.label }}
              </option>
            </select>
          </div>
          
          <div class="mb-3">
            <label class="form-label">What to do:</label>
            <input v-model="newReminder.title" type="text" class="form-control" 
                   placeholder="e.g., Take medicine">
          </div>
          
          <div class="mb-3">
            <label class="form-label">How often:</label>
            <select v-model="newReminder.frequency" class="form-select">
              <option v-for="freq in frequencyOptions" :key="freq.value" :value="freq.value">
                {{ freq.label }}
              </option>
            </select>
          </div>
          
          <!-- Daily Start Date -->
          <div v-if="newReminder.frequency === 'daily'" class="mb-3">
            <label class="form-label">Start Date:</label>
            <input v-model="newReminder.startDate" type="date" class="form-control">
          </div>
          
          <!-- Weekly Day -->
          <div v-if="newReminder.frequency === 'weekly'">
            <div class="mb-3">
              <label class="form-label">Start Date:</label>
              <input v-model="newReminder.weeklyStartDate" type="date" class="form-control">
            </div>
            <div v-if="newReminder.weeklyStartDate" class="mb-3">
              <div class="alert alert-info">
                <i class="fa fa-calendar me-1"></i>
                This will repeat every <strong>{{ getDayFromDate(newReminder.weeklyStartDate) }}</strong>
              </div>
            </div>
          </div>
          
          <!-- Custom Date Range -->
          <div v-if="newReminder.frequency === 'custom'">
            <div class="mb-3">
              <label class="form-label">From Date:</label>
              <input v-model="newReminder.fromDate" type="date" class="form-control">
            </div>
            <div class="mb-3">
              <label class="form-label">To Date:</label>
              <input v-model="newReminder.toDate" type="date" class="form-control">
            </div>
          </div>
          
          <div class="mb-3">
            <label class="form-label">Time:</label>
            <input v-model="newReminder.time" type="time" class="form-control">
          </div>
          
          <div class="text-end">
            <button @click="cancelAdd" class="btn btn-secondary me-2">
              Cancel
            </button>
            <button @click="saveReminder" class="btn btn-primary">
              Save
            </button>
          </div>
        </div>
      </div>
      
      <!-- Loading -->
      <div v-if="loading" class="text-center py-5">
        <p>Loading schedules...</p>
      </div>
      
      <!-- Schedule List -->
      <div v-else>
        <div v-if="getFilteredSchedules().length === 0" class="text-center py-5">
          <div class="card" style="background: linear-gradient(135deg, #e8f5e8 0%, #c8e6c9 100%); border: none;">
            <div class="card-body">
              <i class="fa fa-calendar-plus fa-3x text-muted mb-3"></i>
              <h4 class="text-muted">No reminders yet</h4>
              <p class="text-muted">Add your first reminder for {{ currentSenior }}</p>
              <button @click="addNewReminder" class="btn btn-primary">
                <i class="fa fa-plus me-2"></i>Add Reminder
              </button>
            </div>
          </div>
        </div>
        
        <div v-else>
          <div v-for="schedule in getFilteredSchedules()" :key="schedule.id" 
               class="card mb-3" style="background: linear-gradient(135deg, #fff3e0 0%, #ffe0b2 100%); border: none;">
            <div class="card-body">
              <div class="d-flex align-items-center mb-2">
                <i :class="'fa ' + getTypeIcon(schedule.type) + ' fa-2x text-primary me-3'"></i>
                <h5 class="mb-0">{{ schedule.title }}</h5>
              </div>
              <p class="mb-1"><strong>Type:</strong> {{ schedule.type }}</p>
              <p class="mb-1"><strong><i class="fa fa-clock me-1"></i>Time:</strong> {{ schedule.time }}</p>
              <p class="mb-1"><strong><i class="fa fa-repeat me-1"></i>Frequency:</strong> {{ getFrequencyDisplayText(schedule) }}</p>
              
              <div class="d-flex justify-content-between align-items-center mt-3">
                <span class="badge bg-success" v-if="schedule.status === 'completed'">
                  <i class="fa fa-check me-1"></i>Done
                </span>
                <span class="badge bg-warning" v-if="schedule.status === 'pending'">
                  <i class="fa fa-clock me-1"></i>Pending
                </span>
                <span class="badge bg-danger" v-if="schedule.status === 'missed'">
                  <i class="fa fa-times me-1"></i>Missed
                </span>
                
                <div v-if="schedule.status === 'pending'">
                  <button @click="markCompleted(schedule.id)" class="btn btn-success btn-sm me-1">
                    <i class="fa fa-check me-1"></i>Done
                  </button>
                  <button @click="markMissed(schedule.id)" class="btn btn-danger btn-sm">
                    <i class="fa fa-times me-1"></i>Miss
                  </button>
                </div>
                <div v-else>
                  <button @click="deleteReminder(schedule.id)" class="btn btn-outline-danger btn-sm">
                    <i class="fa fa-trash me-1"></i>Delete
                  </button>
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
