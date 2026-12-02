Vue.component("prescription-notes-page", {
  data() {
    return { image: null, consent: false, reviewed: false, title: "", text: "", notes: [], nextBefore: null,
      busy: false, loading: false, error: "", status: "" };
  },
  created() { this.load(); },
  methods: {
    async api(suffix, options = {}) {
      const headers = { Authorization: "Bearer " + sessionStorage.getItem("token") };
      if (!(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
      const res = await fetch("/api/v1/prescriptions" + suffix, Object.assign({}, options, { headers }));
      const data = res.status === 204 ? null : await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data && data.error) || "Could not complete request. Try again.");
      return data;
    },
    selectPhoto(event) { this.image = event.target.files[0] || null; this.consent = false; },
    async scan() {
      if (this.busy || !this.image || !this.consent) return;
      this.busy = true; this.error = ""; this.status = ""; this.reviewed = false;
      try {
        const form = new FormData();
        form.append("image", this.image); form.append("consent", "true");
        const data = await this.api("/scan", { method: "POST", body: form });
        this.text = data.draft;
        this.image = null; this.consent = false; this.$refs.photo.value = "";
        this.status = "Text extracted. Compare every word and number against your original prescription.";
      } catch (e) { this.error = e.message; }
      finally { this.busy = false; }
    },
    async load(more = false) {
      if (this.loading) return;
      this.loading = true;
      try {
        const data = await this.api(more && this.nextBefore ? "?before=" + this.nextBefore : "");
        this.notes = more ? this.notes.concat(data.notes) : data.notes;
        this.nextBefore = data.next_before;
      } catch (e) { this.error = e.message; }
      finally { this.loading = false; }
    },
    async save() {
      if (this.busy || this.loading || !this.reviewed) return;
      this.busy = true; this.error = ""; this.status = "";
      try {
        await this.api("", { method: "POST", body: JSON.stringify({ title: this.title, text: this.text, reviewed: true }) });
        this.title = ""; this.text = ""; this.reviewed = false; this.status = "Private note saved.";
        await this.load();
      } catch (e) { this.error = e.message; }
      finally { this.busy = false; }
    },
    async remove(id) {
      if (this.busy || !window.confirm("Permanently delete this prescription note?")) return;
      this.busy = true; this.error = "";
      try { await this.api("/" + id, { method: "DELETE" }); this.status = "Note deleted."; await this.load(); }
      catch (e) { this.error = e.message; }
      finally { this.busy = false; }
    }
  },
  template: `
    <main class="s-page s-page-narrow">
      <router-link to="/senior/dashboard" class="btn btn-outline-primary mb-3">Back to dashboard</router-link>
      <h1>Prescription notes</h1>
      <p>Keep private notes from your clinician's prescription. Type them or scan a photo to create an editable draft.</p>
      <div class="alert alert-warning" role="note">Scans can misread handwriting, medicine names and doses. Verify the entire draft against the original with your pharmacist or clinician if unsure. Never use scan text alone to decide what medicine to take. No reminders are created automatically.</div>
      <section class="s-card p-3 mb-3">
        <h2 class="h4">Scan a photo (optional)</h2>
        <label for="rx-photo">JPEG or PNG, up to 5 MB</label>
        <input id="rx-photo" ref="photo" type="file" accept="image/jpeg,image/png" @change="selectPhoto" class="form-control-file" :disabled="busy">
        <div class="form-check my-3"><input id="rx-consent" type="checkbox" class="form-check-input" v-model="consent"><label for="rx-consent" class="form-check-label">Process this image on the Saathi server to extract text.</label></div>
        <button @click="scan" class="btn btn-outline-primary btn-lg btn-block" :disabled="!image || !consent || busy">{{ busy ? "Processing..." : "Extract text" }}</button>
      </section>
      <section class="s-card p-3 mb-3">
        <h2 class="h4">Review or type your note</h2>
        <form @submit.prevent="save">
          <label for="rx-title">Title</label>
          <input id="rx-title" class="form-control form-control-lg mb-3" v-model="title" maxlength="120" required :disabled="busy">
          <label for="rx-text">Prescription text</label>
          <textarea id="rx-text" rows="8" class="form-control mb-3" v-model="text" @input="reviewed = false" maxlength="12000" required :disabled="busy"></textarea>
          <div class="form-check mb-3"><input id="rx-reviewed" type="checkbox" class="form-check-input" v-model="reviewed"><label for="rx-reviewed" class="form-check-label">I have checked the text against my original prescription.</label></div>
          <button type="submit" class="btn btn-primary btn-lg btn-block" :disabled="!reviewed || busy || loading">Save private note</button>
        </form>
      </section>
      <p v-if="status" class="alert alert-info" role="status">{{ status }}</p>
      <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
      <h2 class="h4">Saved notes</h2>
      <p v-if="loading" role="status">Loading notes...</p>
      <p v-else-if="!notes.length && !error">No notes saved yet.</p>
      <article v-for="note in notes" :key="note.id" class="s-card p-3 mb-3">
        <h3 class="h5">{{ note.title }}</h3>
        <p class="text-muted">{{ new Date(note.created_at).toLocaleString() }}</p>
        <p style="white-space: pre-wrap; overflow-wrap: anywhere">{{ note.text }}</p>
        <button @click="remove(note.id)" class="btn btn-outline-danger" :disabled="busy || loading">Delete note</button>
      </article>
      <button v-if="nextBefore" @click="load(true)" class="btn btn-outline-primary btn-lg btn-block" :disabled="loading || busy">Load older notes</button>
    </main>
  `
});
