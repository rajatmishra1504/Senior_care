/**
 * About, Privacy Policy and Terms pages.
 * Operator name and contact details come from /api/v1/app-info (environment
 * variables), so nothing here is invented. Keep these texts in line with what
 * the app actually does.
 */
window.SaathiAppInfoMixin = {
  data: function () {
    return { info: { app_name: "Saathi", operator_name: "", operator_address: "", support_email: "", support_phone: "", grievance_officer: "", policy_updated: "", configured: false } };
  },
  created: function () {
    var self = this;
    fetch("/api/v1/app-info").then(function (r) { return r.json(); }).then(function (d) { self.info = d; }).catch(function () {});
  },
  computed: {
    operator: function () { return this.info.operator_name || "the operator of this app"; },
  },
};

var SAATHI_CONTACT_BLOCK = `
  <div class="s-card mt-3">
    <template v-if="info.configured">
      <p class="mb-1"><strong>{{ info.operator_name }}</strong></p>
      <p v-if="info.operator_address" class="mb-1">{{ info.operator_address }}</p>
      <p class="mb-1">Email: <a :href="'mailto:' + info.support_email">{{ info.support_email }}</a></p>
      <p v-if="info.support_phone" class="mb-1">Phone: <a :href="'tel:' + info.support_phone">{{ info.support_phone }}</a></p>
      <p v-if="info.grievance_officer" class="mb-0">Grievance Officer: {{ info.grievance_officer }} (reachable at the email above; we acknowledge complaints within 24 hours and resolve them within 15 days)</p>
    </template>
    <p v-else class="mb-0 text-muted">Contact details have not been set up for this copy of the app yet.</p>
  </div>
`;

Vue.component("about-page", {
  mixins: [window.SaathiAppInfoMixin],
  template: `
    <main class="s-page s-page-narrow">
      <div class="s-eyebrow">About</div>
      <h1 class="mt-1">{{ info.app_name }} helps older adults live independently, with family close by.</h1>
      <p class="mt-3">Saathi means "companion" in Hindi. The app brings together the things that matter most
        day to day: remembering medicines, getting help quickly, and staying in touch with the people who care.</p>

      <h2 class="s-section-title">What it does</h2>
      <div class="s-grid s-grid-2">
        <div class="s-card"><strong>Reminders</strong><p class="mb-0 small">For medicines, activities and appointments. Caregivers are told when one is missed.</p></div>
        <div class="s-card"><strong>Voice assistant</strong><p class="mb-0 small">Speak in Hindi or English to set reminders, ask about medicines or find help.</p></div>
        <div class="s-card"><strong>Emergency help</strong><p class="mb-0 small">One tap alerts family and caregivers with your location. Emergency numbers and nearby hospitals are always one screen away.</p></div>
        <div class="s-card"><strong>Health check for family</strong><p class="mb-0 small">Family see when a senior's routine changes, such as missed medicines, so they can check in early.</p></div>
      </div>

      <h2 class="s-section-title">What it is not</h2>
      <p>{{ info.app_name }} is not a medical service and does not replace doctors or emergency services.
        Its health check looks at daily routines; it cannot diagnose anything. In an emergency, call 112 (or 108 for an ambulance in India).</p>

      <h2 class="s-section-title">Your data</h2>
      <p>Your information is shared only with the family members and caregivers you connect with. You can delete your account and data at any time.
        Read the <router-link to="/privacy">privacy policy</router-link> and the <router-link to="/terms">terms</router-link>.</p>

      <h2 class="s-section-title">Contact</h2>
      ${SAATHI_CONTACT_BLOCK}
    </main>
  `,
});

