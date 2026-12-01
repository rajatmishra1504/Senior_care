Vue.use(VueRouter);  // This enables VueRouter globally

const LoginPage = { template: "<loginpage-component></loginpage-component>" };
const RegisterPage = { template: "<registerpage-component></registerpage-component>" };
const HomePage = { template: "<homepage-component></homepage-component>" };
const FamilyDashboard = { template: "<family-dashboard></family-dashboard>" };
const CaregiverDashboard = { template: "<caregiver-dashboard></caregiver-dashboard>" };
const SeniorDashboard = { template: "<senior-dashboard></senior-dashboard>" };

const SeniorProfile = { template: "<senior-profile :id='$route.params.id'></senior-profile>" };
const MedicineManager = { template: "<medicine-manager :senior-id='$route.params.id'></medicine-manager>" };
const CallScheduler = { template: "<call-scheduler :senior-id='$route.params.id'></call-scheduler>" };
const EmergencyManagement = { template: "<emergency-management :emergency-id='$route.params.id'></emergency-management>" };
const ScheduleReminder = { template: "<schedule-reminder :senior-id='$route.params.id'></schedule-reminder>" };

const ExplorePage = { template: "<explore-page></explore-page>" };
const FamilyExplore = { template: "<family-explore></family-explore>" };
const TutorialPage = { template: "<tutorial-page></tutorial-page>" };
const SettingsPage = { template: "<settings-page></settings-page>" };
const CaregiverSettingsPage = { template: "<caregiver-settings-page></caregiver-settings-page>" };
const MessagesPage = { template: "<messages-page></messages-page>" };
const CaregiverMessages = { template: "<caregiver-messages></caregiver-messages>" };
const FamilyMessages = { template: "<family-messages></family-messages>" };
const EventsPage = { template: "<events-page></events-page>" };

