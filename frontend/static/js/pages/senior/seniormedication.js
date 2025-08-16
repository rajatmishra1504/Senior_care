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
      fetch("http://localhost:5000/api/v1/medicines/", {
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.medicines) {
            this.medications = data.medicines;
          } else {
            this.error = data.error || "No medicines found.";
          }
          this.loading = false;
        })
        .catch((err) => {
          this.error = "Error fetching medications.";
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
      <div v-else-if="medications.length === 0" class="alert alert-info text-center">No medicines found.</div>
      <div v-else>
        <div class="row justify-content-center">
          <div v-for="(med, idx) in medications" :key="med.id" class="col-md-6 col-lg-4 mb-4">
            <div :style="'background:' + getMedicationGradient(idx) + ';color:white;box-shadow:0 2px 8px rgba(0,0,0,0.08);border-radius:14px;min-height:120px;position:relative;padding:24px 18px 18px 120px;'">
              <img :src="med.image || '/static/medicine-placeholder.png'" alt="Medicine" style="position:absolute;left:24px;top:24px;width:80px;height:80px;border-radius:10px;object-fit:cover;border:2px solid #fff;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,0.12);">
              <div><strong>{{ med.name }}</strong></div>
              <div style="font-size:0.98em;margin-top:2px;">{{ med.description }}</div>
              <div style="font-size:0.95em;margin-top:4px;"><b>Days:</b> {{ med.no_of_days || '-' }} | <b>Purpose:</b> {{ med.purpose || '-' }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
});
