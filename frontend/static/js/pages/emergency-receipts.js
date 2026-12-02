Vue.component("emergency-receipts-page", {
  data() { return { rows: [], before: null, busy: false, error: "" }; },
  created() { this.load(); },
  methods: {
    async api(path, method = "GET") {
      const res = await fetch("/api/v1/emergency/receipts" + path, { method, headers: { Authorization: "Bearer " + sessionStorage.getItem("token") } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to load emergency alerts.");
      return data;
    },
    async load(more = false) {
      if (this.busy) return;
      this.busy = true; this.error = "";
      try {
        const data = await this.api(more && this.before ? "?before=" + this.before : "");
        this.rows = more ? this.rows.concat(data.receipts) : data.receipts;
        this.before = data.next_before;
      } catch (e) { this.error = e.message; }
      finally { this.busy = false; }
    },
    async acknowledge(row) {
      if (this.busy || !window.confirm("Confirm you have seen this alert. This does not confirm that help has arrived.")) return;
      this.busy = true; this.error = "";
      try { await this.api("/" + row.id + "/acknowledge", "POST"); }
      catch (e) { this.error = e.message; this.busy = false; return; }
      this.busy = false; await this.load();
    },
    date(value) { return new Date(value).toLocaleString(); }
  },
  template: `
    <main class="s-page s-page-narrow">
      <h1>Emergency alert status</h1>
      <p>See whether a care-team member has explicitly acknowledged an in-app alert.</p>
      <div class="alert alert-warning" role="note">Acknowledged only means someone has seen the alert. It does not mean help is on the way. For urgent help, contact local emergency services directly.</div>
      <button class="btn btn-outline-primary btn-lg mb-3" @click="load(false)" :disabled="busy">Refresh status</button>
      <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
      <p v-if="busy" role="status">Updating...</p>
      <p v-else-if="!rows.length && !error">No recent alerts to display.</p>
      <article v-for="row in rows" :key="row.id" class="s-card p-3 mb-3">
        <h2 class="h5">{{ row.direction === 'sent' ? 'Alert to ' : 'Alert from ' }}{{ row.contact }}</h2>
        <p>{{ date(row.created_at) }}</p>
        <p>{{ row.acknowledged_at ? 'Acknowledged at ' + date(row.acknowledged_at) : 'No acknowledgement yet' }}</p>
        <button v-if="row.direction === 'received' && !row.acknowledged_at" class="btn btn-primary btn-lg btn-block" @click="acknowledge(row)" :disabled="busy">I have seen this alert</button>
      </article>
      <button v-if="before" class="btn btn-outline-primary btn-block" @click="load(true)" :disabled="busy">Load older alerts</button>
    </main>
  `
});