// Know More Component (Fixed Full Width)
const KnowMore = {
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 40px 20px;">
      <div class="container" style="max-width: 1200px; margin: 0 auto;">
        <div class="row">
          <div class="col-12">
            <div class="p-5 shadow"
                 style="background: rgba(255, 255, 255, 0.95); border-radius: 20px; backdrop-filter: blur(15px); border: 1px solid rgba(255, 255, 255, 0.3); box-shadow: 0 10px 30px rgba(0,0,0,0.2);">
              
              <div class="text-center mb-5">
                <h1 class="fw-bold text-primary mb-3" style="color: #2c3e50 !important;">About SAATHI</h1>
                <p class="lead text-muted">Your Trusted Digital Companion for Senior Care</p>
              </div>

              <div class="row g-4">
                <div class="col-md-6">
                  <div class="card h-100 border-0 shadow-sm" style="background: rgba(255, 255, 255, 0.8);">
                    <div class="card-body p-4">
                      <div class="d-flex align-items-center mb-3">
                        <div class="rounded-circle bg-primary d-flex align-items-center justify-content-center me-3" style="width: 50px; height: 50px;">
                          <i class="fas fa-heart text-white"></i>
                        </div>
                        <h4 class="mb-0 text-dark">Our Mission</h4>
                      </div>
                      <p class="text-muted">SAATHI aims to enhance the quality of life for seniors by providing intelligent, user-friendly technology that promotes independence, health, and meaningful connections with family and caregivers.</p>
                    </div>
                  </div>
                </div>

                <div class="col-md-6">
                  <div class="card h-100 border-0 shadow-sm" style="background: rgba(255, 255, 255, 0.8);">
                    <div class="card-body p-4">
                      <div class="d-flex align-items-center mb-3">
                        <div class="rounded-circle bg-success d-flex align-items-center justify-content-center me-3" style="width: 50px; height: 50px;">
                          <i class="fas fa-users text-white"></i>
                        </div>
                        <h4 class="mb-0 text-dark">Who We Serve</h4>
                      </div>
                      <p class="text-muted">We serve seniors (65+), their family members, and professional caregivers, creating a connected ecosystem of care that ensures no one feels alone in their health journey.</p>
                    </div>
                  </div>
                </div>

                <div class="col-md-6">
                  <div class="card h-100 border-0 shadow-sm" style="background: rgba(255, 255, 255, 0.8);">
                    <div class="card-body p-4">
                      <div class="d-flex align-items-center mb-3">
                        <div class="rounded-circle bg-info d-flex align-items-center justify-content-center me-3" style="width: 50px; height: 50px;">
                          <i class="fas fa-robot text-white"></i>
                        </div>
                        <h4 class="mb-0 text-dark">AI-Powered Care</h4>
                      </div>
                      <p class="text-muted">Our intelligent voice assistant provides 24/7 support, medication reminders, health monitoring, and emergency assistance - all through simple voice commands.</p>
                    </div>
                  </div>
                </div>

                <div class="col-md-6">
                  <div class="card h-100 border-0 shadow-sm" style="background: rgba(255, 255, 255, 0.8);">
                    <div class="card-body p-4">
                      <div class="d-flex align-items-center mb-3">
                        <div class="rounded-circle bg-warning d-flex align-items-center justify-content-center me-3" style="width: 50px; height: 50px;">
                          <i class="fas fa-shield-alt text-white"></i>
                        </div>
                        <h4 class="mb-0 text-dark">Privacy & Security</h4>
                      </div>
                      <p class="text-muted">We prioritize your privacy with end-to-end encryption, secure data storage, and transparent data usage policies. Your health information is always protected.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div class="mt-5 p-4 rounded" style="background: rgba(52, 152, 219, 0.1); border-left: 4px solid #3498db;">
                <h4 class="text-dark mb-3">Key Features</h4>
                <div class="row">
                  <div class="col-md-6">
                    <ul class="list-unstyled">
                      <li class="mb-2"><i class="fas fa-check text-success me-2"></i> Voice-activated assistance</li>
                      <li class="mb-2"><i class="fas fa-check text-success me-2"></i> Medication reminders</li>
                      <li class="mb-2"><i class="fas fa-check text-success me-2"></i> Health monitoring</li>
                      <li class="mb-2"><i class="fas fa-check text-success me-2"></i> Emergency alerts</li>
                    </ul>
                  </div>
                  <div class="col-md-6">
                    <ul class="list-unstyled">
                      <li class="mb-2"><i class="fas fa-check text-success me-2"></i> Family connectivity</li>
                      <li class="mb-2"><i class="fas fa-check text-success me-2"></i> Caregiver coordination</li>
                      <li class="mb-2"><i class="fas fa-check text-success me-2"></i> Health education</li>
                      <li class="mb-2"><i class="fas fa-check text-success me-2"></i> 24/7 support</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div class="text-center mt-5">
                <router-link to="/" class="btn btn-primary btn-lg px-5">
                  <i class="fas fa-home me-2"></i>Back to Home
                </router-link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
};

