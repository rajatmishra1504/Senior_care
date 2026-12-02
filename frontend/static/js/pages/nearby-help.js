/**
 * Nearby Help: one-tap emergency numbers, family contacts, an SOS that shares
 * location, and nearby hospitals / doctors / pharmacies (OpenStreetMap).
 */
Vue.component("nearby-help-page", {
  data: function () {
    return {
      numbers: [],
      contacts: [],
      tab: "hospital",
      tabs: [
        { key: "hospital", label: "Hospitals", icon: "fa-hospital" },
        { key: "doctor", label: "Doctors", icon: "fa-user-md" },
        { key: "pharmacy", label: "Pharmacies", icon: "fa-prescription-bottle-alt" },
      ],
      results: {},
      loading: false,
      error: "",
      location: null,
      locationStatus: "Finding your location...",
      sos: { busy: false, message: "", ok: false },
      role: sessionStorage.getItem("role"),
      rec: { kinds: [], kind: "hospital", city: "", data: null, loading: false, error: "" },
      my: { seniors: [], seniorId: null, contacts: [], loading: false, error: "", form: null, saving: false, formError: "" },
      contactKinds: [
        { key: "doctor", label: "Doctor", icon: "fa-user-md" },
        { key: "hospital", label: "Hospital", icon: "fa-hospital" },
        { key: "ambulance", label: "Ambulance", icon: "fa-ambulance" },
        { key: "pharmacy", label: "Pharmacy", icon: "fa-prescription-bottle-alt" },
        { key: "other", label: "Other", icon: "fa-address-book" },
      ],
    };
  },
  computed: {
    places: function () {
      var r = this.results[this.tab];
      return r ? r.places : [];
    },
  },
  async created() {
    this.loadNumbers();
    this.loadRecommendationKinds();
    this.loadMySeniors();
    if (this.role === "senior") this.loadContacts();
    this.location = await window.saathiGetLocation(8000);
    this.locationStatus = this.location
      ? "Using your current location"
      : "Location is off, so using the city in your profile";
    this.search();
  },
  methods: {
    auth() {
      return { Authorization: "Bearer " + sessionStorage.getItem("token") };
    },
    async loadNumbers() {
      try {
        const res = await fetch("/api/v1/nearby/emergency-numbers", { headers: this.auth() });
        if (res.ok) this.numbers = (await res.json()).numbers;
      } catch (e) {}
      if (!this.numbers.length) this.numbers = [{ label: "Emergency", number: "112", primary: true }];
    },
    async loadContacts() {
      try {
        const res = await fetch("/api/v1/emergency/contacts", { headers: this.auth() });
        if (res.ok) {
          const data = await res.json();
          this.contacts = (data.contacts || data || []).filter(function (c) { return c.phone; });
        }
      } catch (e) {}
    },
    selectTab(key) {
      this.tab = key;
      if (!this.results[key]) this.search();
    },
    async search() {
      const kind = this.tab;
      this.loading = true;
      this.error = "";
      const params = new URLSearchParams({ type: kind });
      if (this.location) {
        params.set("lat", this.location.lat);
        params.set("lon", this.location.lon);
      }
      try {
        const res = await fetch("/api/v1/nearby/places?" + params.toString(), { headers: this.auth() });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          this.error = data.message || "Couldn't search right now. Please try again.";
          return;
        }
        this.$set(this.results, kind, data);
        if (data.origin && data.origin.source === "city") this.locationStatus = "Near " + data.origin.label;
      } catch (e) {
        this.error = "Couldn't reach the server. Check your internet connection.";
      } finally {
        this.loading = false;
      }
    },
    // ---------------- My doctors & contacts ----------------
    kindInfo(key) {
      return this.contactKinds.find(k => k.key === key) || this.contactKinds[4];
    },
    async loadMySeniors() {
      try {
        const res = await fetch("/api/v1/saved-contacts/seniors", { headers: this.auth() });
        this.my.seniors = res.ok ? await res.json() : [];
      } catch (e) { this.my.seniors = []; }
      if (!this.my.seniors.length) return;
      const wanted = parseInt(this.$route.query.senior, 10);
      const match = this.my.seniors.find(x => x.id === wanted);
      this.my.seniorId = match ? match.id : this.my.seniors[0].id;
      this.loadMyContacts();
    },
    async loadMyContacts() {
      if (!this.my.seniorId) return;
      this.my.loading = true;
      this.my.error = "";
      try {
        const res = await fetch("/api/v1/saved-contacts?senior_id=" + this.my.seniorId, { headers: this.auth() });
        if (!res.ok) throw new Error();
        this.my.contacts = await res.json();
      } catch (e) {
        this.my.error = "Couldn't load saved contacts.";
      } finally {
        this.my.loading = false;
      }
    },
    newContact(prefill) {
      this.my.formError = "";
      this.my.form = Object.assign(
        { id: null, kind: "doctor", name: "", phone: "", alt_phone: "", address: "", notes: "", is_primary: false, lat: null, lon: null },
        prefill || {}
      );
      this.$nextTick(() => {
        const el = document.getElementById("my-contact-form");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    },
    editContact(c) {
      this.newContact(Object.assign({}, c));
    },
    savePlace(p, kind) {
      if (!this.my.seniorId) {
        alert("Connect with a senior first to save contacts for them.");
        return;
      }
      this.newContact({
        kind: kind === "pharmacy" ? "pharmacy" : (kind === "hospital" ? "hospital" : "doctor"),
        name: p.name,
        phone: p.phone || "",
        address: p.address || "",
        notes: p.speciality || "",
        lat: p.lat || null,
        lon: p.lon || null,
      });
    },
    async submitContact() {
      const f = this.my.form;
      this.my.formError = "";
      if (!f.name.trim() || !f.phone.trim()) {
        this.my.formError = "Name and phone number are needed.";
        return;
      }
      this.my.saving = true;
      try {
        const body = Object.assign({}, f, { senior_id: this.my.seniorId });
        const res = await fetch(f.id ? "/api/v1/saved-contacts/" + f.id : "/api/v1/saved-contacts", {
          method: f.id ? "PUT" : "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, this.auth()),
          body: JSON.stringify(body),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          this.my.formError = data.error || "Couldn't save. Please try again.";
          return;
        }
        this.my.form = null;
        await this.loadMyContacts();
      } catch (e) {
        this.my.formError = "Couldn't reach the server.";
      } finally {
        this.my.saving = false;
      }
    },
    async removeContact(c) {
      if (!confirm("Remove " + c.name + " from saved contacts?")) return;
      await fetch("/api/v1/saved-contacts/" + c.id, { method: "DELETE", headers: this.auth() });
      this.loadMyContacts();
    },
    async loadRecommendationKinds() {
      try {
        const res = await fetch("/api/v1/nearby/recommendation-kinds", { headers: this.auth() });
        if (res.ok) this.rec.kinds = (await res.json()).kinds;
      } catch (e) {}
    },
    async loadRecommendations() {
      this.rec.loading = true;
      this.rec.error = "";
      this.rec.data = null;
      const params = new URLSearchParams({ kind: this.rec.kind });
      if (this.rec.city.trim()) params.set("city", this.rec.city.trim());
      try {
        const res = await fetch("/api/v1/nearby/recommendations?" + params.toString(), { headers: this.auth() });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          this.rec.error = data.message || "Couldn't load recommendations. Please try again.";
          return;
        }
        this.rec.data = data;
      } catch (e) {
        this.rec.error = "Couldn't reach the server. Check your internet connection.";
      } finally {
        this.rec.loading = false;
      }
    },
    stars(rating) {
      const full = Math.round(rating || 0);
      return "★★★★★".slice(0, full) + "☆☆☆☆☆".slice(0, 5 - full);
    },
    distance(m) {
      return m < 1000 ? m + " m" : (m / 1000).toFixed(1) + " km";
    },
    tel(number) {
      return "tel:" + String(number).replace(/[^\d+]/g, "");
    },
    async sendSOS() {
      if (!confirm("Send an in-app emergency alert to your care team? This does not contact emergency services.")) return;
      this.sos = { busy: true, message: "Sending...", ok: false };
      const shareLocation = window.confirm("Include your current location?");
      const location = shareLocation ? (this.location || (window.saathiGetLocation ? await window.saathiGetLocation(6000) : null)) : null;
      try {
        const res = await fetch("/api/v1/emergency/", {
          method: "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, this.auth()),
          body: JSON.stringify(location ? { location: location } : {}),
        });
        const data = await res.json();
        if (!res.ok) throw new Error();
        const who = data.related_users_notified;
        this.sos = {
          busy: false,
          ok: Boolean(who),
          message: (who ? "In-app alerts saved for " + who + (who === 1 ? " person" : " people") : "No family or caregivers are connected yet")
            + (data.location_shared ? " with your location." : ". No location shared.") + " Receipt is not confirmed. Call local emergency services if urgent.",
          jitsi: data.jitsi_url,
        };
      } catch (e) {
        this.sos = { busy: false, ok: false, message: "Couldn't send the alert. Please call 112." };
      }
    },
  },
  template: `
    <div class="container py-4" style="max-width: 760px;">
      <h2 class="mb-1"><i class="fas fa-hands-helping text-danger mr-2"></i>Nearby help</h2>
      <p class="text-muted mb-4">Emergency numbers, your family, and hospitals near you.</p>

      <router-link to="/emergency-status" class="btn btn-outline-primary btn-lg btn-block mb-3">Check emergency alert acknowledgements</router-link>
      <!-- Emergency numbers -->
      <div class="row">
        <div v-for="n in numbers.filter(n => n.primary)" :key="n.number" class="col-6 mb-3">
          <a :href="tel(n.number)" class="btn btn-danger btn-lg btn-block py-3 flex-column h-100" style="font-size: 1.4rem;">
            <span><i class="fas fa-phone-alt mr-2"></i>{{ n.number }}</span>
            <small style="font-size: 0.85rem; font-weight: 600; line-height: 1.25;">{{ n.label }}</small>
          </a>
        </div>
      </div>

      <!-- My doctors & contacts -->
      <div class="card mb-4 border-primary">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-center flex-wrap mb-2">
            <h4 class="mb-0"><i class="fas fa-address-book text-primary mr-2"></i>My doctors &amp; contacts</h4>
            <button v-if="my.seniorId" class="btn btn-primary" @click="newContact()"><i class="fas fa-plus mr-1"></i>Add</button>
          </div>
          <div v-if="my.seniors.length > 1 || (my.seniors.length === 1 && role !== 'senior')" class="form-group mb-2">
            <label for="my-senior" class="small text-muted mb-1">Contacts for</label>
            <select id="my-senior" v-model="my.seniorId" class="form-control" @change="loadMyContacts">
              <option v-for="x in my.seniors" :key="x.id" :value="x.id">{{ x.name }}</option>
            </select>
          </div>
          <div v-if="!my.seniors.length" class="text-muted">Connect with a senior to save their doctor, hospital and ambulance.</div>
          <div v-else-if="my.loading" class="text-muted">Loading...</div>
          <div v-else-if="my.error" class="text-danger">{{ my.error }}</div>
          <div v-else-if="!my.contacts.length && !my.form" class="text-muted">
            Save the family doctor, preferred hospital and a private ambulance here, so they are one tap away in an emergency.
          </div>

          <div v-for="c in my.contacts" :key="c.id" class="border rounded p-3 mb-2">
            <div class="d-flex justify-content-between align-items-start">
              <div>
                <div class="small text-muted">
                  <i class="fas mr-1" :class="kindInfo(c.kind).icon"></i>{{ kindInfo(c.kind).label }}
                  <span v-if="c.is_primary" class="badge badge-primary ml-1">Main</span>
                </div>
                <h5 class="mb-0">{{ c.name }}</h5>
                <div v-if="c.notes" class="small text-muted">{{ c.notes }}</div>
                <div v-if="c.address" class="small text-muted">{{ c.address }}</div>
              </div>
              <div class="text-nowrap ml-2">
                <button class="btn btn-sm btn-link p-1" @click="editContact(c)" :aria-label="'Edit ' + c.name"><i class="fas fa-pen"></i></button>
                <button class="btn btn-sm btn-link text-danger p-1" @click="removeContact(c)" :aria-label="'Remove ' + c.name"><i class="fas fa-trash"></i></button>
              </div>
            </div>
            <div class="mt-2 d-flex flex-wrap" style="gap: 8px;">
              <a :href="tel(c.phone)" class="btn btn-success btn-lg"><i class="fas fa-phone mr-1"></i>Call {{ c.phone }}</a>
              <a v-if="c.alt_phone" :href="tel(c.alt_phone)" class="btn btn-outline-success btn-lg"><i class="fas fa-phone mr-1"></i>{{ c.alt_phone }}</a>
              <a v-if="c.lat && c.lon" :href="'https://www.google.com/maps/dir/?api=1&destination=' + c.lat + ',' + c.lon"
                 target="_blank" rel="noopener" class="btn btn-outline-primary btn-lg"><i class="fas fa-directions"></i></a>
            </div>
          </div>

          <!-- Add / edit form -->
          <div v-if="my.form" id="my-contact-form" class="border rounded p-3 bg-light mt-2">
            <h5 class="mb-3">{{ my.form.id ? "Edit contact" : "Add contact" }}</h5>
            <div class="form-group">
              <label for="mc-kind"><strong>Type</strong></label>
              <select id="mc-kind" v-model="my.form.kind" class="form-control form-control-lg">
                <option v-for="k in contactKinds" :key="k.key" :value="k.key">{{ k.label }}</option>
              </select>
            </div>
            <div class="form-group">
              <label for="mc-name"><strong>Name</strong></label>
              <input id="mc-name" v-model="my.form.name" class="form-control form-control-lg" placeholder="e.g. Dr. Anil Rao">
            </div>
            <div class="form-group">
              <label for="mc-phone"><strong>Phone</strong></label>
              <input id="mc-phone" v-model="my.form.phone" type="tel" class="form-control form-control-lg" placeholder="e.g. 98350 12345">
            </div>
            <div class="form-group">
              <label for="mc-alt">Second phone (optional)</label>
              <input id="mc-alt" v-model="my.form.alt_phone" type="tel" class="form-control">
            </div>
            <div class="form-group">
              <label for="mc-notes">Notes (optional)</label>
              <input id="mc-notes" v-model="my.form.notes" class="form-control" placeholder="e.g. Heart specialist, home visits">
            </div>
            <div class="form-group">
              <label for="mc-address">Address (optional)</label>
              <input id="mc-address" v-model="my.form.address" class="form-control">
            </div>
            <div class="form-check mb-3">
              <input id="mc-primary" v-model="my.form.is_primary" type="checkbox" class="form-check-input">
              <label for="mc-primary" class="form-check-label">Main {{ kindInfo(my.form.kind).label.toLowerCase() }}</label>
            </div>
            <div v-if="my.formError" class="alert alert-danger">{{ my.formError }}</div>
            <button class="btn btn-primary btn-lg mr-2" :disabled="my.saving" @click="submitContact">{{ my.saving ? "Saving..." : "Save" }}</button>
            <button class="btn btn-secondary btn-lg" :disabled="my.saving" @click="my.form = null">Cancel</button>
          </div>
        </div>
      </div>

      <!-- Other helplines -->
      <div class="d-flex flex-wrap mb-3" style="gap: 8px;">
        <a v-for="n in numbers.filter(n => !n.primary)" :key="n.number" :href="tel(n.number)"
           class="btn btn-outline-danger" :title="n.note || ''">
          {{ n.label }}: <strong>{{ n.number }}</strong>
        </a>
      </div>

      <!-- SOS with location (seniors) -->
      <div v-if="role === 'senior'" class="card mb-4 border-danger">
        <div class="card-body">
          <h5 class="card-title mb-2">Alert my family</h5>
          <button class="btn btn-warning btn-lg btn-block" :disabled="sos.busy" @click="sendSOS">
            <i class="fas fa-map-marker-alt mr-2"></i>Send SOS with my location
          </button>
          <div v-if="sos.message" class="mt-2" :class="sos.ok ? 'text-success' : 'text-danger'">
            {{ sos.message }}
            <a v-if="sos.jitsi" :href="sos.jitsi" target="_blank" rel="noopener" class="ml-1">Join video call</a>
          </div>
          <div v-if="contacts.length" class="mt-3">
            <div class="text-muted small mb-1">Call directly</div>
            <a v-for="c in contacts" :key="c.id" :href="tel(c.phone)" class="btn btn-outline-primary mr-2 mb-2">
              <i class="fas fa-phone mr-1"></i>{{ c.name }} ({{ c.role }})
            </a>
          </div>
        </div>
      </div>

      <!-- Places -->
      <div class="btn-group d-flex mb-2" role="group">
        <button v-for="t in tabs" :key="t.key" class="btn w-100"
                :class="tab === t.key ? 'btn-primary' : 'btn-outline-primary'" @click="selectTab(t.key)">
          <i class="fas mr-1" :class="t.icon"></i>{{ t.label }}
        </button>
      </div>
      <div class="small text-muted mb-3"><i class="fas fa-location-arrow mr-1"></i>{{ locationStatus }}</div>

      <div v-if="loading" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin mr-2"></i>Searching...</div>
      <div v-else-if="error" class="alert alert-warning">
        {{ error }} <button class="btn btn-link p-0 ml-1" @click="search">Try again</button>
      </div>
      <div v-else-if="results[tab] && !places.length" class="alert alert-light border">
        Nothing found within {{ distance(results[tab].radius_m) }}. In an emergency, call 108 for an ambulance.
      </div>

      <div v-for="p in places" :key="p.id" class="card mb-3">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start">
            <h5 class="card-title mb-1">{{ p.name }}</h5>
            <span class="badge badge-light border ml-2" style="font-size: 0.95rem;">{{ distance(p.distance_m) }}</span>
          </div>
          <div v-if="p.emergency" class="badge badge-danger mb-2">24x7 emergency</div>
          <div v-if="p.speciality" class="text-muted small">{{ p.speciality }}</div>
          <div v-if="p.address" class="text-muted small">{{ p.address }}</div>
          <div v-if="p.opening_hours" class="text-muted small"><i class="far fa-clock mr-1"></i>{{ p.opening_hours }}</div>
          <div class="mt-2 d-flex flex-wrap" style="gap: 8px;">
            <a v-if="p.phone" :href="tel(p.phone)" class="btn btn-success"><i class="fas fa-phone mr-1"></i>Call</a>
            <a :href="p.directions_url" target="_blank" rel="noopener" class="btn btn-outline-primary">
              <i class="fas fa-directions mr-1"></i>Directions
            </a>
            <button v-if="my.seniorId" class="btn btn-outline-secondary" @click="savePlace(p, tab)">
              <i class="far fa-bookmark mr-1"></i>Save
            </button>
          </div>
        </div>
      </div>

      <!-- Best in your city -->
      <div class="card mt-4">
        <div class="card-body">
          <h4 class="mb-1"><i class="fas fa-award text-warning mr-2"></i>Best in your city</h4>
          <p class="text-muted small mb-3">Find well-reviewed hospitals and specialists, with their contact details.</p>
          <div class="form-group mb-2">
            <label for="rec-kind" class="mb-1"><strong>Looking for</strong></label>
            <select id="rec-kind" v-model="rec.kind" class="form-control form-control-lg">
              <option v-for="k in rec.kinds" :key="k.key" :value="k.key">{{ k.label }}</option>
            </select>
          </div>
          <div class="form-group mb-3">
            <label for="rec-city" class="mb-1"><strong>City</strong></label>
            <input id="rec-city" v-model="rec.city" class="form-control form-control-lg"
                   placeholder="Your city, or type another" @keyup.enter="loadRecommendations">
          </div>
          <button class="btn btn-primary btn-lg btn-block" :disabled="rec.loading" @click="loadRecommendations">
            <i class="fas fa-search mr-2"></i>{{ rec.loading ? "Searching..." : "Show recommendations" }}
          </button>
          <div v-if="rec.error" class="alert alert-warning mt-3 mb-0">{{ rec.error }}</div>
        </div>
      </div>

      <div v-if="rec.data" class="mt-3">
        <div class="small text-muted mb-2">
          <span v-if="rec.data.rated">Ranked by Google rating and number of reviews, in {{ rec.data.city }}.</span>
          <span v-else>In {{ rec.data.city }}. Ratings aren't available, so these are listed with 24x7 emergency and reachable-by-phone places first.</span>
        </div>
        <div v-if="!rec.data.results.length" class="alert alert-light border">Nothing found. Try a nearby bigger city.</div>
        <div v-for="(p, i) in rec.data.results" :key="p.id || p.name" class="card mb-3">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-start">
              <h5 class="card-title mb-1"><span class="text-muted mr-1">{{ i + 1 }}.</span>{{ p.name }}</h5>
              <span v-if="p.open_now === true" class="badge badge-success ml-2">Open now</span>
              <span v-else-if="p.open_now === false" class="badge badge-secondary ml-2">Closed now</span>
            </div>
            <div v-if="p.rating" class="mb-1">
              <span class="text-warning" style="font-size: 1.1rem;" :aria-label="p.rating + ' stars'">{{ stars(p.rating) }}</span>
              <strong class="ml-1">{{ p.rating.toFixed(1) }}</strong>
              <span class="text-muted small">({{ p.reviews.toLocaleString() }} reviews)</span>
            </div>
            <div v-else-if="p.why" class="text-muted small mb-1">{{ p.why }}</div>
            <div v-if="p.address" class="text-muted small">{{ p.address }}</div>
            <div v-if="p.phone" class="small"><i class="fas fa-phone mr-1"></i>{{ p.phone }}</div>
            <details v-if="p.hours && p.hours.length" class="small text-muted mt-1">
              <summary>Opening hours</summary>
              <div v-for="h in p.hours" :key="h">{{ h }}</div>
            </details>
            <div class="mt-2 d-flex flex-wrap" style="gap: 8px;">
              <a v-if="p.phone" :href="tel(p.phone)" class="btn btn-success"><i class="fas fa-phone mr-1"></i>Call</a>
              <a v-if="p.website" :href="p.website" target="_blank" rel="noopener" class="btn btn-outline-secondary">
                <i class="fas fa-globe mr-1"></i>Website
              </a>
              <a v-if="p.directions_url" :href="p.directions_url" target="_blank" rel="noopener" class="btn btn-outline-primary">
                <i class="fas fa-directions mr-1"></i>Directions
              </a>
              <a v-if="p.maps_url && p.rating" :href="p.maps_url" target="_blank" rel="noopener" class="btn btn-outline-primary">
                <i class="fas fa-star mr-1"></i>Reviews
              </a>
              <button v-if="my.seniorId" class="btn btn-outline-secondary" @click="savePlace(p, rec.data.kind)">
                <i class="far fa-bookmark mr-1"></i>Save
              </button>
            </div>
          </div>
        </div>
        <p class="small text-muted">Ratings come from the public and aren't medical advice. Check with your own doctor.</p>
      </div>

      <p class="small text-muted mt-4">
        Places from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors<span v-if="rec.data && rec.data.rated"> and Google</span>.
        Phone numbers and hours may be out of date. In an emergency always call 112 or 108.
      </p>
    </div>
  `,
});
