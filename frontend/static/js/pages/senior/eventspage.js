Vue.component("events-page", {
  data() {
    return {
      events: [],
      acceptedEvents: [],
      appointments: [],
      showAddEventForm: false,
      showAddAppointmentForm: false,
      addingEvent: false,
      addingAppointment: false,
      newEvent: {
        title: "",
        description: "",
        timestamp: "",
        location: "",
        city: "",
      },
      newAppointment: {
        title: "",
        description: "",
        timestamp: "",
        location: "",
        city: "",
        participants: [], // selected user IDs
      },
      participantOptions: [], // {id, username, ...} displayed in multi-select
      userRole: null, // 'senior' or 'caregiver'
    };
  },
  async mounted() {
    await this.loadUserRole();
    await this.fetchParticipantOptions();
    await this.refreshAllData();
  },
  methods: {
    async loadUserRole() {
      // Fetch the logged in user's info and role
      try {
        const res = await fetch("/api/v1/user/me", {
          headers: { Authorization: "Bearer " + sessionStorage.getItem("token") }
        });
        const data = await res.json();
        this.userRole = (data.role || "").toLowerCase();
      } catch { this.userRole = null; }
    },
    async fetchParticipantOptions() {
      // Fetch participants, i.e. related caregivers or seniors depending on role
      try {
        const res = await fetch("/api/v1/appointments/participants", {
          headers: { Authorization: "Bearer " + sessionStorage.getItem("token") }
        });
        const data = await res.json();
        if (this.userRole === "senior" && data.caregivers) {
          this.participantOptions = data.caregivers;
        }
        if (this.userRole === "caregiver" && data.seniors) {
          this.participantOptions = data.seniors;
        }
        // Fallback: accept any users array
        if (data.users) {
          this.participantOptions = data.users;
        }
      } catch (err) {
        console.error("Error fetching participant options:", err);
        this.participantOptions = [];
      }
    },
    async refreshAllData() {
      try {
        // Fetch accepted events
        const acceptedRes = await fetch("/api/v1/events/accepted", {
          headers: { Authorization: "Bearer " + sessionStorage.getItem("token") }
        });
        const acceptedData = await acceptedRes.json();
        this.acceptedEvents = acceptedData["accepted events"] || [];
        const acceptedIds = new Set(this.acceptedEvents.map(e => e.id));

        // Fetch all events and appointments in parallel
        const [eventsRes, apptsRes] = await Promise.all([
          fetch("/api/v1/events/", {
            headers: { Authorization: "Bearer " + sessionStorage.getItem("token") }
          }),
          fetch("/api/v1/appointments/", {
            headers: { Authorization: "Bearer " + sessionStorage.getItem("token") }
          }),
        ]);
        const eventsData = await eventsRes.json();
        const apptsData = await apptsRes.json();

        this.events = (eventsData.events || []).filter(e => !acceptedIds.has(e.id));
        this.appointments = apptsData.upcoming_appointments || [];
      } catch (err) {
        console.error("Error loading schedule data:", err);
        this.events = [];
        this.acceptedEvents = [];
        this.appointments = [];
      }
    },
    addEvent() {
      if (!this.newEvent.title || !this.newEvent.timestamp || !this.newEvent.location) {
        alert("Please fill in all required fields for event.");
        return;
      }
      this.addingEvent = true;
      let ts = this.newEvent.timestamp;
      if (ts.length === 16) ts += ":00";
      const payload = { ...this.newEvent, timestamp: ts };
      fetch("/api/v1/events/add", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + sessionStorage.getItem("token") },
        body: JSON.stringify(payload),
      })
        .then(res => res.json())
        .then(data => {
          if (data.message) {
            alert(data.message);
            this.newEvent = { title: "", description: "", timestamp: "", location: "", city: "" };
            this.showAddEventForm = false;
            this.refreshAllData();
          } else {
            alert("Failed to add event.");
          }
          this.addingEvent = false;
        })
        .catch(err => {
          console.error("Error adding event:", err);
          alert("Error adding event.");
          this.addingEvent = false;
        });
    },
    addAppointment() {
      if (
        !this.newAppointment.title ||
        !this.newAppointment.timestamp ||
        !this.newAppointment.location ||
        this.newAppointment.participants.length === 0
      ) {
        alert("Please fill in all required fields for appointment, including participants.");
        return;
      }
      this.addingAppointment = true;
      let ts = this.newAppointment.timestamp;
      if (ts.length === 16) ts += ":00";
      const payload = {
        ...this.newAppointment,
        timestamp: ts,
      };
      fetch("/api/v1/appointments/add", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + sessionStorage.getItem("token") },
        body: JSON.stringify(payload),
      })
        .then(res => res.json())
        .then(data => {
          if (data.message) {
            alert(data.message);
            this.newAppointment = { title: "", description: "", timestamp: "", location: "", city: "", participants: [] };
            this.showAddAppointmentForm = false;
            this.refreshAllData();
          } else {
            alert("Failed to add appointment.");
          }
          this.addingAppointment = false;
        })
        .catch(err => {
          console.error("Error adding appointment:", err);
          alert("Error adding appointment.");
          this.addingAppointment = false;
        });
    },
    toggleAddEventForm() {
      this.showAddEventForm = !this.showAddEventForm;
      if (this.showAddEventForm) this.showAddAppointmentForm = false;
    },
    toggleAddAppointmentForm() {
      this.showAddAppointmentForm = !this.showAddAppointmentForm;
      if (this.showAddAppointmentForm) this.showAddEventForm = false;
    },
    formatDateTime(iso) {
      if (!iso) return "";
      const d = new Date(iso);
      return d.toLocaleString(undefined, { year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit" });
    },
    getParticipantNames(participantIds) {
      // Helper to get usernames from IDs
      return this.participantOptions
        .filter(u => participantIds.includes(u.id))
        .map(u => u.username)
        .join(", ");
    }
  },
  template: `
  <div class="container py-5">
    <h2>Schedule</h2>
    <div class="mb-3">
      <button class="btn btn-primary me-2" @click="toggleAddEventForm">
        {{ showAddEventForm ? "Cancel Add Event" : "Add New Event" }}
      </button>
      <button class="btn btn-secondary" @click="toggleAddAppointmentForm">
        {{ showAddAppointmentForm ? "Cancel Add Appointment" : "Add New Appointment" }}
      </button>
    </div>
    
    <div v-if="showAddEventForm" class="card p-4 mb-4">
      <h4>Add Event</h4>
      <div class="mb-2"><label>Title</label><input v-model="newEvent.title" class="form-control" /></div>
      <div class="mb-2"><label>Description (optional)</label><textarea v-model="newEvent.description" class="form-control"></textarea></div>
      <div class="mb-2"><label>Date & Time</label><input v-model="newEvent.timestamp" type="datetime-local" class="form-control" /></div>
      <div class="mb-2">
        <label>Location</label>
        <select v-model="newEvent.location" class="form-control">
          <option disabled value="">Select Location</option>
          <option value="virtual">Virtual</option>
          <option value="physical">Physical</option>
        </select>
      </div>
      <div class="mb-2"><label>City</label><input v-model="newEvent.city" class="form-control" /></div>
      <button class="btn btn-success" :disabled="addingEvent" @click="addEvent">Add Event</button>
    </div>
    
    <div v-if="showAddAppointmentForm" class="card p-4 mb-4">
      <h4>Add Appointment</h4>
      <div class="mb-2"><label>Title</label><input v-model="newAppointment.title" class="form-control" /></div>
      <div class="mb-2"><label>Description (optional)</label><textarea v-model="newAppointment.description" class="form-control"></textarea></div>
      <div class="mb-2"><label>Date & Time</label><input v-model="newAppointment.timestamp" type="datetime-local" class="form-control" /></div>
      <div class="mb-2">
        <label>Location</label>
        <select v-model="newAppointment.location" class="form-control">
          <option disabled value="">Select Location</option>
          <option value="virtual">Virtual</option>
          <option value="physical">Physical</option>
        </select>
      </div>
      <div class="mb-2"><label>City</label><input v-model="newAppointment.city" class="form-control" /></div>
      <div class="mb-2">
        <label>Participants</label>
        <select multiple v-model="newAppointment.participants" class="form-control">
          <option v-for="option in participantOptions" :key="option.id" :value="option.id">
            {{ option.username }}
          </option>
        </select>
        <small class="form-text text-muted">
          Hold Ctrl (Windows) or Command (Mac) to select multiple
        </small>
      </div>
      <button class="btn btn-success" :disabled="addingAppointment" @click="addAppointment">Add Appointment</button>
    </div>
    
    <h3>Accepted Events</h3>
    <div v-if="acceptedEvents.length === 0" class="alert alert-info">No accepted events.</div>
    <div v-for="event in acceptedEvents" :key="event.id" class="card mb-3">
      <div class="card-body">
        <h5>{{ event.title }}</h5>
        <p v-if="event.description">{{ event.description }}</p>
        <p><small>{{ formatDateTime(event.timestamp || event.date + 'T' + event.time) }}</small></p>
        <p v-if="event.location">Location: {{ event.location }}</p>
        <a v-if="event.link" :href="event.link" target="_blank" class="btn btn-info btn-sm">Join Meeting</a>
      </div>
    </div>
    
    <h3>Upcoming Events</h3>
    <div v-if="events.length === 0" class="alert alert-info">No upcoming events.</div>
    <div v-for="event in events" :key="event.id" class="card mb-3">
      <div class="card-body">
        <h5>{{ event.title }}</h5>
        <p v-if="event.description">{{ event.description }}</p>
        <p><small>{{ formatDateTime(event.timestamp) }}</small></p>
        <p v-if="event.location">Location: {{ event.location }}</p>
        <a v-if="event.link" :href="event.link" target="_blank" class="btn btn-info btn-sm">Join Meeting</a>
        <button class="btn btn-success ms-2" @click="addAppointment(event.id)">Accept</button>
      </div>
    </div>
    
    <h3>Upcoming Appointments</h3>
    <div v-if="appointments.length === 0" class="alert alert-info">No upcoming appointments.</div>
    <div v-for="appt in appointments" :key="appt.id" class="card mb-3">
      <div class="card-body">
        <h5>{{ appt.title }}</h5>
        <p v-if="appt.description">{{ appt.description }}</p>
        <p><small>{{ formatDateTime(appt.timestamp) }}</small></p>
        <p v-if="appt.location">Location: {{ appt.location }}</p>
        <div v-if="appt.participants && appt.participants.length">
          <strong>Participants:</strong> {{ appt.participants.map(u => u.username || u).join(", ") }}
        </div>
        <a v-if="appt.link" :href="appt.link" target="_blank" class="btn btn-info btn-sm">Join Meeting</a>
      </div>
    </div>
  </div>
  `,
});
