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
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); display: flex; align-items: center; justify-content: center;">
      <div class="p-5 shadow text-center"
           style="background: rgba(255, 255, 255, 0.2); border-radius: 20px; backdrop-filter: blur(15px); border: 1px solid rgba(255, 255, 255, 0.3); box-shadow: 0 10px 30px rgba(0,0,0,0.2); max-width: 600px;">
        <h2 class="fw-bold text-dark mb-3">Know More :)</h2>
        <p class="text-muted">More content will be available soon.</p>
      </div>
    </div>
  `
};

// Terms and Conditions Component (Fixed Full Width)
const Terms = {
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); display: flex; align-items: center; justify-content: center;">
      <div class="p-5 shadow text-center"
           style="background: rgba(255, 255, 255, 0.2); border-radius: 20px; backdrop-filter: blur(15px); border: 1px solid rgba(255, 255, 255, 0.3); box-shadow: 0 10px 30px rgba(0,0,0,0.2); max-width: 600px;">
        <h2 class="fw-bold text-dark mb-3">Terms and Conditions</h2>
        <p class="text-muted">Please read our terms carefully before using the service.</p>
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
  { path: "/family/dashboard", component: FamilyDashboard, meta: { requiresAuth: true } },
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
  { path: "/senior/events", component: EventsPage, meta: { requiresAuth: true } },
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