// Terms and Conditions Component (Fixed Full Width)
const Terms = {
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 40px 20px;">
      <div class="container" style="max-width: 1000px; margin: 0 auto;">
        <div class="row">
          <div class="col-12">
            <div class="p-5 shadow"
                 style="background: rgba(255, 255, 255, 0.95); border-radius: 20px; backdrop-filter: blur(15px); border: 1px solid rgba(255, 255, 255, 0.3); box-shadow: 0 10px 30px rgba(0,0,0,0.2);">
              
              <div class="text-center mb-5">
                <h1 class="fw-bold text-primary mb-3" style="color: #2c3e50 !important;">Terms & Conditions</h1>
                <p class="text-muted">Last updated: August 17, 2025</p>
              </div>

              <div class="terms-content text-start">
                <div class="mb-4">
                  <h4 class="text-dark mb-3">1. Acceptance of Terms</h4>
                  <p class="text-muted">By accessing and using SAATHI, you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service.</p>
                </div>

                <div class="mb-4">
                  <h4 class="text-dark mb-3">2. Service Description</h4>
                  <p class="text-muted">SAATHI is a digital health companion platform designed to assist seniors, their families, and caregivers. Our services include:</p>
                  <ul class="text-muted">
                    <li>AI-powered voice assistance for health and daily life support</li>
                    <li>Medication reminder and tracking systems</li>
                    <li>Emergency alert and notification services</li>
                    <li>Health monitoring and educational resources</li>
                    <li>Family and caregiver communication tools</li>
                  </ul>
                </div>

                <div class="mb-4">
                  <h4 class="text-dark mb-3">3. User Responsibilities</h4>
                  <p class="text-muted">Users agree to:</p>
                  <ul class="text-muted">
                    <li>Provide accurate and complete health information</li>
                    <li>Use the service responsibly and not for emergency situations requiring immediate medical attention</li>
                    <li>Keep login credentials secure and confidential</li>
                    <li>Comply with all applicable laws and regulations</li>
                    <li>Respect the privacy and rights of other users</li>
                  </ul>
                </div>

                <div class="mb-4">
                  <h4 class="text-dark mb-3">4. Privacy and Data Protection</h4>
                  <p class="text-muted">We are committed to protecting your privacy:</p>
                  <ul class="text-muted">
                    <li>Personal health information is encrypted and securely stored</li>
                    <li>Data is shared only with authorized family members and caregivers as designated by you</li>
                    <li>We do not sell personal information to third parties</li>
                    <li>You have the right to access, modify, or delete your personal data</li>
                    <li>Data processing complies with applicable privacy laws and regulations</li>
                  </ul>
                </div>

                <div class="mb-4">
                  <h4 class="text-dark mb-3">5. Medical Disclaimer</h4>
                  <div class="alert alert-warning">
                    <strong>Important:</strong> SAATHI is not a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of your physician or other qualified health provider with any questions you may have regarding a medical condition. Never disregard professional medical advice or delay in seeking it because of something you have read or heard through SAATHI.
                  </div>
                </div>

                <div class="mb-4">
                  <h4 class="text-dark mb-3">6. Emergency Services</h4>
                  <p class="text-muted">While SAATHI provides emergency alert features, it should not be relied upon as the sole means of emergency communication. In case of a medical emergency, call your local emergency services (911 in the US) immediately.</p>
                </div>

                <div class="mb-4">
                  <h4 class="text-dark mb-3">7. Limitation of Liability</h4>
                  <p class="text-muted">SAATHI shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including without limitation, loss of profits, data, use, goodwill, or other intangible losses resulting from your use of the service.</p>
                </div>

                <div class="mb-4">
                  <h4 class="text-dark mb-3">8. Service Availability</h4>
                  <p class="text-muted">We strive to provide uninterrupted service but cannot guarantee 100% uptime. We reserve the right to modify, suspend, or discontinue the service with reasonable notice.</p>
                </div>

                <div class="mb-4">
                  <h4 class="text-dark mb-3">9. Updates to Terms</h4>
                  <p class="text-muted">We may update these terms from time to time. We will notify users of significant changes via email or through the platform. Continued use of the service constitutes acceptance of the updated terms.</p>
                </div>

                <div class="mb-4">
                  <h4 class="text-dark mb-3">10. Contact Information</h4>
                  <p class="text-muted">For questions about these Terms & Conditions, please contact us at:</p>
                  <ul class="text-muted list-unstyled">
                    <li><strong>Email:</strong> support@saathi.health</li>
                    <li><strong>Phone:</strong> 1-800-SAATHI (1-800-722-8441)</li>
                    <li><strong>Address:</strong> SAATHI Health Solutions, 123 Digital Care Lane, Tech City, TC 12345</li>
                  </ul>
                </div>
              </div>

              <div class="text-center mt-5 pt-4 border-top">
                <router-link to="/" class="btn btn-primary btn-lg px-5 me-3">
                  <i class="fas fa-home me-2"></i>Back to Home
                </router-link>
                <router-link to="/know-more" class="btn btn-outline-primary btn-lg px-4">
                  <i class="fas fa-info-circle me-2"></i>Know More
                </router-link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
};

