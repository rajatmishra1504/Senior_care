Vue.component("senior-dashboard", {
  data() {
    return {
      user: { username: "", email: "", profile_pic: "" },
      passwordFields: { old_password: "", new_password: "" },
      showEditProfile: false,
      showMedicationsModal: false,
      searchQuery: "",
      voiceChats: [],
      medications: [],
      pendingInvitations: [],
      activities: [],
      messages: [],
      events: [],
      appointments: [],
      reminders: [],
      isRecording: false,
      mediaRecorder: null,
      audioChunks: [],
      selectedLanguage: "en",
      languages: [
        { code: "en", name: "English" },
        { code: "hi", name: "Hindi" },
        { code: "bn", name: "Bengali" },
        { code: "gu", name: "Gujarati" },
        { code: "kn", name: "Kannada" },
        { code: "ml", name: "Malayalam" },
        { code: "mr", name: "Marathi" },
        { code: "pa", name: "Punjabi" },
        { code: "ta", name: "Tamil" },
        { code: "te", name: "Telugu" },
      ],
    };
  },
  mounted() {
    this.fetchUserProfile();
    this.fetchReminders();
    this.fetchMessages();
    this.fetchEventsAndAppointments();
    this.fetchVoiceChats();
    this.checkPendingInvitations();
    this.setupWebSocket();
  },
  methods: {
    fetchUserProfile() {
      fetch("/api/v1/user/me", {
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.username) {
            this.user.username = data.username;
            this.user.email = data.email;
            // Use profile_pic from API response, fallback to placeholder if not set
            this.user.profile_pic = data.profile_pic || "/static/profile-placeholder.png";
          }
        })
        .catch((err) => console.error("Error fetching user profile:", err));
    },
    updateProfile() {
      const updateData = {
        username: this.user.username,
        email: this.user.email,
      };
      if (this.passwordFields.old_password && this.passwordFields.new_password) {
        updateData.old_password = this.passwordFields.old_password;
        updateData.new_password = this.passwordFields.new_password;
      }
      fetch("/api/v1/user/update", {
        // Assuming an endpoint for updating user profile
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
        body: JSON.stringify(updateData),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.message) {
            alert("Profile updated successfully!");
            this.showEditProfile = false;
            this.passwordFields = { old_password: "", new_password: "" };
          } else {
            alert("Error updating profile: " + (data.error || "Unknown error"));
          }
        })
        .catch((err) => {
          console.error("Error updating profile:", err);
          alert("Error updating profile.");
        });
    },
    performSearch() {
      console.log("Searching for:", this.searchQuery);
      // Implement search logic if needed (e.g., filter local data or query backend)
    },
    goToExplore() {
      this.$router.push("/senior/explore");
    },
    goToTutorial() {
      this.$router.push("/senior/tutorial");
    },
    openSettings() {
      this.$router.push("/senior/settings");
    },
    async startVoiceAssist() {
      if (!this.isRecording) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          this.mediaRecorder = new MediaRecorder(stream);
          this.audioChunks = [];
          this.mediaRecorder.ondataavailable = (event) => {
            this.audioChunks.push(event.data);
          };
          this.mediaRecorder.onstop = this.sendAudioToBackend;
          this.mediaRecorder.start();
          this.isRecording = true;
        } catch (err) {
          console.error("Error accessing microphone:", err);
          alert("Unable to access microphone.");
        }
      } else {
        this.mediaRecorder.stop();
        this.isRecording = false;
      }
    },
    sendAudioToBackend() {
      const audioBlob = new Blob(this.audioChunks, { type: "audio/wav" });
      const formData = new FormData();
      formData.append("audio", audioBlob, "recording.wav");
      formData.append("lang", this.selectedLanguage);

      fetch("/api/v1/voice_assistant/", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
        body: formData,
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.transcript) {
            this.voiceChats.push({ id: data.chat_id, transcript: data.transcript, ai_response: null });
            this.pollVoiceResponse(data.chat_id);
          } else {
            alert("Error transcribing audio: " + (data.error || "Unknown error"));
          }
        })
        .catch((err) => {
          console.error("Error sending audio:", err);
          alert("Error processing voice command.");
        });
    },
    pollVoiceResponse(chatId) {
      const interval = setInterval(() => {
        fetch(`/api/v1/voice_assistant/response/${chatId}`, {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        })
          .then((res) => res.json())
          .then((data) => {
            if (data.ai_response) {
              const chat = this.voiceChats.find((c) => c.id === chatId);
              if (chat) {
                chat.ai_response = data.ai_response;
                this.speakResponse(data.ai_response);
              }
              clearInterval(interval);
            } else if (data.status !== "processing") {
              clearInterval(interval);
              alert("Error retrieving AI response.");
            }
          })
          .catch((err) => {
            console.error("Error polling response:", err);
            clearInterval(interval);
          });
      }, 2000);
    },
    speakResponse(text) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = this.selectedLanguage;
      window.speechSynthesis.speak(utterance);
    },
    fetchVoiceChats() {
      fetch("/api/v1/voice_assistant/history", {
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          this.voiceChats = data.map((chat) => ({
            id: chat.id,
            transcript: chat.user_message,
            ai_response: chat.ai_response,
          }));
        })
        .catch((err) =>(console.error("Error fetching voice chat history:", err)));
    },
    async checkPendingInvitations() {
      try {
        const response = await fetch("/api/v1/relationship/invitations", {
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        if (response.ok) {
          const invitations = await response.json();
          this.pendingInvitations = invitations;
        }
      } catch (error) {
        console.error("Error checking invitations:", error);
      }
    },
    // Plain JS modal logic for medications
    fetchMedications() {
      const token = sessionStorage.getItem("token");
      fetch("/api/v1/medicines/", {
        headers: {
          Authorization: "Bearer " + token,
        },
      })
        .then((res) => res.json())
        .then((data) => {
          this.medications = data.medicines || [];
          this.openMedicationsModal();
        })
        .catch((err) => {
          console.error("Error fetching medications:", err);
          this.medications = [];
          this.openMedicationsModal();
        });
    },
    openMedicationsModal() {
      // Populate modal content
      let modal = document.getElementById('medicationsModal');
      if (!modal) return;
      let content = '';
      if (this.medications.length === 0) {
        content = '<p>No medications found.</p>';
      } else {
        content = '<ul style="list-style:none;padding:0;">' +
          this.medications.map((med, idx) =>
            `<li style="margin-bottom:12px;padding:12px;border-radius:10px;background:${this.getMedicationGradient(idx)};color:white;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
              <strong>${med.name}</strong><br>
              <span style="font-size:0.95em;">${med.dosage || ''} ${med.frequency || ''}</span>
            </li>`
          ).join('') + '</ul>';
      }
      document.getElementById('medicationsModalBody').innerHTML = content;
      modal.style.display = 'block';
      setTimeout(() => { modal.classList.add('show'); }, 10);
    },
    closeMedicationsModal() {
      let modal = document.getElementById('medicationsModal');
      if (modal) {
        modal.classList.remove('show');
        setTimeout(() => { modal.style.display = 'none'; }, 200);
      }
    },
    getMedicationGradient(index) {
      const gradients = [
        'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
        'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
        'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
        'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
        'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)'
      ];
      return gradients[index % gradients.length];
    },
    getMedicationColor(index) {
      const colors = ['#667eea', '#f093fb', '#4facfe', '#43e97b', '#fa709a', '#a8edea'];
      return colors[index % colors.length];
    },
    fetchReminders() {
      fetch("/api/v1/reminders/", {
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          this.reminders = data.reminders || [];
        })
        .catch((err) => console.error("Error fetching reminders:", err));
    },
    fetchMessages() {
      fetch("/api/v1/user/messages/system", {
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          this.messages = data.messages || [];
        })
        .catch((err) => console.error("Error fetching messages:", err));
    },
    fetchEventsAndAppointments() {
      fetch("/api/v1/appointments/", {
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          this.appointments = data.appointments || [];
        })
        .catch((err) => console.error("Error fetching appointments:", err));

      // Assuming a similar endpoint for events
      fetch("/api/v1/events/", {
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          this.events = data.events || [];
        })
        .catch((err) => console.error("Error fetching events:", err));
    },
    makeCall() {
      // Assuming a call scheduler component handles detailed call logic
      this.$router.push("/senior/call-scheduler");
    },
    triggerEmergency() {
      fetch("/api/v1/emergency/", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.jitsi_url) {
            window.open(data.jitsi_url, "_blank");
            alert("Emergency call initiated!");
          } else {
            alert("Error initiating emergency call.");
          }
        })
        .catch((err) => {
          console.error("Error triggering emergency:", err);
          alert("Error initiating emergency call.");
        });
    },
    viewMessages() {
      // Navigate to a messages component or display messages
      this.$router.push("/senior/messages");
    },
    viewEvents() {
      // Navigate to an events component or display events
      this.$router.push("/senior/events");
    },
    setupWebSocket() {
      socket.on("reminder_notification", (data) => {
        this.reminders.push(data);
        alert(data.message);
      });
      socket.on("emergency_alert", (data) => {
        const confirmed = confirm(`Emergency from ${data.senior_name}! Join the call?`);
        if (confirmed && data.jitsi_url) {
          window.open(data.jitsi_url, "_blank");
        }
      });
    },
  },
  template: `
    <div>
      <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 40px 0;">
        <div class="container text-center" style="background: rgba(255, 255, 255, 0.2); border-radius: 20px; backdrop-filter: blur(15px); border: 1px solid rgba(255, 255, 255, 0.3); box-shadow: 0 10px 30px rgba(0,0,0,0.15); padding: 30px;">
          <div class="bg-light p-4 rounded shadow-sm border">
            <div class="d-flex">
              <!-- Profile Image on the Left -->
              <div class="me-4">
                <img :src="user.profile_pic || '/static/profile-placeholder.png'" class="rounded-circle border border-3 border-white shadow" width="100" height="100" alt="Profile">
              </div>
              <!-- Welcome Message and Buttons Centered -->
              <div class="flex-grow-1 d-flex flex-column justify-content-center align-items-center text-center">
                <h3 class="font-weight-bold text-dark mb-3">Welcome, {{ user.username }}</h3>
              </div>
            </div>
            <div class="d-flex justify-content-center align-items-center mb-3">
              <button class="btn btn-sm"
                      style="background: linear-gradient(45deg, #6c757d, #495057); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px; transition: all 0.3s ease;"
                      onmouseover="this.style.transform='scale(1.1)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.3)'"
                      onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.2)'"
                      @click="showEditProfile = true">
                <i class="fa fa-edit me-1"></i> Edit Profile
              </button>
              <div style="width: 20px; height: 40px; background-color: white; border-radius: 4px; border: 0px;"></div>
              <button class="btn btn-sm"
                      style="background: linear-gradient(45deg, #17a2b8, #138496); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px; transition: all 0.3s ease;"
                      onmouseover="this.style.transform='scale(1.1)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.3)'"
                      onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.2)'"
                      @click="openSettings">
                <i class="fa fa-cog me-1"></i> Settings
                <span v-if="pendingInvitations.length > 0" class="badge bg-danger ms-1">{{ pendingInvitations.length }}</span>
              </button>
            </div>
            <div class="mt-3 d-flex justify-content-center align-items-center">
              <input type="text" class="form-control w-25 me-2" placeholder="Search..." v-model="searchQuery">
              <button class="btn rounded-pill"
                      style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; padding: 10px 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                      @click="performSearch">
                <i class="fa fa-search me-1"></i> Search
              </button>
            </div>
          </div>

          <!-- First Row of Buttons -->
          <div class="row mt-4 gx-3 gy-3 justify-content-center mb-4">
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4"
                      style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                      onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                      onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                      @click="goToTutorial">
                <i class="fa fa-graduation-cap d-block mb-2" style="font-size: 1.5em;"></i>
                App Tutorial
              </button>
            </div>
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4"
                      style="background: linear-gradient(45deg, #6f42c1, #563d7c); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                      onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                      onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                      @click="startVoiceAssist">
                <i class="fa fa-microphone d-block mb-2" style="font-size: 1.5em;"></i>
                {{ isRecording ? 'Stop Voice Assist' : 'Voice Assist' }}
              </button>
            </div>
          <div class="col-6 col-md-3">
            <button class="btn w-100 py-4"
                    style="background: linear-gradient(45deg, #fd7e14, #e8560e); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                    onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                    @click="fetchMedications">
              <i class="fa fa-pills d-block mb-2" style="font-size: 1.5em;"></i>
              Medications
            </button>
          </div>
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4"
                      style="background: linear-gradient(45deg, #20c997, #17a085); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                      onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                      onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                      @click="fetchReminders">
                <i class="fa fa-running d-block mb-2" style="font-size: 1.5em;"></i>
                Daily Activities
              </button>
            </div>
          </div>

          <!-- Second Row of Buttons -->
          <div class="row gx-3 gy-3 justify-content-center">
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4"
                      style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                      onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                      onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                      @click="makeCall">
                <i class="fa fa-phone d-block mb-2" style="font-size: 1.5em;"></i>
                Call
              </button>
            </div>
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4"
                      style="background: linear-gradient(45deg, #ffc107, #e0a800); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                      onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                      onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                      @click="viewMessages">
                <i class="fa fa-envelope d-block mb-2" style="font-size: 1.5em;"></i>
                Messages
              </button>
            </div>
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4"
                      style="background: linear-gradient(45deg, #e83e8c, #d21d72); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                      onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                      onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                      @click="viewEvents">
                <i class="fa fa-calendar d-block mb-2" style="font-size: 1.5em;"></i>
                Events
              </button>
            </div>
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4"
                      style="background: linear-gradient(45deg, #6610f2, #520dc2); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                      onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                      onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                      @click="goToExplore">
                <i class="fa fa-compass d-block mb-2" style="font-size: 1.5em;"></i>
                Explore
              </button>
            </div>
          </div>

          <!-- Emergency Button -->
          <div class="mt-4">
            <button class="btn btn-lg rounded-pill px-5 py-3"
                    style="background: linear-gradient(45deg, #dc3545, #c82333); color: white; border: none; box-shadow: 0 4px 8px rgba(0,0,0,0.3); font-weight: bold; transition: all 0.3s ease; animation: pulse 2s infinite;"
                    @click="triggerEmergency">
              <i class="fa fa-exclamation-triangle me-2" style="font-size: 1.2em;"></i>
              Emergency Button
            </button>
          </div>

          <!-- Edit Profile Modal -->
          <div v-if="showEditProfile" class="modal fade show d-block" tabindex="-1" style="background: rgba(248, 248, 248, 1); backdrop-filter: blur(6px);">
            <div class="modal-dialog modal-dialog-centered">
              <div class="modal-content" style="background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); border-radius: 16px; border: none; box-shadow: 0 10px 30px rgba(0,0,0,0.2);">
                <div class="modal-header border-0">
                  <h5 class="modal-title text-dark fw-bold">Edit Profile</h5>
                </div>
                <div class="modal-body">
                  <form @submit.prevent="updateProfile">
                    <div class="mb-3">
                      <label for="edit-username" class="form-label fw-semibold text-dark">Username</label>
                      <input id="edit-username" name="username" type="text" v-model="user.username" class="form-control" required>
                    </div>
                    <div class="mb-3">
                      <label for="edit-email" class="form-label fw-semibold text-dark">Email</label>
                      <input id="edit-email" name="email" type="email" v-model="user.email" class="form-control" required>
                    </div>
                    <h6 class="mt-4 fw-semibold text-dark">Change Password (Optional)</h6>
                    <div class="mb-3">
                      <label for="edit-old-password" class="form-label fw-semibold text-dark">Old Password</label>
                      <input id="edit-old-password" name="old_password" type="password" v-model="passwordFields.old_password" class="form-control">
                    </div>
                    <div class="mb-3">
                      <label for="edit-new-password" class="form-label fw-semibold text-dark">New Password</label>
                      <input id="edit-new-password" name="new_password" type="password" v-model="passwordFields.new_password" class="form-control">
                    </div>
                    <div class="d-flex justify-content-end">
                      <button type="submit" class="btn me-2"
                              style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; border-radius: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                              onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                              onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 6px rgba(0,0,0,0.2)'">
                        <i class="fa fa-save me-1"></i> Save
                      </button>
                      <button type="button" class="btn"
                              style="background: linear-gradient(45deg, #6c757d, #5a6268); color: white; border: none; border-radius: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                              onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                              onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 6px rgba(0,0,0,0.2)'"
                              @click="showEditProfile = false">
                        <i class="fa fa-times me-1"></i> Cancel
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>

          <!-- Voice Assist Modal -->
          <div v-if="isRecording || voiceChats.length" class="modal fade show d-block" tabindex="-1" style="background: rgba(248, 248, 248, 1); backdrop-filter: blur(6px);">
            <div class="modal-dialog modal-dialog-centered">
              <div class="modal-content" style="background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); border-radius: 16px; border: none; box-shadow: 0 10px 30px rgba(0,0,0,0.2);">
                <div class="modal-header border-0">
                  <h5 class="modal-title text-dark fw-bold">Voice Assistant</h5>
                </div>
                <div class="modal-body">
                  <div class="mb-3">
                    <label class="form-label fw-semibold text-dark">Select Language</label>
                    <select v-model="selectedLanguage" class="form-control">
                      <option v-for="lang in languages" :value="lang.code" :key="lang.code">{{ lang.name }}</option>
                    </select>
                  </div>
                  <div v-if="isRecording" class="text-center">
                    <p class="text-dark">Recording...</p>
                  </div>
                  <div v-else class="mb-3">
                    <p class="text-dark">Last Interaction:</p>
                    <div v-for="chat in voiceChats.slice().reverse()" :key="chat.id" class="mb-2">
                      <p><strong>You:</strong> {{ chat.transcript }}</p>
                      <p v-if="chat.ai_response"><strong>AI:</strong> {{ chat.ai_response }}</p>
                      <p v-else><strong>AI:</strong> Processing...</p>
                    </div>
                  </div>
                  <div class="d-flex justify-content-end">
                    <button class="btn me-2"
                            style="background: linear-gradient(45deg, #6f42c1, #563d7c); color: white; border: none; border-radius: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                            onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                            onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 6px rgba(0,0,0,0.2)'"
                            @click="startVoiceAssist">
                      <i class="fa fa-microphone mr-1"></i> {{ isRecording ? 'Stop Recording' : 'Start Recording' }}
                    </button>
                    <button class="btn"
                            style="background: linear-gradient(45deg, #6c757d, #5a6268); color: white; border: none; border-radius: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                            onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                            onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 6px rgba(0,0,0,0.2)'"
                            @click="isRecording = false; voiceChats = []">
                      <i class="fa fa-times mr-1"></i> Close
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
  `,
});