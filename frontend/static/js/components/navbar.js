Vue.component("navbar-component", {
  data() {
    return {
      isAuthenticated: false,
      userRole: "",
    };
  },
  mounted() {
    this.checkAuth();
  },
  methods: {
    checkAuth() {
      const token = sessionStorage.getItem("token");
      this.isAuthenticated = !!(token && token !== "undefined" && token !== "null" && token.trim() !== "");

      const role = sessionStorage.getItem("role");
      if (role) {
        this.userRole = role;
      } else {
        this.userRole = "";
      }
    },
  
    async logout() {
      
      const token = sessionStorage.getItem("token");
    
      if (!token) {
        console.warn("No token found, user already logged out.");
        this.isAuthenticated = false;
        this.userRole = "";
        this.$router.push("/");
        return;
      }
    
      try {
        const response = await fetch("/api/v1/auth/logout", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"  // Ensure JSON content type
          }
        });
    
        if (response.ok) {
          console.log("Logout successful.");
        } else {
          console.warn("Logout request failed:", response.status, await response.text());
        }
      } catch (error) {
        console.error("Logout failed", error);
      }
    
      // Make sure sessionStorage is cleared
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("role");
      this.isAuthenticated = false;
      this.userRole = "";
      this.$router.push("/");
      this.$forceUpdate();
    }, 
  },
  computed: {
    dashboardLink() {
      if (this.userRole === "family") return "/family/dashboard";
      if (this.userRole === "caregiver") return "/caregiver/dashboard";
      if (this.userRole === "senior") return "/senior/dashboard";
      return "/dashboard"; // Default fallback
    },
    isOnDashboard() {
      // Check if user is on any dashboard page
      return this.$route.path === "/family/dashboard" || 
             this.$route.path === "/caregiver/dashboard" || 
             this.$route.path === "/senior/dashboard";
    },
  },
  watch: {
    $route() {
      this.checkAuth();
    },
  },
  template: `
    <nav class="navbar navbar-expand-lg navbar-light shadow fixed-top" 
         style="background: linear-gradient(135deg, rgba(193, 224, 250, 0.9) 0%, rgba(255, 255, 255, 0.9) 100%);
       backdrop-filter: blur(10px);
       border-bottom: 1px solid rgba(0,0,0,0.05);
       box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);">
      <div class="container d-flex align-items-center justify-content-between">

        <!-- Left: Home -->
        <ul class="navbar-nav flex-row">
          <li class="nav-item">
            <router-link class="nav-link fw-semibold px-3"
                         style="background: linear-gradient(45deg, #00c6ff, #0072ff); color: white; border-radius: 12px; padding: 8px 20px; box-shadow: 0 2px 6px rgba(0,0,0,0.15);"
                         to="/">
              <i class="fas fa-home me-2"></i> Home
            </router-link>
          </li>
        </ul>

        <!-- Center: Logo -->
        <div class="position-absolute" style="left: 50%; transform: translateX(-50%);">
          <img src="/static/logo.png" alt="Logo" width="40" height="40" class="rounded-circle">
        </div>

        <!-- Right: Auth Buttons -->
        <div class="d-flex align-items-center">
          <ul class="navbar-nav flex-row">
            <li class="nav-item" v-if="!isAuthenticated">
              <router-link class="nav-link fw-semibold px-3 btn btn-sm me-2"
                           style="background: linear-gradient(45deg, #ff6a00, #ee0979); color: white; border-radius: 12px; padding: 8px 20px; box-shadow: 0 2px 6px rgba(0,0,0,0.15);"
                           to="/login">
                <i class="fas fa-sign-in-alt me-2"></i> Login
              </router-link>
            </li>
            <li class="nav-item" v-if="!isAuthenticated">
              <router-link class="nav-link fw-semibold px-3 btn btn-sm"
                           style="background: linear-gradient(45deg, #11998e, #38ef7d); color: white; border-radius: 12px; padding: 8px 20px; box-shadow: 0 2px 6px rgba(0,0,0,0.15);"
                           to="/register">
                <i class="fas fa-user-plus me-2"></i> Register
              </router-link>
            </li>
            <li class="nav-item" v-if="isAuthenticated && !isOnDashboard">
              <router-link class="nav-link fw-semibold px-3 btn btn-sm me-2"
                           style="background: linear-gradient(45deg, #0072ff, #00c6ff); color: white; border-radius: 12px; padding: 8px 20px; box-shadow: 0 2px 6px rgba(0,0,0,0.15);"
                           :to="dashboardLink">
                <i class="fas fa-tachometer-alt me-2"></i> Dashboard
              </router-link>
            </li>
            <li class="nav-item" v-if="isAuthenticated">
              <button class="btn btn-sm fw-semibold px-3"
                      style="background: linear-gradient(45deg, #ff512f, #dd2476); color: white; border-radius: 12px; padding: 8px 20px; box-shadow: 0 2px 6px rgba(0,0,0,0.15);"
                      @click="logout">
                <i class="fas fa-sign-out-alt me-2"></i> Logout
              </button>
            </li>
          </ul>
        </div>

      </div>
    </nav>
  `,
});
