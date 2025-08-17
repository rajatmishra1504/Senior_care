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
                
                <!-- Demo Link -->
                <div class="mt-3">
                  <a href="/calling-demo" target="_blank" class="btn btn-light btn-sm">
                    <i class="fas fa-play me-1"></i>
                    Try Video Call Demo
                  </a>
                </div>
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

                    <!-- Call Type Card -->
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
                        <label class="form-label fw-bold text-muted">Choose Date</label>
                        <input type="date" 
                               v-model="selectedDate"
                               :min="getTodayDate()"
                               class="form-control form-control-lg border-2"
                               style="font-size: 1.1rem; padding: 12px 16px;">
                        <div v-if="selectedDate" class="mt-3">
                          <div class="alert alert-success border-0 py-2">
                            <small class="text-success">
                              <i class="fas fa-check-circle me-1"></i>
                              <strong>Selected Date: {{ new Date(selectedDate).toLocaleDateString() }}</strong>
                            </small>
                          </div>
                        </div>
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
                        <div class="row g-3 mb-4">
                          <div class="col-6">
                            <label class="form-label fw-bold text-muted">Hour</label>
                            <div style="height: 120px; overflow-y: auto; border: 2px solid #ffc107; border-radius: 8px; background: #fff9e6;">
                              <div v-for="hour in hours" :key="hour" 
                                   @click="selectHour(hour)"
                                   :class="['py-2 text-center', { 'bg-warning text-dark fw-bold': selectedHour === hour }]"
                                   style="cursor: pointer;">
                                {{ hour }}
                              </div>
                            </div>
                          </div>
                          <div class="col-6">
                            <label class="form-label fw-bold text-muted">Minute</label>
                            <div style="height: 120px; overflow-y: auto; border: 2px solid #ffc107; border-radius: 8px; background: #fff9e6;">
                              <div v-for="minute in minutes" :key="minute"
                                   @click="selectMinute(minute)"
                                   :class="['py-2 text-center', { 'bg-warning text-dark fw-bold': selectedMinute === minute }]"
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
                                    :class="['btn', selectedPeriod === 'AM' ? 'btn-warning' : 'btn-outline-warning']">
                              <i class="fas fa-sun me-1"></i> AM
                            </button>
                            <button @click="selectPeriod('PM')" 
                                    :class="['btn', selectedPeriod === 'PM' ? 'btn-warning' : 'btn-outline-warning']">
                              <i class="fas fa-moon me-1"></i> PM
                            </button>
                          </div>
                        </div>

                        <div v-if="selectedHour && selectedMinute && selectedPeriod" class="alert alert-warning border-0 mt-3">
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
                                  placeholder="💭 Describe the purpose of this call...