const SeniorMedication = { template: "<senior-medication></senior-medication>" };
const DailyActivities = { template: "<daily-activities></daily-activities>" };
const MessageAlerts = { template: "<message-alerts></message-alerts>" };

const AlertsPage = { template: "<alerts-page></alerts-page>" };
const routes = [
  { path: "/", component: HomePage },
  { path: "/login", component: LoginPage },
  { path: "/register", component: RegisterPage },
  { path: "/know-more", component: KnowMore },
  { path: "/terms", component: Terms },
  { path: "/delete-account", component: { template: "<delete-account-page></delete-account-page>" } },
  { path: "/nearby-help", component: { template: "<nearby-help-page></nearby-help-page>" }, meta: { requiresAuth: true } },
  { path: "/family/dashboard", component: FamilyDashboard, meta: { requiresAuth: true } },
  { path: "/family/explore", component: FamilyExplore, meta: { requiresAuth: true } },
  { path: "/family/settings", component: { template: "<family-settings></family-settings>" }, meta: { requiresAuth: true } },
  { path: "/family/messages", component: FamilyMessages, meta: { requiresAuth: true } },
  { path: "/caregiver/dashboard", component: CaregiverDashboard, meta: { requiresAuth: true } },
  { path: "/caregiver/messages", component: CaregiverMessages, meta: { requiresAuth: true } },
  { path: "/caregiver/message-alerts", component: MessageAlerts, meta: { requiresAuth: true } },
  { path: "/senior/dashboard", component: SeniorDashboard, meta: { requiresAuth: true } },
  { path: "/senior/explore", component: ExplorePage, meta: { requiresAuth: true } },
  { path: "/senior/tutorial", component: TutorialPage, meta: { requiresAuth: true } },
  { path: "/senior/settings", component: SettingsPage, meta: { requiresAuth: true } },
  { path: "/senior/alerts", component: AlertsPage, meta: { requiresAuth: true } },
  { path: "/senior/messages", component: MessagesPage, meta: { requiresAuth: true } },
  { path: "/messages", component: MessagesPage, meta: { requiresAuth: true } },
  { path: "/events", component: EventsPage, meta: { requiresAuth: true } },
  { path: "/daily-activities", component: DailyActivities, meta: { requiresAuth: true } },
  { path: "/caregiver/settings", component: CaregiverSettingsPage, meta: { requiresAuth: true } },
  { path: "/senior/:id", component: SeniorProfile, meta: { requiresAuth: true } },
  { path: "/senior/:id/medicine", component: MedicineManager, meta: { requiresAuth: true } },
  { path: "/senior/:id/medications", component: SeniorMedication, meta: { requiresAuth: true } },
  { path: "/caregiver/medicine-manager/:id", component: MedicineManager, meta: { requiresAuth: true } },
  { path: "/senior/:id/call-scheduler", component: CallScheduler, meta: { requiresAuth: true } },
  { path: "/caregiver/call-scheduler/:id", component: CallScheduler, meta: { requiresAuth: true } },
  { path: "/caregiver/emergency-management/:id", component: EmergencyManagement, meta: { requiresAuth: true } },
  { path: "/caregiver/schedule-reminder/:id", component: ScheduleReminder, meta: { requiresAuth: true } },
  { path: "/daily-activities", component: DailyActivities, meta: { requiresAuth: true } },
  
];

window.router = new VueRouter({
  mode: "history",
  routes,
});

// Navigation Guard

window.router.beforeEach((to, from, next) => {
  const token = sessionStorage.getItem("token");
  const userRole = sessionStorage.getItem("role");  

  if (to.path === "/login" && token) {
    if (userRole === "family") next("/family/dashboard");
    else if (userRole === "caregiver") next("/caregiver/dashboard");
    else if (userRole === "senior") next("/senior/dashboard");
    else next("/"); // Fallback in case role is missing
  } else if (to.meta.requiresAuth && !token) {
    next("/login");
  } else {
    next();
  }
});