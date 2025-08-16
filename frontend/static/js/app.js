// Vue 2 Initialization (CDN-based)
const token = sessionStorage.getItem("token");
const socket = io("/alerts", {
  auth: {token},
  auth: {token},
  transports: ["websocket"]
});


fetch("/api/v1/user/me", {
  headers: {
    Authorization: "Bearer " + sessionStorage.getItem("token"),
  },
})
  .then((res) => res.json())
  .then((user) => {
    if (user && user.id) {
      socket.emit("join", { room: `user_${user.id}` });
    }
  })
  .catch((err) => console.error("Error getting user info:", err));

// For emergency alerts
socket.on("emergency_alert", (data) => {
  const confirmed = confirm(`Emergency from ${data.senior_name} ! Join the call?`);
  if (confirmed && data.jitsi_url) {
    window.open(data.jitsi_url, "_blank");
  }
});

// For reminders
socket.on("reminder_notification", (data) => {
  let msg;
  if (data.type === "reminder_due") {
    msg = `It's time for: ${data.title}${data.message ? (" - " + data.message) : ""}`;
  } else if (data.type === "reminder_missed") {
    msg = `Missed Reminder: ${data.title}${data.message ? (" - " + data.message) : ""}`;
  } else {
    msg = data.message;
  }


  alert(msg);
});

// Wait for window.router to be available from router.js
const app = new Vue({
  el: "#app",
  router: window.router,
  template: `
    <div>
      <navbar-component></navbar-component> <!-- Navbar Component -->
      <router-view></router-view> <!-- Page Content -->
    </div>
  `,
});
