Vue.component("events-page", {
  data() {
    return {
      events: [],
      appointments: [],
    };
  },
  mounted() {
    this.fetchEventsAndAppointments();
  },
  methods: {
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
    acceptEvent(eventId) {
      fetch(`/api/v1/events/accept/${eventId}`, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.message) {
            alert(data.message);
            this.fetchEventsAndAppointments();
          } else {
            alert("Error accepting event.");
          }
        })
        .catch((err) => console.error("Error accepting event:", err));
    },
  },
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 40px 0;">
      <div class="container">
        <h3 class="text-dark mb-4">Events & Appointments</h3>
        <h5>Upcoming Events</h5>
        <div v-for="event in events" :key="event.id" class="card mb-2">
          <div class="card-body">
            <h6>{{ event.title }}</h6>
            <p>{{ event.description }}</
            <p><small>{{ event.timestamp }}</small></p>
            <button class="btn btn-success" @click="acceptEvent(event.id)">Accept</button>
          </div>
        </div>
        <h5>Upcoming Appointments</h5>
        <div v-for="appt in appointments" :key="appt.id" class="card mb-2">
          <div class="card-body">
            <h6>{{ appt.title }}</h6>
            <p>{{ appt.description }}</p>
            <p><small>{{ appt.timestamp }}</small></p>
            <a v-if="appt.link" :href="appt.link" target="_blank">Join</a>
          </div>
        </div>
      </div>
    </div>
  `,
});