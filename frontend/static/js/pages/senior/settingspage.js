Vue.component("settings-page", {
  data() {
    return {
      activeCategory: "Family",
      invitations: [],
      caregivers: [],
      familyMembers: [],
      showInviteModal: false,
      showCaregiverListModal: false,
      showFamilyListModal: false,
      availableCaregivers: [],
      selectedCaregiver: null,
      inviteEmail: "",
      inviteType: "caregiver",
      loading: false,
      loadingCaregivers: false,
      loadingFamily: false,
      message: "",
      // User profile data
      userProfile: {
        id: null,
        username: "",
        email: "",
        phone: "",
        profile_pic: "",
        date_of_birth: ""
      },
      connectedCaregivers: [],
      connectedFamily: [],
      loadingProfile: false
    };
  },
  mounted() {
    // Set default category to Family to show invitations
    this.setCategory('Family');
    // Load user profile data
    this.loadUserProfile();
  },
  methods: {
    setCategory(category) {
      this.activeCategory = category;
      if (category === 'Family') {
        this.loadInvitations();
        this.loadCaregivers();
      } else if (category === 'Account') {
        this.loadUserProfile();
        this.loadConnections();
      }
    },
    async loadUserProfile() {
      this.loadingProfile = true;
      try {
        const response = await fetch("/api/v1/user/me", {
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        if (response.ok) {
          this.userProfile = await response.json();
          console.log("User profile loaded:", this.userProfile);
        }
      } catch (error) {
        console.error("Error loading user profile:", error);
      } finally {
        this.loadingProfile = false;
      }
    },
    async loadConnections() {
      try {
        // Load connected caregivers and family members
        const response = await fetch("/api/v1/user/relationships", {
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        if (response.ok) {
          const data = await response.json();
          this.connectedCaregivers = data.caregivers || [];
          this.connectedFamily = data.family || [];
          console.log("Connections loaded:", data);
        }
      } catch (error) {
        console.error("Error loading connections:", error);
        // Fallback: try to get caregivers and family from existing data
        this.connectedCaregivers = this.caregivers || [];
        this.connectedFamily = this.familyMembers || [];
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
        console.log("Loading connected members...");
        const response = await fetch("/api/v1/relationship/connected", {
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        
        console.log("Response status:", response.status);
        
        if (response.ok) {
          const relationships = await response.json();
          console.log("Received relationships:", relationships);
          this.familyMembers = relationships.filter(rel => rel.relation_type === 'family');
          this.caregivers = relationships.filter(rel => rel.relation_type === 'caregiver');
          console.log("Family members:", this.familyMembers);
          console.log("Caregivers:", this.caregivers);
        } else {
          console.error("Failed to load relationships:", response.status, await response.text());
        }
      } catch (error) {
        console.error("Error loading relationships:", error);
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
    },
    
    showFamilyList() {
      this.showFamilyListModal = true;
      this.loadingFamily = true;
      this.loadCaregivers().then(() => {
        this.loadingFamily = false;
      });
    },

    // Method to get the inverse relationship from the current user's perspective
    getInverseRelationship(originalRelation, isFromUser) {
      // If the relationship was created by the current user, show the original relation
      if (isFromUser) {
        return originalRelation;
      }
      
      // If the relationship was created by the other user, show the inverse
      const relationshipMap = {
        'father': 'child',
        'mother': 'child',
        'son': 'father',
        'daughter': 'mother',
        'grandfather': 'grandchild',
        'grandmother': 'grandchild',
        'grandson': 'grandparent',
        'granddaughter': 'grandparent',
        'brother': 'sibling',
        'sister': 'sibling',
        'uncle': 'nephew/niece',
        'aunt': 'nephew/niece', 
        'nephew': 'uncle/aunt',
        'niece': 'uncle/aunt',
        'cousin': 'cousin',
        'husband': 'wife',
        'wife': 'husband',
        'parent': 'child',
        'child': 'parent',
        'grandparent': 'grandchild',
        'grandchild': 'grandparent',
        'sibling': 'sibling',
        'other': 'family member'
      };
      
      return relationshipMap[originalRelation] || 'family member';
    },

    // Method to get the display relationship for a family member
    getDisplayRelationship(member) {
      // Use the is_from_current_user flag from the backend
      const isFromCurrentUser = member.is_from_current_user;
      
      return this.getInverseRelationship(member.specific_relation || 'family member', isFromCurrentUser);
    },

    // Helper method to get current user ID (you may need to adapt this based on your auth system)
    getCurrentUserId() {
      try {
        const token = sessionStorage.getItem("token");
        if (token) {
          // Decode JWT token to get user ID (basic implementation)
          const payload = JSON.parse(atob(token.split('.')[1]));
          return payload.user_id || payload.sub || payload.id;
        }
      } catch (error) {
        console.error("Error getting current user ID:", error);
      }
      return null;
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
                <div v-if="loadingProfile" class="text-center py-5">
                  <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                  </div>
                  <p class="mt-2 text-muted">Loading profile information...</p>
                </div>
                
                <div v-else class="row g-4">
                  <!-- Profile Header Card -->
                  <div class="col-12">
                    <div class="card border-0 shadow-lg" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 20px;">
                      <div class="card-body p-4 text-white text-center">
                        <div class="row align-items-center">
                          <div class="col-md-4">
                            <div class="profile-img-container position-relative mb-3 mb-md-0">
                              <img :src="userProfile.profile_pic || '/static/default-avatar.png'" 
                                   alt="Profile Picture" 
                                   class="rounded-circle border border-3 border-white shadow"
                                   style="width: 120px; height: 120px; object-fit: cover;">
                              <div class="position-absolute bottom-0 end-0 bg-success rounded-circle border border-2 border-white"
                                   style="width: 24px; height: 24px;"></div>
                            </div>
                          </div>
                          <div class="col-md-8 text-md-start">
                            <h2 class="fw-bold mb-2">{{ userProfile.username || 'Senior User' }}</h2>
                            <p class="mb-2 opacity-75">
                              <i class="fas fa-envelope me-2"></i>
                              {{ userProfile.email || 'No email provided' }}
                            </p>
                            <p class="mb-0 opacity-75" v-if="userProfile.phone">
                              <i class="fas fa-phone me-2"></i>
                              {{ userProfile.phone }}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Personal Information Cards -->
                  <div class="col-md-6">
                    <div class="card h-100 border-0 shadow-sm" style="border-radius: 15px;">
                      <div class="card-body p-4">
                        <div class="d-flex align-items-center mb-3">
                          <div class="rounded-circle d-flex align-items-center justify-content-center me-3"
                               style="width: 50px; height: 50px; background: linear-gradient(45deg, #6f42c1, #563d7c);">
                            <i class="fas fa-birthday-cake text-white"></i>
                          </div>
                          <div>
                            <h6 class="mb-0 text-muted">Date of Birth</h6>
                            <h5 class="mb-0 fw-bold">{{ userProfile.date_of_birth || 'Not provided' }}</h5>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="col-md-6">
                    <div class="card h-100 border-0 shadow-sm" style="border-radius: 15px;">
                      <div class="card-body p-4">
                        <div class="d-flex align-items-center mb-3">
                          <div class="rounded-circle d-flex align-items-center justify-content-center me-3"
                               style="width: 50px; height: 50px; background: linear-gradient(45deg, #28a745, #20c997);">
                            <i class="fas fa-id-card text-white"></i>
                          </div>
                          <div>
                            <h6 class="mb-0 text-muted">User ID</h6>
                            <h5 class="mb-0 fw-bold">#{{ userProfile.id || 'N/A' }}</h5>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Connected Caregivers Section -->
                  <div class="col-12">
                    <div class="card border-0 shadow-sm" style="border-radius: 15px;">
                      <div class="card-header bg-transparent border-0 py-3">
                        <div class="d-flex align-items-center">
                          <div class="rounded-circle d-flex align-items-center justify-content-center me-3"
                               style="width: 40px; height: 40px; background: linear-gradient(45deg, #fd7e14, #e8560e);">
                            <i class="fas fa-user-nurse text-white"></i>
                          </div>
                          <h5 class="mb-0 fw-bold">Connected Caregivers</h5>
                          <span class="badge bg-primary rounded-pill ms-auto">{{ connectedCaregivers.length }}</span>
                        </div>
                      </div>
                      <div class="card-body pt-0">
                        <div v-if="connectedCaregivers.length === 0" class="text-center py-3">
                          <i class="fas fa-user-plus text-muted mb-2" style="font-size: 2rem;"></i>
                          <p class="text-muted mb-0">No caregivers connected yet</p>
                        </div>
                        <div v-else class="row g-3">
                          <div v-for="caregiver in connectedCaregivers" :key="caregiver.id" class="col-md-6">
                            <div class="d-flex align-items-center p-3 bg-light rounded-3">
                              <img :src="caregiver.profile_pic || '/static/default-avatar.png'" 
                                   alt="Caregiver"
                                   class="rounded-circle me-3"
                                   style="width: 45px; height: 45px; object-fit: cover;">
                              <div class="flex-grow-1">
                                <h6 class="mb-0 fw-semibold">{{ caregiver.username || caregiver.name }}</h6>
                                <small class="text-muted">{{ caregiver.email }}</small>
                              </div>
                              <div class="text-success">
                                <i class="fas fa-check-circle"></i>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Connected Family Members Section -->
                  <div class="col-12">
                    <div class="card border-0 shadow-sm" style="border-radius: 15px;">
                      <div class="card-header bg-transparent border-0 py-3">
                        <div class="d-flex align-items-center">
                          <div class="rounded-circle d-flex align-items-center justify-content-center me-3"
                               style="width: 40px; height: 40px; background: linear-gradient(45deg, #e83e8c, #d21d72);">
                            <i class="fas fa-users text-white"></i>
                          </div>
                          <h5 class="mb-0 fw-bold">Connected Family Members</h5>
                          <span class="badge bg-primary rounded-pill ms-auto">{{ connectedFamily.length }}</span>
                        </div>
                      </div>
                      <div class="card-body pt-0">
                        <div v-if="connectedFamily.length === 0" class="text-center py-3">
                          <i class="fas fa-user-friends text-muted mb-2" style="font-size: 2rem;"></i>
                          <p class="text-muted mb-0">No family members connected yet</p>
                        </div>
                        <div v-else class="row g-3">
                          <div v-for="family in connectedFamily" :key="family.id" class="col-md-6">
                            <div class="d-flex align-items-center p-3 bg-light rounded-3">
                              <img :src="family.profile_pic || '/static/default-avatar.png'" 
                                   alt="Family Member"
                                   class="rounded-circle me-3"
                                   style="width: 45px; height: 45px; object-fit: cover;">
                              <div class="flex-grow-1">
                                <h6 class="mb-0 fw-semibold">{{ family.username || family.name }}</h6>
                                <small class="text-muted">{{ family.email }}</small>
                              </div>
                              <div class="text-success">
                                <i class="fas fa-heart"></i>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Quick Actions -->
                  <div class="col-12">
                    <div class="card border-0 shadow-sm" style="border-radius: 15px;">
                      <div class="card-header bg-transparent border-0 py-3">
                        <h5 class="mb-0 fw-bold">
                          <i class="fas fa-cog me-2"></i>
                          Quick Actions
                        </h5>
                      </div>
                      <div class="card-body pt-0">
                        <div class="row g-3">
                          <div class="col-md-3 col-6">
                            <button class="btn btn-outline-primary w-100 py-3" style="border-radius: 12px;">
                              <i class="fas fa-edit d-block mb-2"></i>
                              <small>Edit Profile</small>
                            </button>
                          </div>
                          <div class="col-md-3 col-6">
                            <button class="btn btn-outline-success w-100 py-3" style="border-radius: 12px;">
                              <i class="fas fa-user-plus d-block mb-2"></i>
                              <small>Add Contact</small>
                            </button>
                          </div>
                          <div class="col-md-3 col-6">
                            <button class="btn btn-outline-warning w-100 py-3" style="border-radius: 12px;">
                              <i class="fas fa-key d-block mb-2"></i>
                              <small>Change Password</small>
                            </button>
                          </div>
                          <div class="col-md-3 col-6">
                            <button class="btn btn-outline-danger w-100 py-3" style="border-radius: 12px;">
                              <i class="fas fa-sign-out-alt d-block mb-2"></i>
                              <small>Sign Out</small>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Notifications -->
              <div v-if="activeCategory === 'Notifications'">
                <h4 class="mb-4 text-center fw-bold">
                  <i class="fas fa-bell me-2"></i>
                  Notification Settings
                </h4>
                <div class="text-center">
                  <div class="alert alert-info" role="alert">
                    <i class="fas fa-info-circle me-2"></i>
                    <strong>Notification Preferences</strong><br>
                    Manage your notification preferences and alert settings here.
                  </div>
                </div>
              </div>

              <!-- Privacy -->
              <div v-if="activeCategory === 'Privacy'">
                <h4 class="mb-4 text-center fw-bold">
                  <i class="fas fa-shield-alt me-2"></i>
                  Privacy & Security
                </h4>
                <div class="text-center">
                  <div class="alert alert-info" role="alert">
                    <i class="fas fa-info-circle me-2"></i>
                    <strong>Privacy Settings</strong><br>
                    Manage your privacy preferences and security settings here.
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
                
                <!-- Family Management Buttons -->
                <div class="d-flex flex-column gap-5 mb-4">
                  <div class="d-flex justify-content-center">
                    <family-invite-management @invitation-sent="loadInvitations" @invitation-updated="loadInvitations"></family-invite-management>
                  </div>
                  <div class="d-flex justify-content-center" style="margin-top: 5px;">
                    <button class="btn btn-lg fw-semibold" 
                            style="background: linear-gradient(45deg, #3498db, #2980b9); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2); padding: 15px 20px; min-height: 60px; display: flex; align-items: center; justify-content: flex-start; min-width: 200px;"
                            @click="showFamilyList()">
                      <i class="fas fa-users "></i>
                      Connected Members
                    </button>
                  </div>
                </div>

                <!-- No invitations message -->
                <div v-if="invitations.length === 0" class="text-center">
                  <div class="alert alert-light" role="alert">
                    <i class="fas fa-heart me-2 text-danger"></i>
                    <strong>Your family circle is waiting to grow!</strong><br>
                    Use the family invite button above to connect with family members and seniors you care about.
                  </div>
                </div>
              </div>

              <!-- Caregiver Management -->
              <div v-if="activeCategory === 'Caregiver Management'">
                <!-- Success/Error Messages -->
                <div v-if="message" class="alert alert-info alert-dismissible fade show" role="alert">
                  {{ message }}
                  <button type="button" class="btn-close" @click="message = ''" aria-label="Close"></button>
                </div>

                <h4 class="mb-4 text-center fw-bold">
                  <i class="fas fa-user-nurse me-2"></i>
                  Professional Care Network
                </h4>
                
                <!-- Caregiver Invite Button -->
                <div class="row g-3 text-center mb-4">
                  <div class="col-12">
                    <button class="btn btn-lg fw-semibold" 
                            style="background: linear-gradient(45deg, #27ae60, #2ecc71); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2); padding: 15px 30px;"
                            @click="showInviteForm('caregiver')">
                      <i class="fas fa-user-plus me-2"></i>
                      Invite Caregiver
                    </button>
                  </div>
                </div>
                
                <div class="text-center">
                  <div class="alert alert-info" role="alert">
                    <i class="fas fa-info-circle me-2"></i>
                    <strong>Professional Care Management</strong><br>
                    This section manages your professional caregiver network and care coordination.
                  </div>
                </div>
              </div>

              <!-- App Tutorial -->
              <div v-if="activeCategory === 'App Tutorial'">
                <h4 class="mb-4 text-center fw-bold">
                  <i class="fas fa-graduation-cap me-2"></i>
                  App Tutorial & Help
                </h4>
                <div class="text-center">
                  <div class="alert alert-info" role="alert">
                    <i class="fas fa-info-circle me-2"></i>
                    <strong>Learning Resources</strong><br>
                    Access tutorials, guides, and help resources to get the most out of the app.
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
                      <button type="button" class="btn-close btn-close-white" @click="showCaregiverListModal = false" 
                              style="filter: brightness(0) invert(1); opacity: 1;" aria-label="Close"></button>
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

              <!-- Family Members List Modal -->
              <div v-if="showFamilyListModal" class="modal d-block" 
                   style="background-color: rgba(0,0,0,0.5);">
                <div class="modal-dialog modal-lg modal-dialog-centered">
                  <div class="modal-content" style="border-radius: 15px;">
                    <!-- Header -->
                    <div class="modal-header bg-info text-white" style="border-radius: 15px 15px 0 0;">
                      <h5 class="modal-title">
                        <i class="fas fa-users me-2"></i>
                        Your Family Circle
                      </h5>
                      <button type="button" class="btn-close btn-close-white" @click="showFamilyListModal = false"></button>
                    </div>
                    
                    <!-- Modal Body -->
                    <div class="modal-body" style="padding: 2rem;">
                      <!-- Loading State -->
                      <div v-if="loadingFamily" class="text-center py-4">
                        <div class="spinner-border text-primary mb-3" role="status">
                          <span class="visually-hidden">Loading...</span>
                        </div>
                        <p>Loading your family members...</p>
                      </div>
                      
                      <!-- Family Members List -->
                      <div v-else-if="familyMembers.length > 0">
                        <p class="text-muted mb-4">Your connected family members and their relationship to you:</p>
                        
                        <div class="list-group">
                          <div v-for="member in familyMembers" :key="member.id" 
                               class="list-group-item d-flex align-items-center p-3"
                               style="border-radius: 10px; margin-bottom: 10px; border: 2px solid #e9ecef;">
                            
                            <!-- Profile Picture -->
                            <img :src="member.related_user.profile_pic || '/static/profile-placeholder.png'" 
                                 class="rounded-circle me-3" 
                                 width="60" height="60" alt="Profile"
                                 style="object-fit: cover;">
                            
                            <!-- User Info -->
                            <div class="flex-grow-1">
                              <h6 class="mb-1 fw-bold">{{ member.related_user.username }}</h6>
                              <small class="text-muted">{{ member.related_user.email }}</small>
                              <!-- Relationship Badge -->
                              <div class="mt-1">
                                <span class="badge bg-primary rounded-pill">
                                  {{ getDisplayRelationship(member) }}
                                </span>
                              </div>
                            </div>
                            
                            <!-- Relationship Info -->
                            <div class="text-end">
                              <small class="text-muted">Connected since</small><br>
                              <small class="fw-bold">{{ new Date(member.created_at).toLocaleDateString() }}</small>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      <!-- No Family Members -->
                      <div v-else class="text-center py-5">
                        <i class="fas fa-heart fa-3x text-muted mb-3"></i>
                        <h5>No Family Members Connected</h5>
                        <p class="text-muted">You haven't connected with any family members yet. Use the invite button to start building your family circle.</p>
                      </div>
                    </div>
                    
                    <!-- Footer -->
                    <div class="modal-footer">
                      <button type="button" class="btn btn-secondary" @click="showFamilyListModal = false">
                        Close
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