Vue.component("privacy-page", {
  mixins: [window.SaathiAppInfoMixin],
  template: `
    <main class="s-page s-page-narrow s-legal">
      <div class="s-eyebrow">Privacy policy</div>
      <h1 class="mt-1">How {{ info.app_name }} handles your information</h1>
      <p class="text-muted">Last updated: {{ info.policy_updated }}</p>
      <p>This policy explains what {{ operator }} ("we") collects when you use {{ info.app_name }}, why, who it is shared with, and the choices you have.
        It applies to the website and the Android app.</p>

      <h2>1. What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> name, email, phone number, password (stored only as a secure hash), account type (senior, family member or caregiver), and optionally date of birth, city, state, country and a profile photo. New photos and optional medicine images are stored outside public static files and served via short-lived links; anyone who obtains a link may access the image until it expires.</li>
        <li><strong>Health and care information</strong> you or your connected caregivers enter: reminders, medicines, appointments and events, whether each reminder was done or missed and when, and the health-check results calculated from this. Optional health journal entries contain measurements you record yourself; they are private to your senior account and are not sent to the AI assistant. Optional prescription notes are private to your senior account; images you choose to scan are processed on the Saathi server using local OCR, not sent to AI providers. Temporary scan files are removed after processing. If you enable Android notifications, Firebase Cloud Messaging receives a device token and generic update notification text, not the contents of health records or messages. Emergency alert acknowledgement records show whether a connected recipient explicitly confirmed seeing an alert; they do not confirm emergency assistance. Optional wellness check-ins are sent to your connected care team only when you confirm sharing.</li>
        <li><strong>Messages</strong> you send to family members and caregivers, and alerts the app sends.</li>
        <li><strong>Voice assistant:</strong> your recordings are sent for transcription and then deleted from our server. We keep the text of what you said and the assistant's replies so you can see your conversation history.</li>
        <li><strong>Location</strong>, only when you use a feature that needs it: finding nearby hospitals, sending an emergency alert or SOS, and local weather. We do not track your location in the background and do not keep a location history. When you send an emergency alert, a map link to where you are is included in the message to your family and caregivers.</li>
        <li><strong>Saved contacts:</strong> doctors, hospitals, ambulance services and pharmacies you or your family save, with their phone numbers.</li>
        <li><strong>Technical data:</strong> login tokens, optional Android notification registration tokens and basic server logs needed to run and secure the service.</li>
      </ul>

      <h2>2. Why we use it</h2>
      <ul>
        <li>To provide the app: reminders, messages, video calls, the voice assistant and emergency alerts.</li>
        <li>To alert your connected family and caregivers when you ask for help, when a reminder is missed, or when your routine changes in a way that may need attention.</li>
        <li>To find hospitals, doctors and pharmacies near you.</li>
        <li>To keep the service secure and working.</li>
      </ul>
      <p>We do not sell your information and do not use it for advertising.</p>

      <h2>3. Who can see it</h2>
      <ul>
        <li><strong>People you connect with:</strong> family members and caregivers you accept can see your reminders, medicines, health-check results, saved contacts and the messages you exchange with them.</li>
        <li><strong>Service providers</strong> that process data for us to make features work:
          <ul>
            <li>AssemblyAI: turns voice recordings into text.</li>
            <li>OpenRouter and the AI model it connects to: understands requests to the voice assistant (receives the text of your request, your name, today's reminders and your medicine names).</li>
            <li>OpenStreetMap services (Overpass, Nominatim) and, if enabled, Google Places: find places near you (receive an approximate location or your city).</li>
            <li>Open-Meteo and BigDataCloud: local weather and place name (receive your location when you open the weather card).</li>
            <li>Jitsi Meet: video calls.</li>
            <li>Our hosting and email providers.</li>
          </ul>
        </li>
        <li><strong>Authorities</strong>, only if the law requires it.</li>
      </ul>

      <h2>4. How long we keep it</h2>
      <p>We keep your information while your account exists. When you delete your account, we delete your profile, messages, voice-assistant history, reminders, medicines, reminder history, health-check results, personal health journal entries, prescription notes, emergency acknowledgement records and saved contacts. Reminders or medicines a caregiver created for another senior stay with that senior. Backups are overwritten in the normal course of operation.</p>

      <h2>5. Security</h2>
      <p>Information is sent over encrypted connections (HTTPS), passwords are stored as secure hashes, and only you and the people you connect with can access your care information. No system is perfectly secure; please use a strong password and keep your phone locked.</p>

      <h2>6. Your choices and rights</h2>
      <ul>
        <li>See and correct your details in Settings.</li>
        <li>Turn off location for the app in your phone's settings; the app will use your city instead where it can.</li>
        <li>Remove a family member or caregiver connection.</li>
        <li><strong>Delete your account</strong> in Settings, or at <router-link to="/delete-account">the account deletion page</router-link>, without needing the app.</li>
        <li>Contact us to ask about your information or make a complaint. If you are in India, you have rights under the Digital Personal Data Protection Act, 2023, including to withdraw consent and to nominate someone to act for you.</li>
      </ul>

      <h2>7. Children</h2>
      <p>{{ info.app_name }} is meant for adults. Please don't create an account for anyone under 18.</p>

      <h2>8. Changes</h2>
      <p>If we change this policy, we will update the date above and, for important changes, tell you in the app.</p>

      <h2>9. Contact and grievances</h2>
      ${SAATHI_CONTACT_BLOCK}
    </main>
  `,
});

