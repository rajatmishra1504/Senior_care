Vue.component("family-invite-management", {
  data() {
    return {
      showInviteModal: false,
      inviteForm: {
        email: "",
        relation_type: "family",
        your_relation_to_them: "",
        their_relation_to_you: "",
        custom_message: ""
      },
      relationshipOptions: [
        { value: "son", label: "Son" },
        { value: "daughter", label: "Daughter" },
        { value: "father", label: "Father" },
        { value: "mother", label: "Mother" },
        { value: "grandfather", label: "Grandfather" },
        { value: "grandmother", label: "Grandmother" },
        { value: "brother", label: "Brother" },
        { value: "sister", label: "Sister" },
        { value: "uncle", label: "Uncle" },
        { value: "aunt", label: "Aunt" },
        { value: "nephew", label: "Nephew" },
        { value: "niece", label: "Niece" },
        { value: "cousin", label: "Cousin" },
        { value: "other", label: "Other Family Member" }
      ],
      pendingInvitations: [],
      sentInvitations: [],
      showViewInvitesModal: false, // New modal for viewing invites
      loading: false,
      message: "",
      messageType: "info"
    };
  },

  mounted() {
    this.loadInvitations();
  },

  methods: {
    async loadInvitations() {
      try {
        // Load received invitations
        const response = await fetch("/api/v1/relationship/invitations", {
          headers: {
            Authorization: `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        if (response.ok) {
          this.pendingInvitations = await response.json();
        }
      } catch (error) {
        console.error("Error loading invitations:", error);
      }
    },

    openInviteModal() {
      this.showInviteModal = true;
      this.resetInviteForm();
      this.message = "";
    },

    closeInviteModal() {
      this.showInviteModal = false;
      this.resetInviteForm();
    },

    openViewInvitesModal() {
      this.showViewInvitesModal = true;
      this.loadInvitations(); // Refresh invitations when modal opens
      this.message = "";
    },

    closeViewInvitesModal() {
      this.showViewInvitesModal = false;
    },

    resetInviteForm() {
      this.inviteForm = {
        email: "",
        relation_type: "family",
        your_relation_to_them: "",
        their_relation_to_you: "",
        custom_message: ""
      };
    },

    async sendInvitation() {
      if (!this.inviteForm.email || !this.inviteForm.your_relation_to_them || !this.inviteForm.their_relation_to_you) {
        this.showMessage("Please fill in all required fields", "error");
        return;
      }

      this.loading = true;
      try {
        const response = await fetch("/api/v1/relationship/invite", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionStorage.getItem("token")}`
          },
          body: JSON.stringify({
            to_user_email: this.inviteForm.email,
            relation_type: this.inviteForm.relation_type,
            your_relation_to_them: this.inviteForm.your_relation_to_them,
            their_relation_to_you: this.inviteForm.their_relation_to_you,
            custom_message: this.inviteForm.custom_message
          })
        });

        const data = await response.json();
        if (response.ok) {
          this.showMessage("Invitation sent successfully!", "success");
          this.closeInviteModal();
          this.loadInvitations();
        } else {
          this.showMessage(data.error || "Failed to send invitation", "error");
        }
      } catch (error) {
        console.error("Error sending invitation:", error);
        this.showMessage("Error sending invitation", "error");
      }
      this.loading = false;
    },

    async respondToInvitation(invitationId, action) {
      try {
        const response = await fetch(`/api/v1/relationship/respond/${invitationId}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionStorage.getItem("token")}`
          },
          body: JSON.stringify({ action })
        });

        if (response.ok) {
          this.showMessage(`Invitation ${action}ed successfully!`, "success");
          this.loadInvitations();
          this.$emit('invitation-updated'); // Notify parent component
          
          // Close modal if no more invitations
          if (this.pendingInvitations.length === 1) {
            setTimeout(() => {
              this.closeViewInvitesModal();
            }, 1500);
          }
        } else {
          const errorData = await response.json();
          this.showMessage(errorData.error || `Failed to ${action} invitation`, "error");
        }
      } catch (error) {
        console.error("Error responding to invitation:", error);
        this.showMessage("Error responding to invitation", "error");
      }
    },

    showMessage(text, type) {
      this.message = text;
      this.messageType = type;
      setTimeout(() => {
        this.message = "";
      }, 5000);
    }
  },

  template: `
    <div class="invite-management">
      <!-- Action Buttons -->
      <div class="text-center mb-4">
        <div class="d-flex justify-content-center gap-5 flex-wrap" style="gap: 3rem !important;">
          <button class="btn btn-lg fw-semibold" @click="openInviteModal" 
                  style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2); padding: 15px 20px; min-height: 60px; display: flex; align-items: center; justify-content: flex-start; min-width: 200px;">
            <i class="fas fa-heart me-3"></i>
            Connect with Family
          </button>
          <button class="btn btn-lg fw-semibold" @click="openViewInvitesModal" 
                  style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2); padding: 15px 20px; min-height: 60px; display: flex; align-items: center; justify-content: flex-start; min-width: 200px;">
            <i class="fas fa-inbox me-3"></i>
            View Invites 
            <span v-if="pendingInvitations.length > 0" class="badge bg-warning ms-1">{{ pendingInvitations.length }}</span>
          </button>
        </div>
      </div>

      <!-- Message Alert -->
      <div v-if="message" class="alert" :class="'alert-' + (messageType === 'error' ? 'danger' : messageType)" role="alert">
        <i class="fas" :class="messageType === 'success' ? 'fa-check-circle' : 'fa-exclamation-triangle'"></i>
        {{ message }}
      </div>

      <!-- Invite Modal -->
      <div v-if="showInviteModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
        <div class="modal-dialog modal-lg modal-dialog-centered">
          <div class="modal-content" style="border-radius: 15px; border: none; box-shadow: 0 10px 30px rgba(0,0,0,0.3);">
            <!-- Modal Header -->
            <div class="modal-header" style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border-radius: 15px 15px 0 0;">
              <h5 class="modal-title">
                <i class="fas fa-heart me-2"></i>
                Connect with Family Member
              </h5>
              <button type="button" class="btn-close btn-close-white" @click="closeInviteModal"></button>
            </div>

            <!-- Modal Body -->
            <div class="modal-body p-4">
              <form @submit.prevent="sendInvitation">
                <!-- Email Input -->
                <div class="mb-3">
                  <label for="email" class="form-label fw-bold">
                    <i class="fas fa-envelope me-1"></i>Email Address *
                  </label>
                  <input type="email" class="form-control" id="email" v-model="inviteForm.email" 
                         placeholder="Enter their email address" required
                         style="border-radius: 10px; border: 2px solid #e9ecef; padding: 12px;">
                </div>

                <!-- Relationship Type - Your relation to them -->
                <div class="mb-3">
                  <label for="your_relation_to_them" class="form-label fw-bold">
                    <i class="fas fa-arrow-right me-1"></i>You are their... *
                  </label>
                  <select class="form-select" id="your_relation_to_them" v-model="inviteForm.your_relation_to_them" required
                          style="border-radius: 10px; border: 2px solid #e9ecef; padding: 12px;">
                    <option value="">Select how you are related to them</option>
                    <option v-for="relation in relationshipOptions" :key="relation.value" :value="relation.value">
                      {{ relation.label }}
                    </option>
                  </select>
                  <small class="form-text text-muted">What are you to this person? (e.g., if they are your son, you are their father/mother)</small>
                </div>

                <!-- Relationship Type - Their relation to you -->
                <div class="mb-3">
                  <label for="their_relation_to_you" class="form-label fw-bold">
                    <i class="fas fa-arrow-left me-1"></i>They are your... *
                  </label>
                  <select class="form-select" id="their_relation_to_you" v-model="inviteForm.their_relation_to_you" required
                          style="border-radius: 10px; border: 2px solid #e9ecef; padding: 12px;">
                    <option value="">Select how they are related to you</option>
                    <option v-for="relation in relationshipOptions" :key="relation.value" :value="relation.value">
                      {{ relation.label }}
                    </option>
                  </select>
                  <small class="form-text text-muted">What are they to you? (e.g., if you are their father, they are your son/daughter)</small>
                </div>

                <!-- Custom Message -->
                <div class="mb-3">
                  <label for="custom_message" class="form-label fw-bold">
                    <i class="fas fa-comment-alt me-1"></i>Personal Message (Optional)
                  </label>
                  <textarea class="form-control" id="custom_message" v-model="inviteForm.custom_message" 
                            rows="3" placeholder="Add a personal message to your invitation..."
                            style="border-radius: 10px; border: 2px solid #e9ecef; padding: 12px;"></textarea>
                </div>
              </form>
            </div>

            <!-- Modal Footer -->
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" @click="closeInviteModal" style="border-radius: 10px;">
                Cancel
              </button>
              <button type="button" class="btn btn-primary" @click="sendInvitation" :disabled="loading"
                      style="border-radius: 10px; background: linear-gradient(45deg, #007bff, #0056b3); border: none;">
                <span v-if="loading" class="spinner-border spinner-border-sm me-2"></span>
                <i v-else class="fas fa-heart me-1"></i>
                Send Connection
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- View Invites Modal -->
      <div v-if="showViewInvitesModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
        <div class="modal-dialog modal-xl modal-dialog-centered">
          <div class="modal-content" style="border-radius: 15px; border: none; box-shadow: 0 10px 30px rgba(0,0,0,0.3);">
            <!-- Modal Header -->
            <div class="modal-header" style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border-radius: 15px 15px 0 0;">
              <h5 class="modal-title">
                <i class="fas fa-inbox me-2"></i>
                Family Connection Requests
              </h5>
              <button type="button" class="btn-close btn-close-white" @click="closeViewInvitesModal"></button>
            </div>

            <!-- Modal Body -->
            <div class="modal-body p-4">
              <!-- Pending Invitations -->
              <div v-if="pendingInvitations.length > 0">
                <h6 class="mb-3">
                  <i class="fas fa-clock me-2 text-warning"></i>
                  Pending Invitations ({{ pendingInvitations.length }})
                </h6>
                <div v-for="invitation in pendingInvitations" :key="invitation.id" class="border rounded p-3 mb-3" style="background: #f8f9fa;">
                  <div class="d-flex justify-content-between align-items-start">
                    <div class="flex-grow-1">
                      <div class="d-flex align-items-center mb-2">
                        <img :src="invitation.from_user.profile_pic" class="rounded-circle me-3" width="60" height="60" style="object-fit: cover;">
                        <div>
                          <h6 class="mb-0">{{ invitation.from_user.username }}</h6>
                          <small class="text-muted">{{ invitation.from_user.email }}</small>
                        </div>
                      </div>
                      <div class="mb-2">
                        <span class="badge bg-primary me-2">{{ invitation.relation_type }}</span>
                        <span v-if="invitation.specific_relation" class="badge bg-secondary">{{ invitation.specific_relation }}</span>
                      </div>
                      <div v-if="invitation.custom_message" class="mb-2">
                        <small class="text-muted">Message:</small>
                        <p class="mb-0 text-dark">{{ invitation.custom_message }}</p>
                      </div>
                      <small class="text-muted">Received: {{ new Date(invitation.created_at).toLocaleDateString() }}</small>
                    </div>
                    <div class="d-flex flex-column gap-2">
                      <button class="btn btn-success btn-sm" @click="respondToInvitation(invitation.id, 'accept')" style="min-width: 80px;">
                        <i class="fas fa-check me-1"></i>Accept
                      </button>
                      <button class="btn btn-outline-danger btn-sm" @click="respondToInvitation(invitation.id, 'reject')" style="min-width: 80px;">
                        <i class="fas fa-times me-1"></i>Decline
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- No Invitations -->
              <div v-else class="text-center py-5">
                <i class="fas fa-inbox fa-3x text-muted mb-3"></i>
                <h5 class="text-muted">No Pending Invitations</h5>
                <p class="text-muted">You don't have any family connection requests at the moment.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
});
