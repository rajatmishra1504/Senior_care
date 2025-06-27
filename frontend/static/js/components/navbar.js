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
        const response = await fetch("/auth/logout", {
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
    <nav class="navbar navbar-expand-lg navbar-light shadow-lg fixed-top" 
         style="background: linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%); border-bottom: 3px solid #e9ecef;">
      <div class="container d-flex align-items-center justify-content-between">
        
        <!-- Left Side: Home -->
        <ul class="navbar-nav flex-row">
          <li class="nav-item">
            <router-link class="nav-link fs-5 fw-semibold px-3" 
                         style="background: linear-gradient(45deg, #28a745, #20c997); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;"
                         to="/">
              <i class="fas fa-home me-2" style="color: #28a745;"></i> Home
            </router-link>
          </li>
        </ul>

        <!-- Center: Logo & Brand -->
        <div class="position-absolute d-flex align-items-center" style="left: 50%; transform: translateX(-50%); top: 50%; transform: translate(-50%, -50%);">
          <img src="/static/logo.png" alt="Logo" width="30" height="30" class="rounded-circle">
        </div>

        <!-- Right Side: Authentication Buttons -->
        <div class="d-flex align-items-center">
          <ul class="navbar-nav flex-row">
            <li class="nav-item" v-if="!isAuthenticated">
              <router-link class="nav-link fs-5 fw-semibold px-3 btn btn-sm me-2" 
                           style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); text-decoration: none; padding: 10px 20px; min-width: 120px;"
                           to="/login">
                <i class="fas fa-sign-in-alt me-2"></i> Login
              </router-link>
            </li>
            <!-- White spacer between buttons -->
            <div style="width: 20px; height: 40px; background-color: white; border-radius: 4px; border: 0px;"></div>
            <li class="nav-item" v-if="!isAuthenticated">
              <router-link class="nav-link fs-5 fw-semibold px-3 btn btn-sm" 
                           style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); text-decoration: none; padding: 10px 20px; min-width: 120px;"
                           to="/register">
                <i class="fas fa-user-plus me-2"></i> Register
              </router-link>
            </li>
            <li class="nav-item" v-if="isAuthenticated && !isOnDashboard">
              <router-link class="nav-link fs-5 fw-semibold px-3 btn btn-sm me-2" 
                           style="background: linear-gradient(45deg, #17a2b8, #138496); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); text-decoration: none; padding: 10px 20px; min-width: 130px;"
                           :to="dashboardLink">
                <i class="fas fa-tachometer-alt me-2"></i> Dashboard
              </router-link>
            </li>
            <!-- White spacer between buttons -->
            <div v-if="isAuthenticated && !isOnDashboard" style="width: 20px; height: 40px; background-color: white; border-radius: 4px; border: 0px;"></div>
            <li class="nav-item" v-if="isAuthenticated">
              <button class="btn btn-sm fs-5 fw-semibold px-3" 
                      style="background: linear-gradient(45deg, #dc3545, #c82333); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px;"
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