Examples:
• Health check-up and wellness review
• Medication review and reminders
• Family catch-up and social conversation"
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
                    <div v-if="scheduleType || callType || meetingPurpose.trim() || selectedDate || getFormattedTime() !== '--:-- --' || selectedFamilyMembers.length > 0" 
                         class="card border-0 shadow-sm">
                      <div class="card-header bg-success text-white py-3">
                        <h5 class="mb-0">
                          <i class="fas fa-clipboard-check me-2"></i>
                          Call Summary
                        </h5>
                      </div>
                      <div class="card-body p-4">
                        <div v-if="scheduleType" class="mb-3">
                          <div class="d-flex align-items-center">
                            <i class="fas fa-clock text-primary me-3"></i>
                            <div>
                              <strong class="text-dark">Schedule:</strong>
                              <span class="text-muted ms-2">{{ getScheduleTypeText(scheduleType).split(' - ')[0] }}</span>
                            </div>
                          </div>
                        </div>
                        <div v-if="callType" class="mb-3">
                          <div class="d-flex align-items-center">
                            <i class="fas fa-video text-warning me-3"></i>
                            <div>
                              <strong class="text-dark">Method:</strong>
                              <span class="text-muted ms-2">{{ getMoodText(callType) }}</span>
                            </div>
                          </div>
                        </div>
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
                        <div v-if="meetingPurpose.trim()" class="mb-3">
                          <div class="d-flex align-items-start">
                            <i class="fas fa-comment-dots text-info me-3 mt-1"></i>
                            <div>
                              <strong class="text-dark">Purpose:</strong>
                              <p class="text-muted mb-0 ms-2 small">{{ meetingPurpose.substring(0, 150) }}{{ meetingPurpose.length > 150 ? '...' : '' }}</p>
                            </div>
                          </div>
                        </div>
                        <div class="mt-4 pt-3 border-top">
                          <div v-if="isReadyToSchedule && !loading" class="d-flex align-items-center">
                            <i class="fas fa-check-circle text-success me-2"></i>
                            <span class="text-success font-weight-bold">Ready to schedule!</span>
                          </div>
                          <div v-else class="d-flex align-items-center">
                            <i class="fas fa-info-circle text-warning me-2"></i>
                            <span class="text-warning">Please complete all required fields</span>
                          </div>
                        </div>
                        <div class="mt-4">
                          <div class="row g-3">
                            <div class="col-6">
                              <button @click="goBack" class="btn btn-secondary w-100">
                                <i class="fas fa-arrow-left me-2"></i>Back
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
    </div>
  `,
  data() {
    return {
      currentStep: 1,
      scheduleType: '',
      meetingPurpose: '',
      callType: '',
      selectedDate: '',
      selectedHour: '',
      selectedMinute: '',
      selectedPeriod: '',
      hours: ['01','02','03','04','05','06','07','08','09','10','11','12'],
      minutes: ['00','15','30','45'],
      includeFamilyMembers: false,
      selectedFamilyMembers: [],
      senior: null,
      loading: false
    };
  },
  computed: {
    isReadyToSchedule() {
      return this.selectedDate && this.selectedHour && this.selectedMinute && this.selectedPeriod && this.scheduleType && this.callType;
    }
  },
  created() {
    // Fetch senior info from backend or use passed prop
    this.senior = { id: this.seniorId, name: 'Senior Name', profile_pic: '/static/profile-placeholder.png' };
    // Fetch family members from backend here and populate familyMembers array
  },
  methods: {
    getScheduleTypeText(type) { /* ... as defined ... */ },
    getScheduleDescription(type) { /* ... as defined ... */ },
    getMoodText(mood) { /* ... as defined ... */ },
    getMoodDescription(mood) { /* ... as defined ... */ },
    goBack() { /* ... as defined ... */ },
    selectHour(hour) { this.selectedHour = hour; },
    selectMinute(minute) { this.selectedMinute = minute; },
    selectPeriod(period) { this.selectedPeriod = period; },
    getFormattedTime() {
      if (!this.selectedHour || !this.selectedMinute || !this.selectedPeriod) return '--:-- --';
      return `${this.selectedHour}:${this.selectedMinute} ${this.selectedPeriod}`;
    },
    getTimeDescription() { /* ... as defined ... */ },
    getTodayDate() { return new Date().toISOString().split('T')[0]; },
    toggleFamilyMember(member) {
      const idx = this.selectedFamilyMembers.findIndex(m => m.id === member.id);
      if (idx > -1) this.selectedFamilyMembers.splice(idx, 1);
      else this.selectedFamilyMembers.push(member);
    },
    isFamilyMemberSelected(member) {
      return this.selectedFamilyMembers.some(m => m.id === member.id);
    },
    async scheduleCall() {
      if (!this.isReadyToSchedule) {
        this.showNotification('Please complete all required fields before scheduling.', 'warning');
        return;
      }
      this.loading = true;

      // Compose datetime string
      let hour = parseInt(this.selectedHour, 10);
      if (this.selectedPeriod === "PM" && hour !== 12) hour += 12;
      if (this.selectedPeriod === "AM" && hour === 12) hour = 0;
      const timeStr = hour.toString().padStart(2, "0") + ":" + this.selectedMinute + ":00";
      const datetimeStr = `${this.selectedDate}T${timeStr}`;

      const participantIds = [this.senior.id];
      if (this.includeFamilyMembers) {
        participantIds.push(...this.selectedFamilyMembers.map(m => m.id));
      }

      const location = (this.callType === 'gmeet' || this.callType === 'videocall') ? 'virtual' : 'physical';

      const payload = {
        title: this.meetingPurpose || `Call with ${this.senior.name}`,
        description: this.meetingPurpose || '',
        timestamp: datetimeStr,
        location,
        participants: participantIds
      }

      try {
        const res = await fetch('/api/v1/appointments/add', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sessionStorage.getItem('token') },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok) {
          this.showSuccessNotification();
          this.resetForm();
          setTimeout(() => { this.$router.push(`/senior/${this.senior.id}`); }, 2000);
        } else {
          this.showNotification(data.error || 'Failed to schedule call.', 'danger');
        }
      } catch (error) {
        this.showNotification('Error scheduling call: ' + error.message, 'danger');
      } finally {
        this.loading = false;
      }
    },
    resetForm() {
      this.scheduleType = '';
      this.meetingPurpose = '';
      this.callType = '';
      this.selectedDate = '';
      this.selectedHour = '';
      this.selectedMinute = '';
      this.selectedPeriod = '';
      this.includeFamilyMembers = false;
      this.selectedFamilyMembers = [];
    },
    showSuccessNotification() {
      // Implementation to show success toast or alert
      alert('Call scheduled successfully!');
    },
    showNotification(message, type='info') {
      // Implementation to show toast or alert with message and bootstrap type
      alert(message);
    }
  }
});
