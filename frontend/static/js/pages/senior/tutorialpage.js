Vue.component("tutorial-page", {
  data() {
    return {
      message: "Tutorials!",
      tutorials: [
        { 
          title: "Calling", 
          description: "Learn how to make and receive calls easily.",
          hasYouTube: false
        },
        { 
          title: "Reminders", 
          description: "Set up medication and activity reminders.",
          hasYouTube: false
        },
        { 
          title: "Events", 
          description: "Create, view, and join events with others.",
          hasYouTube: false
        },
        { 
          title: "Messages", 
          description: "Send and receive messages securely.",
          hasYouTube: false
        },
        { 
          title: "Voice Assist", 
          description: "Use voice commands to interact with the app.",
          hasYouTube: true,
          youtubeUrl: "https://drive.google.com/file/d/1-mKx1sxD5hAnBwwagEknCL1EXFNeWoCA/view?usp=sharing"
        },
        { 
          title: "Emergency Help", 
          description: "Know how to use the emergency button effectively.",
          hasYouTube: false
        }
      ]
    };
  },
  methods: {
    openVideoTutorial(url) {
      window.open(url, '_blank');
    },
    showTutorial(tutorialTitle) {
      // Add logic for other tutorials here
      alert(`Opening tutorial for: ${tutorialTitle}`);
    }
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
                
                <!-- Standard Tutorial Button -->
                <button v-if="!tutorial.hasYouTube" 
                        class="btn btn-lg fw-semibold mt-3"
                        style="background: linear-gradient(45deg, #20c997, #17a085); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 12px rgba(106,17,203,0.3); transition: all 0.3s ease;"
                        onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 15px rgba(106,17,203,0.4)'"
                        onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 4px 12px rgba(106,17,203,0.3)'"
                        @click="showTutorial(tutorial.title)">
                  View Tutorial
                </button>
                
                <!-- Voice Assistant with YouTube Button -->
                <div v-if="tutorial.hasYouTube" class="mt-3">
                  <button class="btn btn-lg fw-semibold mb-2 w-100"
                          style="background: linear-gradient(45deg, #20c997, #17a085); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 12px rgba(106,17,203,0.3); transition: all 0.3s ease;"
                          onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 15px rgba(106,17,203,0.4)'"
                          onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 4px 12px rgba(106,17,203,0.3)'"
                          @click="showTutorial(tutorial.title)">
                    View Tutorial
                  </button>
                  
                  <button class="btn btn-lg fw-semibold w-100"
                          style="background: linear-gradient(45deg, #4285f4, #1a73e8); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 12px rgba(66,133,244,0.3); transition: all 0.3s ease;"
                          onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 15px rgba(66,133,244,0.4)'"
                          onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 4px 12px rgba(66,133,244,0.3)'"
                          @click="openVideoTutorial(tutorial.youtubeUrl)">
                    <i class="fas fa-play-circle me-2"></i>Watch Video Tutorial
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
});
