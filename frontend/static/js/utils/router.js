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
const KnowMore = { template: "<about-page></about-page>" };
const Terms = { template: "<terms-page></terms-page>" };
const Privacy = { template: "<privacy-page></privacy-page>" };
const NotFound = {
  template: `
    <main class="s-page s-page-narrow text-center" style="padding-top: 64px;">
      <div class="s-chat-empty">
        <i class="fas fa-compass"></i>
        <strong style="font-size: 1.4rem;">Page not found</strong>
        <span>This page doesn't exist or has moved.</span>
        <router-link to="/" class="btn btn-primary mt-3">Go to Saathi home</router-link>
      </div>
    </main>`,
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
  { path: "/privacy", component: Privacy },
  { path: "/forgot-password", component: { template: "<forgot-password-page></forgot-password-page>" } },
  { path: "/reset-password", component: { template: "<reset-password-page></reset-password-page>" } },
  { path: "/about", component: KnowMore },
  { path: "/delete-account", component: { template: "<delete-account-page></delete-account-page>" } },
  { path: "/emergency-status", component: { template: "<emergency-receipts-page></emergency-receipts-page>" }, meta: { requiresAuth: true } },
  { path: "/notifications", component: { template: "<notification-settings-page></notification-settings-page>" }, meta: { requiresAuth: true } },
  { path: "/nearby-help", component: { template: "<nearby-help-page></nearby-help-page>" }, meta: { requiresAuth: true } },
  { path: "/family/dashboard", component: FamilyDashboard, meta: { requiresAuth: true } },
  { path: "/family/explore", component: FamilyExplore, meta: { requiresAuth: true } },
  { path: "/family/settings", component: { template: "<family-settings></family-settings>" }, meta: { requiresAuth: true } },
  { path: "/family/messages", component: FamilyMessages, meta: { requiresAuth: true } },
  { path: "/caregiver/dashboard", component: CaregiverDashboard, meta: { requiresAuth: true } },
  { path: "/caregiver/messages", component: CaregiverMessages, meta: { requiresAuth: true } },
  { path: "/caregiver/message-alerts", component: MessageAlerts, meta: { requiresAuth: true } },
  { path: "/senior/dashboard", component: SeniorDashboard, meta: { requiresAuth: true } },
  { path: "/senior/prescriptions", component: { template: "<prescription-notes-page></prescription-notes-page>" }, meta: { requiresAuth: true } },
  { path: "/senior/health-journal", component: { template: "<health-journal-page></health-journal-page>" }, meta: { requiresAuth: true } },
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
  
  { path: "*", component: NotFound },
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