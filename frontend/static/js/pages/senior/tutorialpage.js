Vue.component("tutorial-page", {
  data() {
    return {
      message: "Tutorials!",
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
        <!-- Header Section -->
        <div class="p-4 rounded shadow border-0 mb-4"
             style="background: white; border-radius: 20px;">
          <h2 class="text-dark mb-3 fw-bold">{{ message }}</h2>
          <p class="text-dark fw-medium">This is where you can get tutorials for different features.</p>
        </div>

        <!-- Tutorial Cards -->
        <div class="row">
          <div 
            class="col-12 col-sm-6 col-md-4 mb-4" 
            v-for="tutorial in tutorials" 
            :key="tutorial.title"
          >
            <div class="card h-100 border-0 shadow"
             style="background: white; border-radius: 20px;">
              <div class="card-body d-flex flex-column justify-content-between">
                <div>
                  <h5 class="card-title text-dark fw-semibold">{{ tutorial.title }}</h5>
                  <p class="card-text text-dark fw-normal">{{ tutorial.description }}</p>
                </div>
                <button class="btn btn-lg fw-semibold mt-3"
                        style="background: linear-gradient(45deg, #20c997, #17a085); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 12px rgba(106,17,203,0.3); transition: all 0.3s ease;"
                        onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 15px rgba(106,17,203,0.4)'"
                        onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 4px 12px rgba(106,17,203,0.3)'">
                  View Tutorial
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
});
