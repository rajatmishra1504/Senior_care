Vue.component("senior-medication", {
  data() {
    return {
      medications: [],
      loading: true,
      error: null
    };
  },
  mounted() {
    this.fetchMedications();
    // Apply global display settings
    if (window.DisplaySettings) {
      window.DisplaySettings.applySettings();
    }
  },
  methods: {
    fetchMedications() {
      fetch("/api/v1/medicines/", {  // Fixed: Use relative URL, not hardcoded localhost
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          console.log('Medications API response:', data); // Debug log
          if (data.medicines && data.medicines.length > 0) {
            this.medications = data.medicines;
            console.log('Loaded medications:', this.medications);
          } else {
            console.log('No medications found in API response');
            this.error = "No medications found. Add some medications to see them here.";
          }
          this.loading = false;
        })
        .catch((err) => {
          console.error('Error fetching medications:', err);
          this.error = "Error fetching medications. Please try again.";
          this.loading = false;
        });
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
    }
  },
  template: `
    <div class="container py-4">
      <h2 class="mb-4 text-center">My Medications</h2>
      <div v-if="loading" class="text-center my-5">
        <i class="fa fa-spinner fa-spin fa-2x"></i> Loading medicines...
      </div>
      <div v-else-if="error" class="alert alert-danger text-center">{{ error }}</div>
      <div v-else-if="medications.length === 0" class="text-center py-5">
        <div class="mb-4">
          <i class="fa fa-pills fa-3x text-muted mb-3"></i>
          <h4 class="text-muted">No medications found</h4>
          <p class="text-muted">You haven't added any medications yet. Contact your caregiver to add medications for you.</p>
        </div>
        <div class="alert alert-info mx-auto" style="max-width: 500px;">
          <i class="fa fa-info-circle me-2"></i>
          <strong>Note:</strong> Your caregiver can add medications for you from their dashboard. 
          Once added, they will appear here with all the details.
        </div>
      </div>
      <div v-else>
        <div class="row justify-content-center">
          <div v-for="(med, idx) in medications" :key="med.id" class="col-md-6 col-lg-4 mb-4">
            <div class="card h-100" :style="'background:' + getMedicationGradient(idx) + '; color: white; border: none; border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.15); overflow: hidden;'">
              <div class="card-body p-0">
                <!-- Fixed Layout: Image and content side by side with proper spacing -->
                <div class="d-flex align-items-start p-3">
                  <!-- Medicine Image -->
                  <div class="flex-shrink-0 me-3">
                    <img :src="med.image || '/static/images/medicine-placeholder.png'" 
                         alt="Medicine" 
                         style="width: 70px; height: 70px; border-radius: 12px; object-fit: cover; border: 3px solid rgba(255,255,255,0.3); background: rgba(255,255,255,0.9);">
                  </div>
                  
                  <!-- Medicine Details -->
                  <div class="flex-grow-1" style="min-width: 0;">
                    <h5 class="card-title mb-1" style="font-weight: 600; font-size: 1.1rem; line-height: 1.3;">
                      {{ med.name || 'Unnamed Medicine' }}
                    </h5>
                    <p class="card-text mb-2" style="font-size: 0.9rem; opacity: 0.9; line-height: 1.4;">
                      {{ med.description || 'No description available' }}
                    </p>
                    <div class="d-flex flex-wrap gap-2" style="font-size: 0.85rem;">
                      <span class="badge bg-light text-dark px-2 py-1" style="border-radius: 8px;">
                        <i class="fa fa-calendar-day me-1"></i>{{ med.no_of_days || 'N/A' }} days
                      </span>
                      <span class="badge bg-light text-dark px-2 py-1" style="border-radius: 8px;">
                        <i class="fa fa-pills me-1"></i>{{ med.purpose || 'General' }}
                      </span>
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
