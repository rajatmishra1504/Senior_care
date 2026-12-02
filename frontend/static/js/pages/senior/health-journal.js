Vue.component("health-journal-page", {
  data() {
    return {
      kinds: [
        { id: "blood_pressure", label: "Blood pressure", units: ["mmHg"] },
        { id: "pulse", label: "Heart rate", units: ["bpm"] },
        { id: "oxygen", label: "Blood oxygen (SpO₂)", units: ["%"] },
        { id: "glucose", label: "Blood glucose", units: ["mg/dL", "mmol/L"] },
        { id: "weight", label: "Weight", units: ["kg"] },
        { id: "temperature", label: "Temperature", units: ["°C", "°F"] }
      ],
      kind: "blood_pressure", unit: "mmHg", value: "", secondary: "",
      readings: [], nextBefore: null, loading: false, saving: false, error: "", status: ""
    };
  },
  computed: {
    selectedKind() { return this.kinds.find(k => k.id === this.kind); }
  },
  created() { this.load(); },
  methods: {
    changeKind() {
      this.unit = this.selectedKind.units[0];
      this.value = "";
      this.secondary = "";
    },
    async api(suffix, options) {
      const res = await fetch("/api/v1/health-journal" + suffix, Object.assign({}, options, {
        headers: { Authorization: "Bearer " + sessionStorage.getItem("token"), "Content-Type": "application/json" }
      }));
      const data = res.status === 204 ? null : await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data && data.error) || "Could not complete the request. Try again.");
      return data;
    },
    async load(more = false) {
      if (this.loading) return;
      this.loading = true;
      this.error = "";
      try {
        const data = await this.api(more && this.nextBefore ? "?before=" + this.nextBefore : "");
        this.readings = more ? this.readings.concat(data.readings) : data.readings;
        this.nextBefore = data.next_before;
      } catch (e) { this.error = e.message; }
      finally { this.loading = false; }
    },
    async save() {
      if (this.saving || this.loading) return;
      this.saving = true;
      this.error = "";
      this.status = "";
      try {
        const payload = { kind: this.kind, unit: this.unit, value: Number(this.value) };
        if (this.kind === "blood_pressure") payload.secondary_value = Number(this.secondary);
        await this.api("", { method: "POST", body: JSON.stringify(payload) });
        this.value = "";
        this.secondary = "";
        this.status = "Measurement saved.";
        await this.load();
      } catch (e) { this.error = e.message; }
      finally { this.saving = false; }
    },
    async remove(id) {
      if (this.saving || this.loading || !window.confirm("Delete this measurement permanently?")) return;
      this.saving = true;
      this.error = "";
      this.status = "";
      try {
        await this.api("/" + id, { method: "DELETE" });
        this.status = "Measurement deleted.";
        await this.load();
      } catch (e) { this.error = e.message; }
      finally { this.saving = false; }
    },
    label(kind) { const k = this.kinds.find(item => item.id === kind); return k ? k.label : kind; },
    dateLabel(value) { return new Date(value).toLocaleString(); }
  },
  template: `
    <main class="s-page s-page-narrow">
      <router-link to="/senior/dashboard" class="btn btn-outline-primary mb-3">Back to dashboard</router-link>
      <h1>My health journal</h1>
      <p>Keep a record of measurements from your own devices or healthcare visits. Entries are private to your account.</p>
      <div class="alert alert-info" role="note">This journal is not monitored by a clinician and does not diagnose or interpret readings. Do not change treatment based on this journal. If you feel seriously unwell, seek urgent medical help.</div>
      <section class="s-card mb-4 p-3">
        <h2 class="h4">Record a measurement</h2>
        <form @submit.prevent="save">
          <div class="form-group">
            <label for="hj-kind">Measurement</label>
            <select id="hj-kind" v-model="kind" @change="changeKind" class="form-control form-control-lg">
              <option v-for="k in kinds" :key="k.id" :value="k.id">{{ k.label }}</option>
            </select>
          </div>
          <div class="form-group">
            <label for="hj-unit">Unit</label>
            <select id="hj-unit" v-model="unit" class="form-control form-control-lg">
              <option v-for="u in selectedKind.units" :key="u">{{ u }}</option>
            </select>
          </div>
          <div class="form-group">
            <label for="hj-value">{{ kind === 'blood_pressure' ? 'Systolic (top number)' : 'Reading' }}</label>
            <input id="hj-value" type="number" inputmode="decimal" step="any" v-model="value" required class="form-control form-control-lg">
          </div>
          <div v-if="kind === 'blood_pressure'" class="form-group">
            <label for="hj-secondary">Diastolic (bottom number)</label>
            <input id="hj-secondary" type="number" inputmode="decimal" step="any" v-model="secondary" required class="form-control form-control-lg">
          </div>
          <button type="submit" class="btn btn-primary btn-lg btn-block" :disabled="saving || loading">{{ saving ? 'Saving...' : 'Save measurement' }}</button>
        </form>
      </section>
      <p v-if="status" role="status" class="alert alert-success">{{ status }}</p>
      <div v-if="error" role="alert" class="alert alert-danger">{{ error }} <button @click="load(false)" :disabled="loading || saving" class="btn btn-outline-primary">Refresh history</button></div>
      <section>
        <h2 class="h4">Measurement history</h2>
        <p v-if="loading" role="status">Loading readings...</p>
        <p v-else-if="!readings.length && !error">No readings yet.</p>
        <article v-for="row in readings" :key="row.id" class="s-card p-3 mb-2">
          <strong>{{ label(row.kind) }}</strong>
          <p class="h4 mb-1">{{ row.value }}<span v-if="row.secondary_value !== null"> / {{ row.secondary_value }}</span> {{ row.unit }}</p>
          <p class="text-muted">{{ dateLabel(row.recorded_at) }}</p>
          <button class="btn btn-outline-danger" @click="remove(row.id)" :disabled="saving || loading">Delete reading</button>
        </article>
        <button v-if="nextBefore" class="btn btn-outline-primary btn-lg btn-block" @click="load(true)" :disabled="loading || saving">Load older readings</button>
      </section>
    </main>
  `
});
