Vue.component("senior-invite-management", {
  data() {
    return {
      showInviteModal: false,
      inviteForm: {
        email: "",
        relation_type: "family",
        specific_relation: "",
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

    openInviteModal(type = "family") {
      this.inviteForm.relation_type = type;
      this.showInviteModal = true;
      this.resetInviteForm();
      this.message = "";
    },

    closeInviteModal() {
      this.showInviteModal = false;
      this.resetInviteForm();
    },

    resetInviteForm() {
      this.inviteForm.email = "";
      this.inviteForm.specific_relation = "";
      this.inviteForm.custom_message = "";
    },

    async sendInvitation() {
      if (!this.inviteForm.email) {
        this.showMessage("Please enter an email address", "error");
        return;
      }

      if (this.inviteForm.relation_type === "family" && !this.inviteForm.specific_relation) {
        this.showMessage("Please select your relationship", "error");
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
            specific_relation: this.inviteForm.specific_relation,
            custom_message: this.inviteForm.custom_message
          })
        });

        const data = await response.json();
        if (response.ok) {
          this.showMessage("Invitation sent successfully!", "success");
          this.closeInviteModal();
          this.$emit('invitation-sent'); // Notify parent component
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
    <div class="senior-invite-management">
      <!-- Invite Buttons -->
      <div class="row g-3 text-center mb-4">
        <div class="col-6">
          <button class="btn btn-lg fw-semibold w-100" @click="openInviteModal('caregiver')"
            style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2); padding: 15px;">
            <i class="fas fa-user-plus mb-2 d-block"></i>
            Invite Caregiver
          </button>
        </div>
        <div class="col-6">
          <button class="btn btn-lg fw-semibold w-100" @click="openInviteModal('family')"
            style="background: linear-gradient(45deg, #6f42c1, #563d7c); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2); padding: 15px;">
            <i class="fas fa-heart mb-2 d-block"></i>
            Invite Family
          </button>
        </div>
      </div>

      <!-- Message Alert -->
      <div v-if="message" class="alert" :class="'alert-' + (messageType === 'error' ? 'danger' : messageType)" role="alert">
        <i class="fas" :class="messageType === 'success' ? 'fa-check-circle' : 'fa-exclamation-triangle'"></i>
        {{ message }}
      </div>

      <!-- Pending Invitations -->
      <div v-if="pendingInvitations.length > 0" class="mb-4">
        <h6 class="text-dark fw-bold mb-3">Pending Invitations</h6>
        <div v-for="invitation in pendingInvitations" :key="invitation.id" class="card mb-2">
          <div class="card-body p-3">
            <div class="d-flex justify-content-between align-items-start">
              <div class="d-flex align-items-center flex-grow-1">
                <img :src="invitation.from_user.profile_pic" class="rounded-circle me-3" width="40" height="40">
                <div class="flex-grow-1">
                  <strong>{{ invitation.from_user.username }}</strong>
                  <div class="d-flex gap-2 mt-1">
                    <span class="badge bg-primary">{{ invitation.relation_type }}</span>
                    <span v-if="invitation.specific_relation" class="badge bg-secondary">{{ invitation.specific_relation }}</span>
                  </div>
                  <div v-if="invitation.custom_message" class="mt-2">
                    <small class="text-muted">Message:</small>
                    <p class="mb-0 small text-dark">{{ invitation.custom_message }}</p>
                  </div>
                </div>
              </div>
              <div class="d-flex gap-1">
                <button class="btn btn-sm btn-success" @click="respondToInvitation(invitation.id, 'accept')">
                  <i class="fa fa-check"></i> Accept
                </button>
                <button class="btn btn-sm btn-danger" @click="respondToInvitation(invitation.id, 'reject')">
                  <i class="fa fa-times"></i> Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Invite Modal -->
      <div v-if="showInviteModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
        <div class="modal-dialog modal-lg modal-dialog-centered">
          <div class="modal-content" style="border-radius: 15px; border: none; box-shadow: 0 10px 30px rgba(0,0,0,0.3);">
            <!-- Modal Header -->
            <div class="modal-header" 
                 :style="inviteForm.relation_type === 'caregiver' 
                   ? 'background: linear-gradient(45deg, #28a745, #20c997); color: white; border-radius: 15px 15px 0 0;'
                   : 'background: linear-gradient(45deg, #6f42c1, #563d7c); color: white; border-radius: 15px 15px 0 0;'">
              <h5 class="modal-title">
                <i class="fas fa-user-plus me-2"></i>
                Invite {{ inviteForm.relation_type === 'caregiver' ? 'Caregiver' : 'Family Member' }}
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

                <!-- Relationship Type (only for family) -->
                <div v-if="inviteForm.relation_type === 'family'" class="mb-3">
                  <label for="specific_relation" class="form-label fw-bold">
                    <i class="fas fa-users me-1"></i>Relationship *
                  </label>
                  <select class="form-select" id="specific_relation" v-model="inviteForm.specific_relation" required
                          style="border-radius: 10px; border: 2px solid #e9ecef; padding: 12px;">
                    <option value="">Select your relationship</option>
                    <option v-for="relation in relationshipOptions" :key="relation.value" :value="relation.value">
                      {{ relation.label }}
                    </option>
                  </select>
                  <small class="form-text text-muted">How are you related to this person?</small>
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
                      :style="inviteForm.relation_type === 'caregiver' 
                        ? 'border-radius: 10px; background: linear-gradient(45deg, #28a745, #20c997); border: none;'
                        : 'border-radius: 10px; background: linear-gradient(45deg, #6f42c1, #563d7c); border: none;'">
                <span v-if="loading" class="spinner-border spinner-border-sm me-2"></span>
                <i v-else class="fas fa-paper-plane me-1"></i>
                Send Invitation
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
});