Vue.component("terms-page", {
  mixins: [window.SaathiAppInfoMixin],
  template: `
    <main class="s-page s-page-narrow s-legal">
      <div class="s-eyebrow">Terms of use</div>
      <h1 class="mt-1">Terms for using {{ info.app_name }}</h1>
      <p class="text-muted">Last updated: {{ info.policy_updated }}</p>
      <p>These terms are an agreement between you and {{ operator }}. By creating an account you agree to them and to the <router-link to="/privacy">privacy policy</router-link>.</p>

      <div class="alert alert-warning">
        <strong>{{ info.app_name }} is not a medical or emergency service.</strong> It doesn't give medical advice or diagnoses, and alerts can be delayed or fail
        (for example without internet). In an emergency, always call 112, or 108 for an ambulance in India.
      </div>

      <h2>1. Your account</h2>
      <ul>
        <li>You must be 18 or older and give accurate details.</li>
        <li>Keep your password private. You are responsible for activity on your account.</li>
        <li>Family members and caregivers should only connect with seniors who agree to it, and only use what they see to help that senior.</li>
      </ul>

      <h2>2. Health information and features</h2>
      <ul>
        <li>Reminders, the voice assistant and the health check are aids, not guarantees. Always follow your doctor's advice about medicines.</li>
        <li>The voice assistant uses AI and can make mistakes. Check important details such as reminder times.</li>
        <li>Hospital, doctor and pharmacy listings, phone numbers and ratings come from third parties and may be out of date or wrong.</li>
      </ul>

      <h2>3. Acceptable use</h2>
      <p>Don't use {{ info.app_name }} to harass anyone, to access someone else's information without permission, to send false emergency alerts, or to break the law. We may suspend accounts that do.</p>

      <h2>4. Third-party services</h2>
      <p>Some features rely on other services (listed in the privacy policy), such as video calls and maps. Their own terms apply to them.</p>

      <h2>5. Availability</h2>
      <p>We work to keep the service running but can't promise it will always be available or free of errors. We may change or stop features, and will give notice of significant changes where we can.</p>

      <h2>6. Liability</h2>
      <p>To the extent the law allows, {{ operator }} is not liable for indirect losses or for harm resulting from relying on the app instead of professional medical or emergency help. Nothing in these terms limits rights you have under consumer protection law.</p>

      <h2>7. Ending your account</h2>
      <p>You can delete your account at any time in Settings or on the <router-link to="/delete-account">account deletion page</router-link>.</p>

      <h2>8. Law</h2>
      <p>These terms are governed by the laws of India.</p>

      <h2>9. Contact</h2>
      ${SAATHI_CONTACT_BLOCK}
    </main>
  `,
});
