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

// Placeholder components for Know More & Terms
const KnowMore = { template: "<div class='container mt-3 text-center'><div class='bg-light p-3 rounded shadow-sm border'><h3 class='font-weight-bold text-dark'>No More :)</h3></div>" };
const Terms = { template: "<div class='container mt-3 text-center'><div class='bg-light p-3 rounded shadow-sm border'><h3 class='font-weight-bold text-dark'>Terms and Conditions</h3></div>" };

const routes = [
  { path: "/", component: HomePage },
  { path: "/login", component: LoginPage },
  { path: "/register", component: RegisterPage },
  { path: "/know-more", component: KnowMore },
  { path: "/terms", component: Terms },
  { path: "/family/dashboard", component: FamilyDashboard, meta: { requiresAuth: true } },
  { path: "/caregiver/dashboard", component: CaregiverDashboard, meta: { requiresAuth: true } },
  { path: "/senior/dashboard", component: SeniorDashboard, meta: { requiresAuth: true } },
  { path: "/senior/explore", component: ExplorePage, meta: { requiresAuth: true } },
  { path: "/senior/tutorial", component: TutorialPage, meta: { requiresAuth: true } },
  { path: "/senior/settings", component: SettingsPage, meta: { requiresAuth: true } },
  { path: "/caregiver/settings", component: SettingsPage, meta: { requiresAuth: true } },
  { path: "/senior/:id", component: SeniorProfile, meta: { requiresAuth: true } },
  { path: "/senior/:id/medicine", component: MedicineManager, meta: { requiresAuth: true } },
  { path: "/caregiver/medicine-manager/:id", component: MedicineManager, meta: { requiresAuth: true } },
  { path: "/senior/:id/call-scheduler", component: CallScheduler, meta: { requiresAuth: true } },
  { path: "/caregiver/call-scheduler/:id", component: CallScheduler, meta: { requiresAuth: true } },
  { path: "/caregiver/emergency-management/:id", component: EmergencyManagement, meta: { requiresAuth: true } },
  { path: "/caregiver/schedule-reminder/:id", component: ScheduleReminder, meta: { requiresAuth: true } },
];

const router = new VueRouter({
  mode: "history",
  routes,
});

// Navigation Guard

router.beforeEach((to, from, next) => {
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