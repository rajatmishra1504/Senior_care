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
        date_of_birth: "",
        city: "",
        state: "",
        country: ""
      },
      connectedCaregivers: [],
      connectedFamily: [],
      loadingProfile: false,
      // Display & Appearance settings
      fontSize: 'medium',
      brightness: 'normal',
      colorScheme: 'blue',
      fontSizes: [
        { value: 'small', label: 'Small', size: '14px' },
        { value: 'medium', label: 'Medium', size: '16px' },
        { value: 'large', label: 'Large', size: '18px' },
        { value: 'xlarge', label: 'Extra Large', size: '22px' }
      ],
      brightnessLevels: [
        { value: 'low', label: 'Low', opacity: '0.8' },
        { value: 'normal', label: 'Normal', opacity: '1.0' },
        { value: 'high', label: 'High', opacity: '1.2' }
      ],
      colorSchemes: [
        { value: 'blue', label: 'Blue', primary: '#a1c4fd', secondary: '#c2e9fb' },
        { value: 'green', label: 'Green', primary: '#84fab0', secondary: '#8fd3f4' },
        { value: 'purple', label: 'Purple', primary: '#d299c2', secondary: '#fef9d7' },
        { value: 'orange', label: 'Orange', primary: '#ffeaa7', secondary: '#fab1a0' }
      ]
    };
  },
  mounted() {
    // Set default category to Family to show invitations
    this.setCategory('Family');
    // Load user profile data
    this.loadUserProfile();
    // Load display settings
    this.loadDisplaySettings();
    
    // Add keyboard event listener for accessibility
    document.addEventListener('keydown', this.handleKeydown);
    
    // Add CSS for improved modal scrollbars
    const style = document.createElement('style');
    style.textContent = `
      /* Modal scrollbar styling for better visibility */
      .modal-body::-webkit-scrollbar {
        width: 8px;
      }
      
      .modal-body::-webkit-scrollbar-track {
        background: #f1f1f1;
        border-radius: 4px;
      }
      
      .modal-body::-webkit-scrollbar-thumb {
        background: #888;
        border-radius: 4px;
      }
      
      .modal-body::-webkit-scrollbar-thumb:hover {
        background: #555;
      }
      
      /* For Firefox */
      .modal-body {
        scrollbar-width: thin;
        scrollbar-color: #888 #f1f1f1;
      }
      
      /* Ensure smooth scrolling */
      .modal-body {
        scroll-behavior: smooth;
      }
      
      /* Add visual indicator for scrollable content */
      .modal-body::before {
        content: '';
        position: sticky;
        top: 0;
        display: block;
        height: 1px;
        background: linear-gradient(90deg, transparent, #007bff, transparent);
        z-index: 10;
        margin-bottom: 10px;
      }
    `;
    document.head.appendChild(style);
  },
  
  beforeDestroy() {
    // Clean up event listener
    document.removeEventListener('keydown', this.handleKeydown);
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
        // Load connected caregivers and family members using the correct API
        const response = await fetch("/api/v1/relationship/connected", {
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        if (response.ok) {
          const connections = await response.json();
          console.log("Raw connections data:", connections);
          
          // Filter and format the connections
          this.connectedCaregivers = connections
            .filter(conn => conn.relation_type === 'caregiver')
            .map(conn => ({
              id: conn.related_user.id,
              username: conn.related_user.username,
              name: conn.related_user.username,
              email: conn.related_user.email,
              profile_pic: conn.related_user.profile_pic,
              role: conn.related_user.role
            }));
          
          this.connectedFamily = connections
            .filter(conn => conn.relation_type === 'family')
            .map(conn => ({
              id: conn.related_user.id,
              username: conn.related_user.username,
              name: conn.related_user.username,
              email: conn.related_user.email,
              profile_pic: conn.related_user.profile_pic,
              role: conn.related_user.role
            }));
          
          console.log("Processed caregivers:", this.connectedCaregivers);
          console.log("Processed family:", this.connectedFamily);
        }
      } catch (error) {
        console.error("Error loading connections:", error);
        // Initialize empty arrays if API fails
        this.connectedCaregivers = [];
        this.connectedFamily = [];
      }
    },
    getUserInitials(username) {
      if (!username) return 'U';
      return username.split(' ').map(name => name.charAt(0).toUpperCase()).join('').slice(0, 2);
    },
    getProfileImage(user) {
      return user.profile_pic || `/static/default-avatar.png`;
    },
    formatPhoneNumber(phone) {
      if (!phone) return 'Not provided';
      // Simple phone formatting - you can enhance this
      return phone.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3');
    },

    getUserAddress() {
      const { city, state, country } = this.userProfile;
      
      // If all address fields are empty, return "India" as default
      if (!city && !state && !country) {
        return "India";
      }
      
      // Build address string from available components
      const addressParts = [];
      if (city) addressParts.push(city);
      if (state) addressParts.push(state);
      if (country) addressParts.push(country);
      
      return addressParts.join(", ") || "India";
    },

    // Display & Appearance methods
    setFontSize(size) {
      this.fontSize = size;
      if (window.DisplaySettings) {
        window.DisplaySettings.saveSetting('fontSize', size);
      } else {
        this.applyDisplaySettings();
        localStorage.setItem('fontSizeSetting', size);
      }
    },

    setBrightness(level) {
      this.brightness = level;
      if (window.DisplaySettings) {
        window.DisplaySettings.saveSetting('brightness', level);
      } else {
        this.applyDisplaySettings();
        localStorage.setItem('brightnessSetting', level);
      }
    },

    setColorScheme(scheme) {
      this.colorScheme = scheme;
      if (window.DisplaySettings) {
        window.DisplaySettings.saveSetting('colorScheme', scheme);
      } else {
        this.applyDisplaySettings();
        localStorage.setItem('colorSchemeSetting', scheme);
      }
    },

    applyDisplaySettings() {
      const root = document.documentElement;
      
      // Apply font size
      const fontSizeObj = this.fontSizes.find(f => f.value === this.fontSize);
      if (fontSizeObj) {
        root.style.setProperty('--app-font-size', fontSizeObj.size);
      }
      
      // Apply brightness
      const brightnessObj = this.brightnessLevels.find(b => b.value === this.brightness);
      if (brightnessObj) {
        root.style.setProperty('--app-brightness', brightnessObj.opacity);
      }
      
      // Apply color scheme
      const colorObj = this.colorSchemes.find(c => c.value === this.colorScheme);
      if (colorObj) {
        root.style.setProperty('--app-primary-color', colorObj.primary);
        root.style.setProperty('--app-secondary-color', colorObj.secondary);
      }
    },

    loadDisplaySettings() {
      if (window.DisplaySettings) {
        const settings = window.DisplaySettings.getCurrentSettings();
        this.fontSize = settings.fontSize;
        this.brightness = settings.brightness;
        this.colorScheme = settings.colorScheme;
        window.DisplaySettings.applySettings();
      } else {
        this.fontSize = localStorage.getItem('fontSizeSetting') || 'medium';
        this.brightness = localStorage.getItem('brightnessSetting') || 'normal';
        this.colorScheme = localStorage.getItem('colorSchemeSetting') || 'blue';
        this.applyDisplaySettings();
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
    
    handleKeydown(event) {
      // Handle Escape key to close modals
      if (event.key === 'Escape') {
        if (this.showCaregiverListModal) {
          this.showCaregiverListModal = false;
        }
        if (this.showFamilyListModal) {
          this.showFamilyListModal = false;
        }
      }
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
    <div style="min-height: 100vh; background: linear-gradient(120deg, var(--app-primary-color, #a1c4fd) 0%, var(--app-secondary-color, #c2e9fb) 100%); padding: 40px 0; font-size: var(--app-font-size, 16px); opacity: var(--app-brightness, 1.0);">
      <div class="container">
        <!-- Settings Header -->
        <div class="p-5 shadow-lg text-center"
             style="background: white; border-radius: 20px;">
          <h2 class="fw-bold text-dark mb-3">Settings</h2>
          <p class="text-dark">Adjust your preferences, privacy options, and account settings.</p>
        </div>

        <div class="row mt-4">
          <!-- Sidebar Navigation -->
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
                <h4 class="mb-4 text-center fw-bold">
                  <i class="fas fa-palette me-2"></i>
                  Display & Appearance
                </h4>

                <!-- Font Size Setting -->
                <div class="mb-4">
                  <h6 class="fw-bold mb-3">
                    <i class="fas fa-font me-2"></i>
                    Font Size
                  </h6>
                  <div class="row g-2">
                    <div v-for="font in fontSizes" :key="font.value" class="col-6 col-md-3">
                      <button @click="setFontSize(font.value)" 
                              :class="['btn', 'w-100', 'py-2', fontSize === font.value ? 'btn-primary' : 'btn-outline-primary']"
                              style="border-radius: 8px;">
                        {{ font.label }}
                      </button>
                    </div>
                  </div>
                  <small class="text-muted mt-2 d-block">Current size: {{ fontSizes.find(f => f.value === fontSize)?.label }}</small>
                </div>

                <!-- Brightness Setting -->
                <div class="mb-4">
                  <h6 class="fw-bold mb-3">
                    <i class="fas fa-sun me-2"></i>
                    Brightness
                  </h6>
                  <div class="row g-2">
                    <div v-for="bright in brightnessLevels" :key="bright.value" class="col-6 col-md-4">
                      <button @click="setBrightness(bright.value)" 
                              :class="['btn', 'w-100', 'py-2', brightness === bright.value ? 'btn-warning' : 'btn-outline-warning']"
                              style="border-radius: 8px;">
                        {{ bright.label }}
                      </button>
                    </div>
                  </div>
                  <small class="text-muted mt-2 d-block">Current level: {{ brightnessLevels.find(b => b.value === brightness)?.label }}</small>
                </div>

                <!-- Color Scheme Setting -->
                <div class="mb-4">
                  <h6 class="fw-bold mb-3">
                    <i class="fas fa-palette me-2"></i>
                    Color Scheme
                  </h6>
                  <div class="row g-2">
                    <div v-for="scheme in colorSchemes" :key="scheme.value" class="col-6 col-md-3">
                      <button @click="setColorScheme(scheme.value)" 
                              :class="['btn', 'w-100', 'py-2', colorScheme === scheme.value ? 'btn-success' : 'btn-outline-success']"
                              style="border-radius: 8px;">
                        {{ scheme.label }}
                      </button>
                    </div>
                  </div>
                  <small class="text-muted mt-2 d-block">Current scheme: {{ colorSchemes.find(c => c.value === colorScheme)?.label }}</small>
                </div>

                <!-- Settings Info -->
                <div class="alert alert-info mt-4">
                  <i class="fas fa-info-circle me-2"></i>
                  <strong>Settings Saved</strong><br>
                  Your display preferences are automatically saved and will be applied across the application.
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
                
                <div v-else class="row g-4 fade-in">
                  <!-- Profile Header Card -->
                  <div class="col-12">
                    <div class="card border-0 shadow-lg gradient-bg" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 20px;">
                      <div class="card-body p-4 text-white text-center">
                        <div class="row align-items-center">
                          <div class="col-md-4">
                            <div class="profile-img-container position-relative mb-3 mb-md-0">
                              <div v-if="userProfile.profile_pic" class="position-relative">
                                <img :src="getProfileImage(userProfile)" 
                                     alt="Profile Picture" 
                                     class="rounded-circle border border-3 border-white shadow profile-avatar"
                                     style="width: 120px; height: 120px; object-fit: cover;">
                              </div>
                              <div v-else class="rounded-circle border border-3 border-white shadow default-avatar"
                                   style="width: 120px; height: 120px; margin: 0 auto;">
                                {{ getUserInitials(userProfile.username) }}
                              </div>
                              <div class="position-absolute bottom-0 end-0 bg-success rounded-circle border border-2 border-white status-indicator"
                                   style="width: 24px; height: 24px;" title="Online"></div>
                            </div>
                          </div>
                          <div class="col-md-8 text-md-start">
                            <h2 class="fw-bold mb-2">{{ userProfile.username || 'Senior User' }}</h2>
                            <p class="mb-2 opacity-75">
                              <i class="fas fa-envelope me-2"></i>
                              {{ userProfile.email || 'No email provided' }}
                            </p>
                            <p class="mb-2 opacity-75" v-if="userProfile.phone">
                              <i class="fas fa-phone me-2"></i>
                              {{ formatPhoneNumber(userProfile.phone) }}
                            </p>
                            <div class="d-flex flex-wrap gap-2 mt-3">
                              <span class="badge bg-light text-dark px-3 py-2 rounded-pill">
                                <i class="fas fa-user-friends me-1"></i>
                                {{ connectedCaregivers.length + connectedFamily.length }} Connections
                              </span>
                              <span class="badge bg-success px-3 py-2 rounded-pill">
                                <i class="fas fa-shield-alt me-1"></i>
                                Verified Account
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Personal Information Cards -->
                  <div class="col-md-6">
                    <div class="card h-100 border-0 shadow-sm info-card" style="border-radius: 15px;">
                      <div class="card-body p-4">
                        <div class="d-flex align-items-center mb-3">
                          <div class="rounded-circle d-flex align-items-center justify-content-center me-3 info-icon"
                               style="width: 50px; height: 50px; background: linear-gradient(45deg, #6f42c1, #563d7c);">
                            <i class="fas fa-birthday-cake text-white"></i>
                          </div>
                          <div class="flex-grow-1">
                            <h6 class="mb-0 text-muted">Date of Birth</h6>
                            <h5 class="mb-0 fw-bold">{{ userProfile.date_of_birth || 'Not provided' }}</h5>
                          </div>
                        </div>
                        <small class="text-muted">
                          <i class="fas fa-info-circle me-1"></i>
                          Used for age-appropriate care recommendations
                        </small>
                      </div>
                    </div>
                  </div>

                  <div class="col-md-6">
                    <div class="card h-100 border-0 shadow-sm info-card" style="border-radius: 15px;">
                      <div class="card-body p-4">
                        <div class="d-flex align-items-center mb-3">
                          <div class="rounded-circle d-flex align-items-center justify-content-center me-3 info-icon"
                               style="width: 50px; height: 50px; background: linear-gradient(45deg, #28a745, #20c997);">
                            <i class="fas fa-map-marker-alt text-white"></i>
                          </div>
                          <div class="flex-grow-1">
                            <h6 class="mb-0 text-muted">Address</h6>
                            <h5 class="mb-0 fw-bold">{{ getUserAddress() }}</h5>
                          </div>
                        </div>
                        <small class="text-muted">
                          <i class="fas fa-info-circle me-1"></i>
                          Your current location for local services
                        </small>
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
                        <div v-if="connectedCaregivers.length === 0" class="text-center py-4">
                          <div class="mb-3">
                            <i class="fas fa-user-plus text-muted" style="font-size: 3rem; opacity: 0.3;"></i>
                          </div>
                          <h6 class="text-muted mb-2">No caregivers connected yet</h6>
                          <p class="text-muted small mb-3">Connect with professional caregivers to receive personalized care and support.</p>
                          <button class="btn btn-outline-primary btn-sm">
                            <i class="fas fa-plus me-1"></i>
                            Invite Caregiver
                          </button>
                        </div>
                        <div v-else class="row g-3">
                          <div v-for="caregiver in connectedCaregivers" :key="caregiver.id" class="col-12">
                            <div class="d-flex align-items-center p-3 bg-light rounded-3 border-start border-4 border-primary connection-card">
                              <div class="position-relative me-3 connection-avatar">
                                <img v-if="caregiver.profile_pic" 
                                     :src="getProfileImage(caregiver)" 
                                     alt="Caregiver"
                                     class="rounded-circle"
                                     style="width: 50px; height: 50px; object-fit: cover;">
                                <div v-else class="rounded-circle default-avatar d-flex align-items-center justify-content-center"
                                     style="width: 50px; height: 50px; font-size: 1.2rem; background: linear-gradient(45deg, #fd7e14, #e8560e);">
                                  {{ getUserInitials(caregiver.username) }}
                                </div>
                                <div class="position-absolute bottom-0 end-0 bg-success rounded-circle border border-2 border-white"
                                     style="width: 12px; height: 12px;" title="Active"></div>
                              </div>
                              <div class="flex-grow-1">
                                <h6 class="mb-1 fw-semibold">{{ caregiver.username || caregiver.name }}</h6>
                                <small class="text-muted d-block">{{ caregiver.email }}</small>
                                <small class="text-muted">
                                  <i class="fas fa-user-nurse me-1"></i>
                                  Professional Caregiver
                                </small>
                              </div>
                              <div class="text-center">
                                <div class="text-success mb-1">
                                  <i class="fas fa-check-circle" style="font-size: 1.2rem;"></i>
                                </div>
                                <small class="text-muted">Connected</small>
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
                        <div v-if="connectedFamily.length === 0" class="text-center py-4">
                          <div class="mb-3">
                            <i class="fas fa-users text-muted" style="font-size: 3rem; opacity: 0.3;"></i>
                          </div>
                          <h6 class="text-muted mb-2">No family members connected yet</h6>
                          <p class="text-muted small mb-3">Add family members to stay connected and share your health journey together.</p>
                          <button class="btn btn-outline-success btn-sm">
                            <i class="fas fa-user-plus me-1"></i>
                            Add Family Member
                          </button>
                        </div>
                        <div v-else class="row g-3">
                          <div v-for="family in connectedFamily" :key="family.id" class="col-12">
                            <div class="d-flex align-items-center p-3 bg-light rounded-3 border-start border-4 border-success connection-card">
                              <div class="position-relative me-3 connection-avatar">
                                <img v-if="family.profile_pic" 
                                     :src="getProfileImage(family)" 
                                     alt="Family Member"
                                     class="rounded-circle"
                                     style="width: 50px; height: 50px; object-fit: cover;">
                                <div v-else class="rounded-circle default-avatar d-flex align-items-center justify-content-center"
                                     style="width: 50px; height: 50px; font-size: 1.2rem; background: linear-gradient(45deg, #20c997, #198754);">
                                  {{ getUserInitials(family.username) }}
                                </div>
                                <div class="position-absolute bottom-0 end-0 bg-success rounded-circle border border-2 border-white"
                                     style="width: 12px; height: 12px;" title="Active"></div>
                              </div>
                              <div class="flex-grow-1">
                                <h6 class="mb-1 fw-semibold">{{ family.username || family.name }}</h6>
                                <small class="text-muted d-block">{{ family.email }}</small>
                                <small class="text-muted">
                                  <i class="fas fa-heart me-1"></i>
                                  Family Member
                                </small>
                              </div>
                              <div class="text-center">
                                <div class="text-success mb-1">
                                  <i class="fas fa-check-circle" style="font-size: 1.2rem;"></i>
                                </div>
                                <small class="text-muted">Connected</small>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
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
                   style="background-color: rgba(0,0,0,0.5);"
                   @click.self="showCaregiverListModal = false">
                <div class="modal-dialog modal-lg modal-dialog-centered" style="max-height: 90vh; margin: 1.75rem auto;">
                  <div class="modal-content" style="border-radius: 15px; max-height: 85vh; display: flex; flex-direction: column;"
                       @click.stop>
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
                    <div class="modal-body" style="padding: 2rem; max-height: 60vh; overflow-y: auto;">
                      <!-- Loading State -->
                      <div v-if="loadingCaregivers" class="text-center py-4">
                        <div class="spinner-border text-primary mb-3" role="status">
                          <span class="visually-hidden">Loading...</span>
                        </div>
                        <p>Loading available {{ inviteType }}s...</p>
                      </div>
                      
                      <!-- Caregiver List -->
                      <div v-else-if="availableCaregivers.length > 0">
                        <p class="text-muted mb-3">Choose from available {{ inviteType }}s below:</p>
                        
                        <!-- Scroll hint for many items -->
                        <div v-if="availableCaregivers.length > 4" class="alert alert-info alert-dismissible fade show" role="alert">
                          <i class="fas fa-arrow-down me-2"></i>
                          <small><strong>Tip:</strong> Scroll down to see all available {{ inviteType }}s</small>
                          <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
                        </div>
                        
                        <div class="list-group">
                          <div v-for="caregiver in availableCaregivers" :key="caregiver.id" 
                               class="list-group-item list-group-item-action d-flex align-items-center p-3"
                               :class="{ 'active': selectedCaregiver && selectedCaregiver.id === caregiver.id }"
                               style="cursor: pointer; border-radius: 10px; margin-bottom: 10px; border: 2px solid #e9ecef;"
                               tabindex="0"
                               role="button"
                               :aria-label="'Select ' + caregiver.username + ' as ' + inviteType"
                               @click="selectCaregiver(caregiver)"
                               @keydown.enter="selectCaregiver(caregiver)"
                               @keydown.space.prevent="selectCaregiver(caregiver)">
                            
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
                   style="background-color: rgba(0,0,0,0.5);"
                   @click.self="showFamilyListModal = false">
                <div class="modal-dialog modal-lg modal-dialog-centered" style="max-height: 90vh; margin: 1.75rem auto;">
                  <div class="modal-content" style="border-radius: 15px; max-height: 85vh; display: flex; flex-direction: column;"
                       @click.stop>
                    <!-- Header -->
                    <div class="modal-header bg-info text-white" style="border-radius: 15px 15px 0 0;">
                      <h5 class="modal-title">
                        <i class="fas fa-users me-2"></i>
                        Your Family Circle
                      </h5>
                      <button type="button" class="btn-close btn-close-white" @click="showFamilyListModal = false"></button>
                    </div>
                    
                    <!-- Modal Body -->
                    <div class="modal-body" style="padding: 2rem; max-height: 60vh; overflow-y: auto;">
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
      <delete-account-section></delete-account-section>
    </div>
  `
});
