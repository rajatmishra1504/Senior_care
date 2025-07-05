
Vue.component('call-scheduler', {
  props: ['seniorId'],
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
    <div class="container-fluid mt-4">
      <div class="row justify-content-center">
        <div class="col-lg-10">
          <div class="card shadow-lg border-0">
            <!-- Header -->
            <div class="card-header text-white text-center py-4" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
              <h2 class="mb-0">
                <i class="fas fa-calendar-plus me-2"></i>
                Schedule a Call
              </h2>
              <p class="mb-0 mt-2 opacity-75">Connect with seniors and families seamlessly</p>
            </div>
            
            <!-- Complete Call Scheduler -->
            <div class="card-body p-5">
            
              <!-- Senior Information Header -->
              <div v-if="senior" class="row mb-5">
                <div class="col-12">
                  <div class="card border-0 bg-light shadow-sm">
                    <div class="card-body py-4">
                      <div class="d-flex align-items-center">
                        <img :src="senior.profile_pic || '/static/profile-placeholder.png'" 
                             width="80" height="80" 
                             class="rounded-circle me-4 border border-3 border-primary shadow-sm" />
                        <div>
                          <h4 class="mb-2 text-dark">
                            <i class=" ms-2 text-primary"></i>
                               Scheduling call with {{ senior.name }}
                          </h4>
                          <p class="mb-0 text-muted fs-6">Configure your call preferences and select date & time</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Main Form Grid -->
              <div class="row g-4">
                
                <!-- Left Column - Basic Configuration -->
                <div class="col-lg-6">
                  
                  <!-- Schedule Type Card -->
                  <div class="card border-0 shadow-sm mb-4">
                    <div class="card-header bg-primary text-white py-3">
                      <h5 class="mb-0">
                        <i class="fas fa-clock me-2"></i>
                        Schedule Type
                      </h5>
                    </div>
                    <div class="card-body p-4">
                      <select v-model="scheduleType" 
                              class="form-select form-select-lg border-2 shadow-sm"
                              style="font-size: 1rem; padding: 12px 16px; transition: all 0.3s ease;">
                        <option value="" disabled>When do you want to schedule this call?</option>
                        <option value="one-time">📅 One-time Call - Specific date</option>
                        <option value="daily">🔄 Daily - Repeat every day</option>
                        <option value="weekly">📊 Weekly - Repeat every week</option>
                        <option value="monthly">📆 Monthly - Repeat every month</option>
                        <option value="custom">⚙️ Custom - Custom pattern</option>
                      </select>
                      
                      <!-- Schedule Feedback -->
                      <div v-if="scheduleType" class="mt-3">
                        <div class="alert alert-success border-0 py-2 shadow-sm">
                          <small class="text-success">
                            <i class="fas fa-check-circle me-1"></i>
                            <strong>{{ getScheduleTypeText(scheduleType) }}</strong>
                          </small>
                          <p class="mb-0 mt-1 small text-muted">{{ getScheduleDescription(scheduleType) }}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Call Type Card (Compact) -->
                  <div class="card border-0 shadow-sm mb-4">
                    <div class="card-header bg-warning text-dark py-2">
                      <h6 class="mb-0">
                        <i class="fas fa-video me-2"></i>
                        Call Type
                      </h6>
                    </div>
                    <div class="card-body p-3">
                      <select v-model="callType" 
                              class="form-select border-2"
                              style="font-size: 0.9rem; padding: 8px 12px;">
                        <option value="" disabled>How would you like to connect?</option>
                        <option value="gmeet">🎥 Google Meet</option>
                        <option value="videocall">📹 Video Call</option>
                        <option value="normalcall">📞 Normal Call</option>
                      </select>
                      
                      <!-- Call Type Feedback (Compact) -->
                      <div v-if="callType" class="mt-2">
                        <div class="alert alert-warning border-0 py-1">
                          <small class="text-warning">
                            <i class="fas fa-check me-1"></i>
                            <strong>{{ getMoodText(callType) }}</strong>
                          </small>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Date Picker -->
                  <div class="card border-0 shadow-sm mb-4">
                    <div class="card-header bg-primary text-white py-3">
                      <h5 class="mb-0">
                        <i class="fas fa-calendar me-2"></i>
                        Select Date
                      </h5>
                    </div>
                    <div class="card-body p-4">
                      <!-- Built-in Date Picker -->
                      <div class="mb-3">
                        <label class="form-label fw-bold text-muted">Choose Date</label>
                        <input 
                          type="date" 
                          v-model="selectedDate"
                          :min="getTodayDate()"
                          class="form-control form-control-lg border-2"
                          style="font-size: 1.1rem; padding: 12px 16px;">
                      </div>
                      
                      <!-- Selected Date Display -->
                      <div v-if="selectedDate" class="mt-3">
                        <div class="alert alert-success border-0 py-2">
                          <small class="text-success">
                            <i class="fas fa-check-circle me-1"></i>
                            <strong>Selected Date: {{ new Date(selectedDate).toLocaleDateString() }}</strong>
                          </small>
                        </div>
                      </div>
                      
                      <!-- Date Selection Info -->
                      <div class="mt-2">
                        <div class="alert alert-info border-0 py-2">
                          <small class="text-info">
                            <i class="fas fa-info-circle me-1"></i>
                            <strong>Note:</strong> Past dates are automatically disabled
                          </small>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                </div>

                <!-- Right Column - Time, Purpose & Summary -->
                <div class="col-lg-6">
                  
                  <!-- Fancy Time Selection -->
                  <div class="card border-0 shadow-sm mb-4">
                    <div class="card-header bg-warning text-dark py-3">
                      <h5 class="mb-0">
                        <i class="fas fa-clock me-2"></i>
                        Select Time
                      </h5>
                    </div>
                    <div class="card-body p-4">
                      
                      <!-- Digital Time Display -->
                      <div class="time-display" v-if="selectedHour && selectedMinute && selectedPeriod">
                        {{ getFormattedTime() }}
                      </div>
                      
                      <!-- Time Picker Container -->
                      <div class="time-picker-container">
                        
                        <!-- Hour and Minute Selectors -->
                        <div class="row g-3 mb-4">
                          <div class="col-6">
                            <label class="form-label fw-bold text-muted">Hour</label>
                            <div class="time-scroll-container" style="height: 120px; overflow-y: auto; border: 2px solid #ffc107; border-radius: 8px; background: #fff9e6;">
                              <div v-for="hour in hours" :key="hour" 
                                   @click="selectHour(hour)"
                                   class="time-option d-flex align-items-center justify-content-center py-2 border-bottom"
                                   :class="{ 'bg-warning text-dark fw-bold': selectedHour === hour }"
                                   style="cursor: pointer;">
                                {{ hour }}
                              </div>
                            </div>
                          </div>
                          <div class="col-6">
                            <label class="form-label fw-bold text-muted">Minute</label>
                            <div class="time-scroll-container" style="height: 120px; overflow-y: auto; border: 2px solid #ffc107; border-radius: 8px; background: #fff9e6;">
                              <div v-for="minute in minutes" :key="minute" 
                                   @click="selectMinute(minute)"
                                   class="time-option d-flex align-items-center justify-content-center py-2 border-bottom"
                                   :class="{ 'bg-warning text-dark fw-bold': selectedMinute === minute }"
                                   style="cursor: pointer;">
                                {{ minute }}
                              </div>
                            </div>
                          </div>
                        </div>

                        <!-- AM/PM Toggle -->
                        <div class="text-center mb-3">
                          <div class="btn-group shadow-sm" role="group">
                            <button @click="selectPeriod('AM')" 
                                    type="button" 
                                    class="btn"
                                    :class="{ 'btn-warning': selectedPeriod === 'AM', 'btn-outline-warning': selectedPeriod !== 'AM' }">
                              <i class="fas fa-sun me-1"></i>
                              AM
                            </button>
                            <button @click="selectPeriod('PM')" 
                                    type="button" 
                                    class="btn"
                                    :class="{ 'btn-warning': selectedPeriod === 'PM', 'btn-outline-warning': selectedPeriod !== 'PM' }">
                              <i class="fas fa-moon me-1"></i>
                              PM
                            </button>
                          </div>
                        </div>
                      </div>
                      
                      <!-- Selected Time Confirmation -->
                      <div v-if="selectedHour && selectedMinute && selectedPeriod" class="mt-4">
                        <div class="alert alert-warning border-0 py-2 shadow-sm">
                          <div class="d-flex align-items-center">
                            <i class="fas fa-check-circle me-2"></i>
                            <div>
                              <strong>Selected Time: {{ getFormattedTime() }}</strong>
                              <small class="d-block text-muted">{{ getTimeDescription() }}</small>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Meeting Purpose Card -->
                  <div class="card border-0 shadow-sm mb-4">
                    <div class="card-header bg-info text-white py-3">
                      <h5 class="mb-0">
                        <i class="fas fa-comment-dots me-2"></i>
                        Meeting Purpose
                      </h5>
                    </div>
                    <div class="card-body p-4">
                      <textarea v-model="meetingPurpose" 
                                class="form-control border-2"
                                rows="4"
                                placeholder="💭 Describe the purpose of this call...&#10;&#10;Examples:&#10;• Health check-up and wellness review&#10;• Medication review and reminders&#10;• Family catch-up and social conversation"
                                style="font-size: 0.95rem; resize: vertical;"></textarea>
                      
                    </div>
                  </div>
                  
                </div>
                
              </div>

              <!-- Bottom Row - Family & Summary -->
              <div class="row g-4 mt-2">
                
                <!-- Family Members -->
                <div class="col-lg-6">
                  <div class="card border-0 shadow-sm">
                    <div class="card-header bg-info text-white py-3 d-flex justify-content-between align-items-center">
                      <h5 class="mb-0">
                        <i class="fas fa-users me-2"></i>
                        Add Family Members
                      </h5>
                      <div class="form-check form-switch">
                        <input v-model="includeFamilyMembers" class="form-check-input" type="checkbox" id="includeFamilyToggle">
                        <label class="form-check-label text-white" for="includeFamilyToggle">
                          {{ includeFamilyMembers ? 'Yes' : 'No' }}
                        </label>
                      </div>
                    </div>
                    <div v-if="includeFamilyMembers" class="card-body p-4">
                      <div v-for="member in familyMembers" :key="member.id" class="mb-3">
                        <div class="card border-2 p-3"
                             :class="{ 'selected': isFamilyMemberSelected(member) }"
                             @click="toggleFamilyMember(member)">
                          <div class="form-check">
                            <input :checked="isFamilyMemberSelected(member)"
                                   class="form-check-input" 
                                   type="checkbox" 
                                   :id="'family-' + member.id">
                            <label class="form-check-label w-100" :for="'family-' + member.id">
                              <div class="d-flex align-items-center">
                                <div class="me-3">
                                  <div class="bg-primary rounded-circle d-flex align-items-center justify-content-center text-white"
                                       style="width: 40px; height: 40px; font-weight: bold;">
                                    {{ member.name.charAt(0).toUpperCase() }}
                                  </div>
                                </div>
                                <div>
                                  <strong class="d-block">{{ member.name }}</strong>
                                  <small class="text-muted">{{ member.relation }} • {{ member.email }}</small>
                                </div>
                              </div>
                            </label>
                          </div>
                        </div>
                      </div>
                      
                      <div v-if="selectedFamilyMembers.length > 0" class="mt-3">
                        <div class="alert alert-info border-0 py-2 shadow-sm">
                          <small class="text-info">
                            <i class="fas fa-users me-1"></i>
                            <strong>{{ selectedFamilyMembers.length }} family member(s) selected</strong>
                          </small>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Overall Call Summary -->
                <div class="col-lg-6">
                  <div v-if="scheduleType || callType || meetingPurpose.trim() || selectedDate || selectedTime || selectedFamilyMembers.length > 0" 
                       class="card border-0 shadow-sm">
                    <div class="card-header bg-success text-white py-3">
                      <h5 class="mb-0">
                        <i class="fas fa-clipboard-check me-2"></i>
                        Call Summary
                      </h5>
                    </div>
                    <div class="card-body p-4">
                      <!-- Schedule Information -->
                      <div v-if="scheduleType" class="mb-3">
                        <div class="d-flex align-items-center">
                          <i class="fas fa-clock text-primary me-3"></i>
                          <div>
                            <strong class="text-dark">Schedule:</strong>
                            <span class="text-muted ms-2">{{ getScheduleTypeText(scheduleType).split(' - ')[0] }}</span>
                          </div>
                        </div>
                      </div>
                      
                      <!-- Call Type Information -->
                      <div v-if="callType" class="mb-3">
                        <div class="d-flex align-items-center">
                          <i class="fas fa-video text-warning me-3"></i>
                          <div>
                            <strong class="text-dark">Method:</strong>
                            <span class="text-muted ms-2">{{ getMoodText(callType) }}</span>
                          </div>
                        </div>
                      </div>
                      
                      <!-- Date & Time Information -->
                      <div v-if="selectedDate || getFormattedTime() !== '--:-- --'" class="mb-3">
                        <div class="d-flex align-items-center">
                          <i class="fas fa-calendar-day text-primary me-3"></i>
                          <div>
                            <strong class="text-dark">Date & Time:</strong>
                            <span class="text-muted ms-2">
                              {{ selectedDate ? new Date(selectedDate).toLocaleDateString() : 'Not selected' }}
                              {{ getFormattedTime() !== '--:-- --' ? ' at ' + getFormattedTime() : '' }}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <!-- Family Members Information -->
                      <div v-if="includeFamilyMembers && selectedFamilyMembers.length > 0" class="mb-3">
                        <div class="d-flex align-items-start">
                          <i class="fas fa-users text-info me-3 mt-1"></i>
                          <div>
                            <strong class="text-dark">Family Members:</strong>
                            <div class="text-muted ms-2">
                              <span v-for="(member, index) in selectedFamilyMembers" :key="member.id">
                                {{ member.name }}{{ index < selectedFamilyMembers.length - 1 ? ', ' : '' }}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      <!-- Purpose Information -->
                      <div v-if="meetingPurpose.trim()" class="mb-3">
                        <div class="d-flex align-items-start">
                          <i class="fas fa-comment-dots text-info me-3 mt-1"></i>
                          <div>
                            <strong class="text-dark">Purpose:</strong>
                            <p class="text-muted mb-0 ms-2 small">{{ meetingPurpose.substring(0, 150) }}{{ meetingPurpose.length > 150 ? '...' : '' }}</p>
                          </div>
                        </div>
                      </div>
                      
                      <!-- Ready Status -->
                      <div class="mt-4 pt-3 border-top">
                        <div v-if="selectedDate && getFormattedTime() !== '--:-- --' && scheduleType && callType" 
                             class="d-flex align-items-center">
                          <i class="fas fa-check-circle text-success me-2"></i>
                          <span class="text-success font-weight-bold">Ready to schedule!</span>
                        </div>
                        <div v-else class="d-flex align-items-center">
                          <i class="fas fa-info-circle text-warning me-2"></i>
                          <span class="text-warning">Please complete all required fields</span>
                        </div>
                      </div>

                      <!-- Action Buttons -->
                      <div class="mt-4">
                        <div class="row g-3">
                          <div class="col-6">
                            <button @click="goBack" class="btn btn-secondary w-100">
                              <i class="fas fa-arrow-left me-2"></i>
                              Back
                            </button>
                          </div>
                          <div class="col-6">
                            <button @click="scheduleCall" 
                                    :disabled="!isReadyToSchedule || loading" 
                                    class="btn w-100"
                                    :class="{ 'btn-success': isReadyToSchedule && !loading, 'btn-secondary': !isReadyToSchedule || loading }">
                              <span v-if="loading" class="spinner-border spinner-border-sm me-2" role="status"></span>
                              <i v-else class="fas fa-check me-2"></i>
                              {{ loading ? 'Scheduling...' : (isReadyToSchedule ? 'Schedule Call' : 'Complete Form') }}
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
  </div>
  `,
  data() {
    return {
      currentStep: 1, // Step 1: Configuration, Step 2: Date/Time/Family
      scheduleType: '',
      meetingPurpose: '',
      callType: '',
      // Date and Time data
      selectedDate: '',
      selectedTime: '',
      // Fancy Time Picker data
      selectedHour: '',
      selectedMinute: '',
      selectedPeriod: '',
      hours: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'],
      minutes: ['00', '15', '30', '45'],
      // Family data
      includeFamilyMembers: false,
      selectedFamilyMembers: [],
      // Dummy data for visualization
      senior: null,
      loading: false,
      // Legacy time data (kept for compatibility)
      availableTimes: [
        '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
        '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
        '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
        '17:00', '17:30', '18:00', '18:30', '19:00', '19:30'
      ],
      familyMembers: [
        { id: 1, name: 'Sarah Johnson', relation: 'Daughter', email: 'sarah@email.com' },
        { id: 2, name: 'David Johnson', relation: 'Son', email: 'david@email.com' },
        { id: 3, name: 'Mary Johnson', relation: 'Spouse', email: 'mary@email.com' }
      ]
    };
  },
  computed: {
    isReadyToSchedule() {
      return this.selectedDate && this.getFormattedTime() && this.scheduleType && this.callType;
    }
  },
  created() {
    // Add dummy senior data for visualization
    const seniorId = this.seniorId || this.$route.params.id;
    this.senior = {
      id: seniorId,
      name: seniorId == "1" ? "Michael Johnson" : seniorId == "2" ? "Sarah Williams" : "John Davis",
      profile_pic: seniorId == "1" ? "/static/senior1.jpeg" : seniorId == "2" ? "/static/senior2.jpeg" : "/static/profile-placeholder.png"
    };
  },
  methods: {
    getScheduleTypeText(type) {
      const types = {
        'one-time': 'One-time Call - Schedule for a specific date and time',
        'daily': 'Daily - Repeat every day at the same time',
        'weekly': 'Weekly - Repeat every week on the same day',
        'monthly': 'Monthly - Repeat every month on the same date',
        'custom': 'Custom - Set up a custom recurring pattern'
      };
      return types[type] || type;
    },
    
    getScheduleDescription(type) {
      const descriptions = {
        'one-time': 'Perfect for appointments, check-ins, or one-off conversations.',
        'daily': 'Great for daily wellness checks or medication reminders.',
        'weekly': 'Ideal for regular catch-ups and progress reviews.',
        'monthly': 'Suitable for monthly health assessments or family meetings.',
        'custom': 'Set your own pattern - every few days, specific weekdays, etc.'
      };
      return descriptions[type] || '';
    },
    
    getMoodText(mood) {
      const moods = {
        'gmeet': 'Google Meet',
        'videocall': 'Video Call',
        'normalcall': 'Normal Call'
      };
      return moods[mood] || mood;
    },
    
    getMoodDescription(mood) {
      const descriptions = {
        'gmeet': 'Professional video conference with screen sharing, recording, and advanced features.',
        'videocall': 'Face-to-face video conversation for more personal connection.',
        'normalcall': 'Traditional voice call - simple and accessible for all seniors.'
      };
      return descriptions[mood] || '';
    },
    
    goBack() {
      if (this.currentStep === 2) {
        this.currentStep = 1;
      } else if (this.senior && this.senior.id) {
        this.$router.push(`/senior/${this.senior.id}`);
      } else {
        this.$router.push('/caregiver/dashboard');
      }
    },
    
    goToNextStep() {
      if (this.scheduleType && this.callType) {
        this.currentStep = 2;
      }
    },
    
    // Fancy Time Picker Methods
    selectHour(hour) {
      this.selectedHour = hour;
      this.updateSelectedTime();
    },
    
    selectMinute(minute) {
      this.selectedMinute = minute;
      this.updateSelectedTime();
    },
    
    selectPeriod(period) {
      this.selectedPeriod = period;
      this.updateSelectedTime();
    },
    
    getFormattedTime() {
      if (!this.selectedHour || !this.selectedMinute || !this.selectedPeriod) {
        return '--:-- --';
      }
      return `${this.selectedHour}:${this.selectedMinute} ${this.selectedPeriod}`;
    },
    
    getTimeDescription() {
      const time = this.getFormattedTime();
      if (time === '--:-- --') return '';
      
      const hour = parseInt(this.selectedHour);
      const period = this.selectedPeriod;
      
      if (period === 'AM') {
        if (hour >= 6 && hour <= 11) return 'Good morning time';
        if (hour === 12 || hour <= 5) return 'Early morning';
      } else {
        if (hour === 12 || hour <= 5) return 'Good afternoon time';
        if (hour >= 6 && hour <= 11) return 'Evening time';
      }
      return 'Perfect for a call';
    },
    
    updateSelectedTime() {
      this.selectedTime = this.getFormattedTime();
    },
    
    // Date Picker Methods
    getTodayDate() {
      const today = new Date();
      return today.toISOString().split('T')[0];
    },
    
    toggleFamilyMember(member) {
      const index = this.selectedFamilyMembers.findIndex(m => m.id === member.id);
      if (index > -1) {
        this.selectedFamilyMembers.splice(index, 1);
      } else {
        this.selectedFamilyMembers.push(member);
      }
    },
    
    scheduleCall() {
      if (!this.isReadyToSchedule) {
        this.showNotification('Please complete all required fields before scheduling.', 'warning');
        return;
      }
      
      this.loading = true;
      
      // Collect all call data
      const callData = {
        id: Date.now().toString(), // Generate unique ID
        seniorId: this.senior.id,
        seniorName: this.senior.name,
        scheduleType: this.scheduleType,
        callType: this.callType,
        purpose: this.meetingPurpose,
        date: this.selectedDate,
        time: this.selectedTime,
        includeFamilyMembers: this.includeFamilyMembers,
        selectedFamilyMembers: this.selectedFamilyMembers,
        createdAt: new Date().toISOString()
      };
      
      console.log('Scheduling call with data:', callData);
      
      // Save to localStorage
      this.saveScheduledCall(callData);
      
      // Simulate API call delay
      setTimeout(() => {
        this.loading = false;
        this.showSuccessNotification();
        
        // Navigate back to senior profile after success
        setTimeout(() => {
          this.$router.push(`/senior/${this.senior.id}`);
        }, 2000);
      }, 1500);
    },
    
    saveScheduledCall(callData) {
      // Get existing scheduled calls from localStorage
      const existingCalls = JSON.parse(localStorage.getItem('scheduledCalls') || '[]');
      
      // Add the new call
      existingCalls.push(callData);
      
      // Save back to localStorage
      localStorage.setItem('scheduledCalls', JSON.stringify(existingCalls));
      
      console.log('Saved scheduled call to localStorage:', callData);
    },
    
    showSuccessNotification() {
      // Create success notification
      const notification = document.createElement('div');
      notification.className = 'alert alert-success border-0 shadow-lg position-fixed';
      notification.style.cssText = `
        top: 20px;
        right: 20px;
        z-index: 9999;
        max-width: 400px;
      `;
      notification.innerHTML = `
        <div class="d-flex align-items-center">
          <i class="fas fa-check-circle text-success me-3" style="font-size: 1.5rem;"></i>
          <div>
            <h6 class="mb-1 text-success">Call Scheduled Successfully! 🎉</h6>
            <small class="text-muted">
              <strong>${this.senior.name}</strong> on ${new Date(this.selectedDate).toLocaleDateString()} at ${this.getFormattedTime()}
            </small>
          </div>
        </div>
      `;
      
      document.body.appendChild(notification);
      
      // Remove notification after 3 seconds
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 3000);
    },
    
    showNotification(message, type = 'info') {
      const notification = document.createElement('div');
      notification.className = `alert alert-${type} border-0 shadow-lg position-fixed`;
      notification.style.cssText = `
        top: 20px;
        right: 20px;
        z-index: 9999;
        max-width: 400px;
      `;
      notification.innerHTML = `
        <div class="d-flex align-items-center">
          <i class="fas fa-info-circle text-${type} me-3"></i>
          <span>${message}</span>
        </div>
      `;
      
      document.body.appendChild(notification);
      
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 2000);
    },
    
    isFamilyMemberSelected(member) {
      return this.selectedFamilyMembers.some(m => m.id === member.id);
    },
    

  },
  mounted() {
    console.log('Call Scheduler component mounted for senior:', this.seniorId);
  }
});
