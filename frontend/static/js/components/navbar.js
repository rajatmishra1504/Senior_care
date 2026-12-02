/**
 * App bar (all screens) + bottom tab bar (phones, when logged in).
 * Tabs depend on the user's role. Styles: /static/css/saathi.css
 */
Vue.component("navbar-component", {
  data() {
    return {
      isAuthenticated: false,
      userRole: "",
      theme: null,
    };
  },
  mounted() {
    this.checkAuth();
    try { this.theme = localStorage.getItem("saathi_theme"); } catch (e) {}
    this.applyTheme();
  },
  methods: {
    checkAuth() {
      const token = sessionStorage.getItem("token");
      this.isAuthenticated = !!(token && token !== "undefined" && token !== "null" && token.trim() !== "");
      this.userRole = sessionStorage.getItem("role") || "";
      document.body.classList.toggle("has-tabbar", this.isAuthenticated && this.tabs.length > 0);
    },
    isActive(tab) {
      const path = this.$route.path;
      if (tab.match) return tab.match.some((p) => path === p || path.startsWith(p + "/"));
      return path === tab.to;
    },
    toggleTheme() {
      const dark = document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);
      this.theme = dark ? "light" : "dark";
      try { localStorage.setItem("saathi_theme", this.theme); } catch (e) {}
      this.applyTheme();
    },
    applyTheme() {
      if (this.theme) document.documentElement.setAttribute("data-theme", this.theme);
      if (window.DisplaySettings) window.DisplaySettings.applySettings(); // accent colour depends on theme
    },
    async logout() {
      if (window.SaathiNotifications && window.SaathiNotifications.enabled()) {
        try { await window.SaathiNotifications.disable(); } catch (e) { window.alert(e.message); }
      }
      const refresh = localStorage.getItem("refresh_token");
      if (refresh) {
        try {
          await fetch("/api/v1/auth/logout-refresh", { method: "POST", headers: { Authorization: `Bearer ${refresh}` } });
        } catch (e) { console.warn("Could not revoke refresh token while offline"); }
      }
      const token = sessionStorage.getItem("token");
      if (token) {
        try {
          await fetch("/api/v1/auth/logout", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          });
        } catch (error) {
          console.error("Logout failed", error);
        }
      }
      sessionStorage.removeItem("token"); // also clears the saved login (auth-persist.js)
      sessionStorage.removeItem("role");
      this.isAuthenticated = false;
      this.userRole = "";
      document.body.classList.remove("has-tabbar");
      this.$router.push("/");
    },
  },
  computed: {
    dashboardLink() {
      if (this.userRole === "family") return "/family/dashboard";
      if (this.userRole === "caregiver") return "/caregiver/dashboard";
      if (this.userRole === "senior") return "/senior/dashboard";
      return "/";
    },
    tabs() {
      const home = { label: "Home", icon: "fa-house", to: this.dashboardLink };
      const help = { label: "Help", icon: "fa-kit-medical", to: "/nearby-help", sos: true };
      if (this.userRole === "senior") {
        return [
          home,
          { label: "Assistant", icon: "fa-microphone", href: "/voice-assistant" },
          help,
          { label: "Messages", icon: "fa-comment-dots", to: "/messages", match: ["/messages", "/senior/messages"] },
          { label: "Settings", icon: "fa-gear", to: "/senior/settings" },
        ];
      }
      if (this.userRole === "family") {
        return [
          home,
          { label: "Explore", icon: "fa-compass", to: "/family/explore" },
          help,
          { label: "Messages", icon: "fa-comment-dots", to: "/family/messages" },
          { label: "Settings", icon: "fa-gear", to: "/family/settings" },
        ];
      }
      if (this.userRole === "caregiver") {
        return [
          home,
          { label: "Alerts", icon: "fa-bell", to: "/caregiver/message-alerts" },
          help,
          { label: "Messages", icon: "fa-comment-dots", to: "/caregiver/messages" },
          { label: "Settings", icon: "fa-gear", to: "/caregiver/settings" },
        ];
      }
      return [];
    },
  },
  watch: {
    $route() {
      this.checkAuth();
    },
  },
  template: `
    <div>
      <header class="s-appbar">
        <div class="s-appbar-inner">
          <router-link :to="isAuthenticated ? dashboardLink : '/'" class="s-brand" aria-label="Saathi home">
            <img src="/static/logo.png" alt="">
            <span>Saathi</span>
          </router-link>

          <nav v-if="isAuthenticated" class="s-appbar-links" aria-label="Main">
            <template v-for="t in tabs">
              <a v-if="t.href" :key="t.label" :href="t.href"><i class="fas" :class="t.icon"></i>{{ t.label }}</a>
              <router-link v-else :key="t.label" :to="t.to" :class="{ 's-active': isActive(t) }">
                <i class="fas" :class="t.icon"></i>{{ t.label }}
              </router-link>
            </template>
          </nav>

          <div class="s-appbar-actions">
            <router-link v-if="isAuthenticated" to="/notifications" class="s-icon-btn" aria-label="Device notifications" title="Device notifications"><i class="fas fa-bell"></i></router-link>
            <button class="s-icon-btn" @click="toggleTheme" aria-label="Switch light or dark mode" title="Light / dark mode">
              <i class="fas fa-circle-half-stroke"></i>
            </button>
            <template v-if="!isAuthenticated">
              <router-link to="/login" class="btn btn-outline-secondary btn-sm">Log in</router-link>
              <router-link to="/register" class="btn btn-primary btn-sm">Sign up</router-link>
            </template>
            <button v-else class="s-icon-btn" @click="logout" aria-label="Log out" title="Log out">
              <i class="fas fa-arrow-right-from-bracket"></i>
            </button>
          </div>
        </div>
      </header>

      <nav v-if="isAuthenticated && tabs.length" class="s-tabbar" aria-label="Main">
        <template v-for="t in tabs">
          <a v-if="t.href" :key="t.label" :href="t.href" class="s-tab">
            <i class="fas" :class="t.icon"></i><span>{{ t.label }}</span>
          </a>
          <router-link v-else :key="t.label" :to="t.to" class="s-tab"
                       :class="{ 's-active': isActive(t), 's-tab-sos': t.sos }">
            <i class="fas" :class="t.icon"></i><span>{{ t.label }}</span>
          </router-link>
        </template>
      </nav>
    </div>
  `,
});
