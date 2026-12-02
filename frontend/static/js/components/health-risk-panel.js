/**
 * <health-risk-panel>: health-risk overview of every connected senior,
 * shown on the family and caregiver dashboards.
 * Data: GET /api/v1/health-risk/my-seniors (backend/ai/health_risk.py)
 */
Vue.component("health-risk-panel", {
  data: function () {
    return { seniors: [], loading: true, error: "", expanded: {} };
  },
  created: function () {
    this.load();
    this.timer = setInterval(this.load, 10 * 60 * 1000);
  },
  beforeDestroy: function () {
    clearInterval(this.timer);
  },
  methods: {
    async load() {
      try {
        const res = await fetch("/api/v1/health-risk/my-seniors", {
          headers: { Authorization: "Bearer " + sessionStorage.getItem("token") },
        });
        if (!res.ok) throw new Error(res.status);
        this.seniors = await res.json();
        this.error = "";
      } catch (e) {
        this.error = "Couldn't load health checks right now.";
      } finally {
        this.loading = false;
      }
    },
    levelInfo(level) {
      return {
        high: { label: "Needs attention", cls: "danger", icon: "fa-exclamation-triangle" },
        medium: { label: "Keep an eye on", cls: "warning", icon: "fa-eye" },
        low: { label: "Doing well", cls: "success", icon: "fa-check-circle" },
        insufficient_data: { label: "Learning routine", cls: "secondary", icon: "fa-hourglass-half" },
      }[level] || { label: level, cls: "secondary", icon: "fa-question" };
    },
    levelColor(level) {
      return { high: "var(--s-danger)", medium: "var(--s-warning)", low: "var(--s-success)" }[level] || "var(--s-border)";
    },
    barHeight(day) {
      return day.total ? Math.max(8, Math.round((day.done / day.total) * 40)) : 4;
    },
    barColor(day) {
      if (!day.total) return "var(--s-border)";
      const rate = day.done / day.total;
      return rate >= 0.8 ? "var(--s-success)" : rate >= 0.5 ? "#d97706" : "var(--s-danger)";
    },
    barTitle(day) {
      return day.date + ": " + (day.total ? day.done + " of " + day.total + " done" : "no reminders");
    },
    toggle(id) {
      this.$set(this.expanded, id, !this.expanded[id]);
    },
  },
  template: `
    <div class="s-page" style="padding-top: 8px; padding-bottom: 0;">
      <div class="s-card">
        <div class="mb-3">
          <h4 class="mb-1"><i class="fas fa-heartbeat text-danger mr-2"></i>Health check</h4>
          <small class="text-muted">Based on each senior's own daily routine</small>
        </div>
        <div v-if="loading" class="text-muted">Loading...</div>
        <div v-else-if="error" class="text-muted">{{ error }}</div>
        <div v-else-if="!seniors.length" class="text-muted">
          Connect with a senior to see how their routine is going.
        </div>
        <div v-for="s in seniors" :key="s.senior_id"
             class="rounded p-3 mb-3" :style="{ border: '1.5px solid var(--s-border)', borderLeft: '6px solid ' + levelColor(s.level) }">
          <div class="d-flex justify-content-between align-items-center flex-wrap">
            <h5 class="mb-1">{{ s.senior_name }}</h5>
            <span class="badge p-2" :class="'badge-' + levelInfo(s.level).cls" style="font-size: 0.95rem;">
              <i class="fas mr-1" :class="levelInfo(s.level).icon"></i>{{ levelInfo(s.level).label }}
            </span>
          </div>
          <ul class="mb-2 pl-3 mt-2">
            <li v-for="(r, i) in s.reasons" :key="i">{{ r }}</li>
          </ul>
          <div class="d-flex align-items-end" style="height: 44px; gap: 4px;"
               :aria-label="'Reminders done per day, last 14 days'">
            <div v-for="d in s.daily" :key="d.date" :title="barTitle(d)"
                 :style="{ width: '14px', height: barHeight(d) + 'px', background: barColor(d), borderRadius: '3px' }"></div>
          </div>
          <small class="text-muted">Reminders done per day, last 14 days</small>
          <div class="mt-2">
            <button class="btn btn-link p-0" @click="toggle(s.senior_id)">
              {{ expanded[s.senior_id] ? 'Hide details' : 'Show details' }}
            </button>
            <router-link :to="'/nearby-help?senior=' + s.senior_id" class="btn btn-link p-0 ml-3">
              <i class="fas fa-address-book mr-1"></i>Doctors &amp; contacts
            </router-link>
            <div v-if="expanded[s.senior_id]" class="small text-muted mt-2">
              <div v-if="s.metrics.recent_rate !== undefined">Last 3 days: {{ Math.round(s.metrics.recent_rate * 100) }}% of reminders done</div>
              <div v-if="s.metrics.baseline_rate !== undefined">Usual: {{ Math.round(s.metrics.baseline_rate * 100) }}%</div>
              <div v-if="s.metrics.recent_medicine_rate !== undefined">Medicines, last 3 days: {{ Math.round(s.metrics.recent_medicine_rate * 100) }}%</div>
              <div v-if="s.metrics.hours_since_last_done !== undefined && s.metrics.hours_since_last_done !== null">Last reminder done: {{ s.metrics.hours_since_last_done }} hours ago</div>
              <div>Risk score: {{ s.score }} / 100</div>
              <div class="mt-1">This is an automatic check of daily routines, not a medical diagnosis.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
});
