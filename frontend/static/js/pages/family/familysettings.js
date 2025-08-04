Vue.component("family-settings", {
  data() {
    return {
      activeCategory: "Family",
      invitations: [],
      caregivers: [],
      familyMembers: [],
      showInviteModal: false,
      showCaregiverListModal: false,
      availableCaregivers: [],
      selectedCaregiver: null,
      inviteEmail: "",
      inviteType: "caregiver",
      loading: false,
      loadingCaregivers: false,
      message: ""
    };
  },
  mounted() {
    // Set default category to Family to show invitations
    this.setCategory('Family');
  },
  methods: {
    setCategory(category) {
      this.activeCategory = category;
      if (category === 'Family') {
        this.loadInvitations();
        this.loadCaregivers();
      }
    },
    async loadInvitations() {
      try {
        const response = await fetch("/api/v1/relationship/invitations", {
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        if (response.ok) {
          this.invitations = await response.json();
        }
      } catch (error) {
        console.error("Error loading invitations:", error);
      }
    },
    async loadCaregivers() {
      try {
        // Load associated caregivers and family members
        // This would need a separate API endpoint to get current relationships
        console.log("Loading caregivers...");
      } catch (error) {
        console.error("Error loading caregivers:", error);
      }
    },
    showInviteForm(type) {
      this.inviteType = type;
      this.showCaregiverListModal = true;
      this.selectedCaregiver = null;
      this.message = "";
      this.loadAvailableCaregivers();
    },
    async loadAvailableCaregivers() {
      this.loadingCaregivers = true;
      try {
        const response = await fetch("/api/v1/user/search-caregivers", {
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        if (response.ok) {
          this.availableCaregivers = await response.json();
        } else {
          this.message = "Error loading available caregivers";
        }
      } catch (error) {
        console.error("Error loading caregivers:", error);
        this.message = "Error loading available caregivers";
      }
      this.loadingCaregivers = false;
    },
    selectCaregiver(caregiver) {
      this.selectedCaregiver = caregiver;
    },
    async sendInvitationToSelected() {
      if (!this.selectedCaregiver) {
        this.message = "Please select a caregiver";
        return;
      }
      
      this.loading = true;
      try {
        const response = await fetch("/api/v1/relationship/invite", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          },
          body: JSON.stringify({
            to_user_id: this.selectedCaregiver.id,
            relation_type: this.inviteType
          })
        });
        
        if (response.ok) {
          this.message = "Invitation sent successfully!";
          this.showCaregiverListModal = false;
          this.loadInvitations();
        } else {
          const error = await response.json();
          this.message = error.error || "Failed to send invitation";
        }
      } catch (error) {
        this.message = "Error sending invitation";
        console.error("Error:", error);
      }
      this.loading = false;
    },
    async sendInvitation() {
      if (!this.inviteEmail) {
        this.message = "Please enter an email address";
        return;
      }
      
      this.loading = true;
      try {
        // First, find user by email (we'd need an API for this)
        const userResponse = await fetch(`/api/v1/user/by-email/${this.inviteEmail}`, {
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        
        if (!userResponse.ok) {
          this.message = "User not found with this email";
          this.loading = false;
          return;
        }
        
        const user = await userResponse.json();
        
        const response = await fetch("/api/v1/relationship/invite", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          },
          body: JSON.stringify({
            to_user_id: user.id,
            relation_type: this.inviteType
          })
        });
        
        if (response.ok) {
          this.message = "Invitation sent successfully!";
          this.showInviteModal = false;
          this.loadInvitations();
        } else {
          const error = await response.json();
          this.message = error.error || "Failed to send invitation";
        }
      } catch (error) {
        this.message = "Error sending invitation";
        console.error("Error:", error);
      }
      this.loading = false;
    },
    async respondToInvitation(inviteId, action) {
      try {
        const response = await fetch(`/api/v1/relationship/respond/${inviteId}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          },
          body: JSON.stringify({ action })
        });
        
        if (response.ok) {
          this.message = `Invitation ${action}ed successfully!`;
          this.loadInvitations();
          this.loadCaregivers();
        } else {
          const error = await response.json();
          this.message = error.error || `Failed to ${action} invitation`;
        }
      } catch (error) {
        this.message = `Error ${action}ing invitation`;
        console.error("Error:", error);
      }
    }
  },
  template: `
    <div style="min-height: 100vh; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 40px 0;">
      <div class="container">
        <!-- Settings Header -->
        <div class="p-5 shadow-lg text-center"
             style="background: white; border-radius: 20px;">
          <h2 class="fw-bold text-dark mb-3">Settings</h2>
          <p class="text-dark">Adjust your preferences, privacy options, and account settings.</p>
        </div>

        <div class="row mt-4">
          <!-- Sidebar -->
          <div class="col-md-4">
            <ul class="list-group shadow-sm" 
                style="border-radius: 16px; overflow: hidden;">
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'Account' }"
                @click="setCategory('Account')"
                style="cursor: pointer; background: white; backdrop-filter: blur(10px); border: none;"
              >Account</li>
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'Display & Appearance' }"
                @click="setCategory('Display & Appearance')"
                style="cursor: pointer; background: rgba(196, 193, 193, 0.4); backdrop-filter: blur(10px); border: none;"
              >Display & Appearance</li>
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'Notifications' }"
                @click="setCategory('Notifications')"
                style="cursor: pointer; background: white; backdrop-filter: blur(10px); border: none;"
              >Notifications</li>
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'Privacy' }"
                @click="setCategory('Privacy')"
                style="cursor: pointer; background: rgba(196, 193, 193, 0.4); backdrop-filter: blur(10px); border: none;"
              >Privacy</li>
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'Family' }"
                @click="setCategory('Family')"
                style="cursor: pointer; background: white; backdrop-filter: blur(10px); border: none;"
              >Family</li>
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'Caregiver Management' }"
                @click="setCategory('Caregiver Management')"
                style="cursor: pointer; background: rgba(196, 193, 193, 0.4); backdrop-filter: blur(10px); border: none;"
              >Caregiver Management</li>
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'App Tutorial' }"
                @click="setCategory('App Tutorial')"
                style="cursor: pointer; background: rgba(196, 193, 193, 0.4); backdrop-filter: blur(10px); border: none;"
              >App Tutorial</li>
            </ul>
          </div>

          <!-- Main Content -->
          <div class="col-md-8 mt-4 mt-md-0">
            <div class="p-4 shadow-lg"
                 style="background: white; border-radius: 20px;">
              <!-- Display & Appearance -->
              <div v-if="activeCategory === 'Display & Appearance'">
                <div class="row g-3 text-center">
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #6a11cb, #2575fc); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Font Size
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg,rgb(240, 43, 43), #eb5757); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Brightness
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #20c997, #17a085); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Color Scheme
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg,rgb(66, 176, 77),rgb(124, 173, 71)); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Navigation Bar
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #e83e8c, #d21d72); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Theme
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Touch Sensitivity
                    </button>
                  </div>
                </div>
              </div>

              <!-- Account -->
              <div v-if="activeCategory === 'Account'">
                <div class="row g-3 text-center">
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #6f42c1, #563d7c); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      DOB
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Email ID
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #fd7e14, #e8560e); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Contact
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #ffc107, #e0a800); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Linked Accounts
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #e83e8c, #d21d72); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Status
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Language
                    </button>
                  </div>
                </div>
              </div>

              <!-- Family -->
              <div v-if="activeCategory === 'Family'">
                <!-- Success/Error Messages -->
                <div v-if="message" class="alert alert-info alert-dismissible fade show" role="alert">
                  {{ message }}
                  <button type="button" class="btn-close" @click="message = ''" aria-label="Close"></button>
                </div>

                <h4 class="mb-4 text-center fw-bold">
                  <i class="fas fa-heart text-danger me-2"></i>
                  Manage Your Family Circle
                </h4>
                
                <!-- Action Buttons -->
                <div class="row g-3 text-center mb-4">
                  <div class="col-12">
                    <family-invite-management @invitation-sent="loadInvitations" @invitation-updated="loadInvitations"></family-invite-management>
                  </div>
                </div>

                <!-- No invitations message -->
                <div v-if="invitations.length === 0" class="text-center">
                  <div class="alert alert-light" role="alert">
                    <i class="fas fa-heart me-2 text-danger"></i>
                    <strong>Your family circle is waiting to grow!</strong><br>
                    Use the invite buttons above to connect with family members and seniors you care about.
                  </div>
                </div>
              </div>

              <!-- Caregiver Management -->
              <div v-if="activeCategory === 'Caregiver Management'">
                <h4 class="mb-4 text-center fw-bold">
                  <i class="fas fa-user-nurse me-2"></i>
                  Professional Care Network
                </h4>
                
                <div class="row g-3 text-center">
                  <div class="col-12">
                    <div class="alert alert-info" role="alert">
                      <i class="fas fa-info-circle me-2"></i>
                      <strong>Professional Care Management</strong><br>
                      This section manages your professional caregiver network and care coordination.
                    </div>
                  </div>
                </div>
              </div>
              </div>

              <!-- Caregiver Selection Modal -->
              <div v-if="showCaregiverListModal" class="modal d-block" 
                   style="background-color: rgba(0,0,0,0.5);">
                <div class="modal-dialog modal-lg modal-dialog-centered">
                  <div class="modal-content" style="border-radius: 15px;">
                    <!-- Simple Header -->
                    <div class="modal-header bg-primary text-white" style="border-radius: 15px 15px 0 0;">
                      <h5 class="modal-title">
                        <i class="fas fa-users me-2"></i>
                        Select {{ inviteType === 'caregiver' ? 'Caregiver' : 'Family Member' }} to Invite
                      </h5>
                      <button type="button" class="btn-close btn-close-white" @click="showCaregiverListModal = false"></button>
                    </div>
                    
                    <!-- Modal Body -->
                    <div class="modal-body" style="padding: 2rem;">
                      <!-- Loading State -->
                      <div v-if="loadingCaregivers" class="text-center py-4">
                        <div class="spinner-border text-primary mb-3" role="status">
                          <span class="visually-hidden">Loading...</span>
                        </div>
                        <p>Loading available {{ inviteType }}s...</p>
                      </div>
                      
                      <!-- Caregiver List -->
                      <div v-else-if="availableCaregivers.length > 0">
                        <p class="text-muted mb-4">Choose from available {{ inviteType }}s below:</p>
                        
                        <div class="list-group">
                          <div v-for="caregiver in availableCaregivers" :key="caregiver.id" 
                               class="list-group-item list-group-item-action d-flex align-items-center p-3"
                               :class="{ 'active': selectedCaregiver && selectedCaregiver.id === caregiver.id }"
                               style="cursor: pointer; border-radius: 10px; margin-bottom: 10px; border: 2px solid #e9ecef;"
                               @click="selectCaregiver(caregiver)">
                            
                            <!-- Profile Picture -->
                            <img :src="caregiver.profile_pic" 
                                 class="rounded-circle me-3" 
                                 width="60" height="60" alt="Profile"
                                 style="object-fit: cover;">
                            
                            <!-- User Info -->
                            <div class="flex-grow-1">
                              <h6 class="mb-1 fw-bold">{{ caregiver.username }}</h6>
                              <small class="text-muted">{{ caregiver.email }}</small>
                            </div>
                            
                            <!-- Selection Indicator -->
                            <div v-if="selectedCaregiver && selectedCaregiver.id === caregiver.id">
                              <i class="fas fa-check-circle text-white fa-lg"></i>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      <!-- No Caregivers Available -->
                      <div v-else class="text-center py-5">
                        <i class="fas fa-users-slash fa-3x text-muted mb-3"></i>
                        <h5>No Available {{ inviteType === 'caregiver' ? 'Caregivers' : 'Family Members' }}</h5>
                        <p class="text-muted">All {{ inviteType }}s are already connected to your account or none are registered yet.</p>
                      </div>
                    </div>
                    
                    <!-- Simple Footer -->
                    <div class="modal-footer">
                      <button type="button" class="btn btn-secondary" @click="showCaregiverListModal = false">
                        Cancel
                      </button>
                      <button type="button" class="btn btn-primary" @click="sendInvitationToSelected" 
                              :disabled="loading || !selectedCaregiver">
                        <span v-if="loading" class="spinner-border spinner-border-sm me-2"></span>
                        <i v-else class="fas fa-paper-plane me-2"></i>
                        Send Invitation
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
  `
});
