Vue.component("tutorial-page", {
  data() {
    return {
      message: "Welcome to the Tutorial Page!",
      tutorials: [
        { title: "Calling", description: "Learn how to make and receive calls easily." },
        { title: "Reminders", description: "Set up medication and activity reminders." },
        { title: "Events", description: "Create, view, and join events with others." },
        { title: "Messages", description: "Send and receive messages securely." },
        { title: "Voice Assist", description: "Use voice commands to interact with the app." },
        { title: "Emergency Help", description: "Know how to use the emergency button effectively." }
      ]
    };
  },
  template: `
    <div style="min-height: 100vh; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 40px 0;">
  <div class="container text-center">
    <div class="p-4 rounded shadow border-0 mb-4"
         style="background: rgba(255, 255, 255, 0.2); backdrop-filter: blur(15px); border: 1px solid rgba(255,255,255,0.3);">
      <h2 class="text-dark mb-3">{{ message }}</h2>
      <p class="text-dark">This is where you can get tutorials for different features.</p>
    </div>

    <div class="row">
      <div 
        class="col-12 col-sm-6 col-md-4 mb-4" 
        v-for="tutorial in tutorials" 
        :key="tutorial.title"
      >
        <div class="card h-100 border-0 shadow"
             style="background: rgba(255,255,255,0.25); backdrop-filter: blur(12px); border-radius: 20px;">
          <div class="card-body">
            <h5 class="card-title text-primary">{{ tutorial.title }}</h5>
            <p class="card-text text-dark">{{ tutorial.description }}</p>
            <button class="btn btn-outline-primary btn-sm rounded-pill">View Tutorial</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

  `
});
