Vue.component("medicine-manager", {
  props: ["seniorId"],
  data() {
    return {
      senior: null,
      loading: false,
      
      // Medicine schedule for next week
      medicineSchedule: [],
      
      // Form for adding new medicine
      showAddForm: false,
      newMedicine: {
        medName: "",
        dosageDescription: "",
        numberOfDays: "",
        medPurpose: "",
        medicineImage: null,
        medicineImagePreview: null
      },
      
      // Form validation
      errors: {},
      
      // Image popup for hover effect
      showImagePopup: false,
      popupImageSrc: ""
    };
  },
  created() {
    this.loadSeniorData();
    this.loadMedicineSchedule();
  },
  methods: {
    // Load senior information
    loadSeniorData() {
      const id = this.$route.params.id || this.seniorId;
      console.log('Loading senior data for Medicine Manager, ID:', id);
      const token = sessionStorage.getItem('token');
      fetch(`http://localhost:5000/api/v1/user/seniors/${id}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
        .then(async response => {
          if (!response.ok) throw new Error('Backend senior fetch failed');
          const data = await response.json();
          this.senior = {
            id: data.id,
            name: data.name,
            profile_pic: data.profile_pic || '/static/profile-placeholder.png',
            email: data.email
          };
          console.log('Senior data loaded from backend:', this.senior);
        })
        .catch((error) => {
          console.error('Error loading senior data from backend:', error);
          this.senior = {
            id: id,
            name: 'Unknown Senior',
            profile_pic: '/static/profile-placeholder.png'
          };
        });
    },

    // Load existing medicine schedule from backend
    async loadMedicineSchedule() {
      try {
        const seniorId = this.$route.params.id || this.seniorId;
        const token = sessionStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/v1/medicines/senior/${seniorId}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (!response.ok) throw new Error('Failed to fetch medicines');
        const data = await response.json();
        // Map backend fields to frontend fields
        this.medicineSchedule = (data.medicines || []).map(med => ({
          id: med.id,
          medName: med.name,
          dosageDescription: med.description,
          numberOfDays: med.no_of_days,
          medPurpose: med.purpose,
          medicineImage: med.image || '/static/medicine-placeholder.png',
          status: 'active',
          caregiver: med.caregiver
        }));
      } catch (err) {
        console.error('Error loading medicines:', err);
        this.medicineSchedule = [];
      }
    },

    // Toggle add medicine form
    toggleAddForm() {
      this.showAddForm = !this.showAddForm;
      if (!this.showAddForm) {
        this.resetForm();
      }
    },

    // Reset form data
    resetForm() {
      this.newMedicine = {
        medName: "",
        dosageDescription: "",
        numberOfDays: "",
        medPurpose: "",
        medicineImage: null,
        medicineImagePreview: null
      };
      this.errors = {};
    },

    // Validate form
    validateForm() {
      this.errors = {};
      
      if (!this.newMedicine.medName.trim()) {
        this.errors.medName = "Medicine name is required";
      }
      
      if (!this.newMedicine.dosageDescription.trim()) {
        this.errors.dosageDescription = "Dosage description is required";
      }
      
      if (!this.newMedicine.numberOfDays.trim()) {
        this.errors.numberOfDays = "Number of days is required";
      }
      
      if (!this.newMedicine.medPurpose.trim()) {
        this.errors.medPurpose = "Medicine purpose is required";
      }

      return Object.keys(this.errors).length === 0;
    },

    // Handle file upload
    handleFileUpload(event) {
      const file = event.target.files[0];
      if (file) {
        this.newMedicine.medicineImage = file;
        
        // Create preview URL for display
        const reader = new FileReader();
        reader.onload = (e) => {
          this.newMedicine.medicineImagePreview = e.target.result;
        };
        reader.readAsDataURL(file);
      }
    },

    // Add new medicine to schedule
    async addMedicine() {
      if (!this.validateForm()) {
        return;
      }

      const token = sessionStorage.getItem('token');
      let imageUrl = "/static/medicine-placeholder.png";
      if (this.newMedicine.medicineImagePreview) {
        imageUrl = this.newMedicine.medicineImagePreview;
      }

      try {
        const response = await fetch('http://localhost:5000/api/v1/medicines/add', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            senior_id: this.senior.id,
            name: this.newMedicine.medName,
            description: this.newMedicine.dosageDescription,
            no_of_days: Number(this.newMedicine.numberOfDays),
            purpose: this.newMedicine.medPurpose,
            image: imageUrl
          })
        });
        let data = {};
        try {
          data = await response.json();
        } catch (jsonErr) {
          // If response is not JSON
          data = { error: 'Invalid server response' };
        }
        if (!response.ok) {
          // Show backend error or status
          alert((data && data.error) ? data.error : `Failed to add medicine (status ${response.status})`);
          console.error('Add medicine error:', data);
          return;
        }
        alert(`Medicine "${this.newMedicine.medName}" added successfully for ${this.senior.name}!`);
        this.loadMedicineSchedule(); // Refresh list
        this.resetForm();
        this.showAddForm = false;
      } catch (err) {
        alert('Error adding medicine: ' + err.message);
        console.error('Add medicine exception:', err);
      }
    },

    // Remove medicine from schedule
    async removeMedicine(medicineId) {
      if (confirm("Are you sure you want to remove this medicine from the schedule?")) {
        try {
          const token = sessionStorage.getItem('token');
          const response = await fetch(`http://localhost:5000/api/v1/medicines/remove/${medicineId}`, {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });
          
          if (!response.ok) {
            const data = await response.json();
            alert(data.error || 'Failed to remove medicine');
            return;
          }
          
          // Remove from local array and refresh
          this.loadMedicineSchedule();
          alert("Medicine removed from schedule!");
        } catch (error) {
          console.error('Error removing medicine:', error);
          alert('Error removing medicine: ' + error.message);
        }
      }
    },

    // Go back to senior profile
    goBack() {
      this.$router.push(`/caregiver/senior-profile/${this.senior.id}`);
    },

    // Show large image popup on hover
    showLargeImage(imageSrc) {
      this.popupImageSrc = imageSrc;
      this.showImagePopup = true;
    },

    // Hide image popup
    hideLargeImage() {
      this.showImagePopup = false;
      this.popupImageSrc = "";
    }
  },
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
    <div class="container mt-4">
      <!-- Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <button @click="goBack" class="btn btn-outline-secondary">
          <i class="fa fa-arrow-left me-2"></i> Back
        </button>
        <h2 class="text-primary mb-0">
          <i class="fa fa-pills me-2"></i> Medicine Manager
        </h2>
      </div>

      <!-- Senior Info -->
      <div class="card mb-4">
        <div class="card-body">
          <div class="d-flex align-items-center">
            <img :src="senior.profile_pic || '/static/profile-placeholder.png'" 
                 width="60" height="60" 
                 class="rounded-circle me-3" />
            <div>
              <h5 class="mb-1">{{ senior.name }}</h5>
              <p class="text-muted mb-0">Medicine Schedule Management</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Medicine Schedule Section -->
      <div class="card mb-4">
        <div class="card-header d-flex justify-content-between align-items-center" 
             style="background: linear-gradient(45deg, #28a745, #20c997); color: white;">
          <h5 class="mb-0">
            <i class="fa fa-calendar me-2"></i> Medicine Schedule for next 1 week
          </h5>
          <button @click="toggleAddForm" class="btn btn-light btn-sm">
            <i class="fa fa-plus me-1"></i> Add Medicine
          </button>
        </div>
        <div class="card-body p-0">
          <!-- Medicine Table -->
          <div class="table-responsive">
            <table class="table table-striped mb-0">
              <thead style="background-color: #f8f9fa;">
                <tr>
                  <th width="5%">#</th>
                  <th width="20%">Med Name</th>
                  <th width="25%">Dosage Description</th>
                  <th width="15%">No. of days med to be taken</th>
                  <th width="20%">Med Purpose</th>
                  <th width="10%">Medicine Image</th>
                  <th width="5%">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(medicine, index) in medicineSchedule" :key="medicine.id">
                  <td>{{ index + 1 }}</td>
                  <td><strong>{{ medicine.medName }}</strong></td>
                  <td>{{ medicine.dosageDescription }}</td>
                  <td class="text-center">{{ medicine.numberOfDays }}</td>
                  <td>{{ medicine.medPurpose }}</td>
                  <td class="text-center">
                    <img :src="medicine.medicineImage" 
                         width="40" height="40" 
                         class="rounded border medicine-image"
                         alt="Medicine"
                         @mouseenter="showLargeImage(medicine.medicineImage)"
                         @mouseleave="hideLargeImage()"
                         style="cursor: pointer; transition: transform 0.2s;">
                  </td>
                  <td>
                    <button @click="removeMedicine(medicine.id)" 
                            class="btn btn-sm btn-outline-danger">
                      <i class="fa fa-trash"></i>
                    </button>
                  </td>
                </tr>
                <tr v-if="medicineSchedule.length === 0">
                  <td colspan="7" class="text-center text-muted py-4">
                    <i class="fa fa-pills fa-2x mb-2"></i>
                    <p class="mb-0">No medicines scheduled yet. Click "Add Medicine" to start.</p>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Add Medicine Form -->
      <div v-if="showAddForm" class="card border-primary">
        <div class="card-header bg-primary text-white">
          <h5 class="mb-0">
            <i class="fa fa-plus me-2"></i> Add New Medicine
          </h5>
        </div>
        <div class="card-body">
          <form @submit.prevent="addMedicine">
            <div class="row">
              <!-- Medicine Name -->
              <div class="col-md-6 mb-3">
                <label class="form-label"><strong>Med Name</strong></label>
                <input type="text" 
                       v-model="newMedicine.medName" 
                       class="form-control"
                       :class="{ 'is-invalid': errors.medName }"
                       placeholder="Enter medicine name">
                <div v-if="errors.medName" class="invalid-feedback">
                  {{ errors.medName }}
                </div>
              </div>

              <!-- Number of Days -->
              <div class="col-md-6 mb-3">
                <label class="form-label"><strong>No. of days med to be taken</strong></label>
                <input type="number" 
                       v-model="newMedicine.numberOfDays" 
                       class="form-control"
                       :class="{ 'is-invalid': errors.numberOfDays }"
                       placeholder="Enter number of days"
                       min="1">
                <div v-if="errors.numberOfDays" class="invalid-feedback">
                  {{ errors.numberOfDays }}
                </div>
              </div>
            </div>

            <div class="row">
              <!-- Dosage Description -->
              <div class="col-md-6 mb-3">
                <label class="form-label"><strong>Dosage Description</strong></label>
                <textarea v-model="newMedicine.dosageDescription" 
                          class="form-control"
                          :class="{ 'is-invalid': errors.dosageDescription }"
                          placeholder="e.g., Once a day before breakfast"
                          rows="3"></textarea>
                <div v-if="errors.dosageDescription" class="invalid-feedback">
                  {{ errors.dosageDescription }}
                </div>
              </div>

              <!-- Medicine Purpose -->
              <div class="col-md-6 mb-3">
                <label class="form-label"><strong>Med Purpose</strong></label>
                <textarea v-model="newMedicine.medPurpose" 
                          class="form-control"
                          :class="{ 'is-invalid': errors.medPurpose }"
                          placeholder="e.g., Reduce Gas, Pain Relief"
                          rows="3"></textarea>
                <div v-if="errors.medPurpose" class="invalid-feedback">
                  {{ errors.medPurpose }}
                </div>
              </div>
            </div>

            <!-- Medicine Image Upload -->
            <div class="mb-3">
              <label class="form-label"><strong>Medicine Image</strong></label>
              <div class="d-flex align-items-center">
                <input type="file" 
                       @change="handleFileUpload"
                       class="form-control me-3"
                       accept="image/*">
                <button type="button" class="btn btn-outline-secondary" >
                  <i class="fa fa-upload me-1"></i> Upload
                </button>
              </div>
              <small class="text-muted">Upload an image of the medicine (optional)</small>
            </div>

            <!-- Form Actions -->
            <div class="d-flex gap-2">
              <button type="submit" class="btn btn-success">
                <i class="fa fa-save me-2"></i> Add Medicine
              </button>
              <p style="width: 40px;"></p>
              <button type="button" @click="toggleAddForm" class="btn btn-secondary">
                <i class="fa fa-times me-2"></i> Cancel
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Large Image Popup for Medicine Images -->
      <div v-if="showImagePopup" 
           class="image-popup-overlay"
           style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
                  background: rgba(0,0,0,0.8); z-index: 9999; 
                  display: flex; justify-content: center; align-items: center;"
           @click="hideLargeImage()">
        <div class="popup-content" style="position: relative; max-width: 90%; max-height: 90%;">
          <img :src="popupImageSrc" 
               style="max-width: 100%; max-height: 100%; border-radius: 10px; 
                      box-shadow: 0 10px 30px rgba(0,0,0,0.5);"
               alt="Large Medicine View">
          <button @click="hideLargeImage()" 
                  style="position: absolute; top: -10px; right: -10px; 
                         background: #ff4444; color: white; border: none; 
                         border-radius: 50%; width: 30px; height: 30px; 
                         font-size: 16px; cursor: pointer; font-weight: bold;"
                  title="Close">×</button>
        </div>
      </div>
    </div>
    </div>
  `
});
