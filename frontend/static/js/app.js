// Vue 2 Initialization (C// Fetch current user ID and join their personal roomDN-based)

const socket = io("http://localhost:5000/alerts", {
  withCredentials: true,
  transports: ["websocket"]
});


fetch("/api/user/me", {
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

// Listen for emergency alerts from backend
socket.on("emergency_alert", (data) => {
  const confirmed = confirm(`Emergency from ${data.senior_name} ! Join the call?`);
  if (confirmed && data.jitsi_url) {
    window.open(data.jitsi_url, "_blank");
  }
});

new Vue({
  el: "#app",
  router,
  template: `
    <div>
      <navbar-component></navbar-component> <!-- Navbar Component -->
      <router-view></router-view> <!-- Page Content -->
    </div>
  `,
});
