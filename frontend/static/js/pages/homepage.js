Vue.component("homepage-component", {
  data() {
    return {
      subheadline: "",
      fullText: "A one-stop solution for all the daily needs of Senior Citizens.",
      testimonials: [
        { text: "Excellent service! The caregivers were on time and did a fantastic job.", author: "Priya Sharma" },
        { text: "Easy to use and very reliable. Highly recommended.", author: "Rahul Mehta" },
        { text: "Great support. I will definitely use it again!", author: "Ananya Verma" }
      ],
      currentTestimonialIndex: 0,
      isAnimating: false
    };
  },
  mounted() {
    this.startTypewriter();  // Typewriter effect on sub-headline text
    this.startTestimonialAnimation();  // Animation on Testimonials
  },
  methods: {
    startTypewriter() {
      let i = 0;
      const interval = setInterval(() => {
        if (i < this.fullText.length) {
          this.subheadline += this.fullText.charAt(i);
          i++;
        } else {
          clearInterval(interval);
        }
      }, 50);
    },
    startTestimonialAnimation() {
      setInterval(() => {
        if (this.isAnimating) return;
        this.isAnimating = true;

        gsap.to(".testimonial-card", {
          opacity: 0,
          x: -50,
          duration: 0.5,
          ease: "power2.in",
          onComplete: () => {
            this.currentTestimonialIndex = (this.currentTestimonialIndex + 1) % this.testimonials.length;
            gsap.fromTo(
              ".testimonial-card",
              { opacity: 0, x: 50 },
              { opacity: 1, x: 0, duration: 0.5, ease: "power2.out", onComplete: () => (this.isAnimating = false) }
            );
          }
        });
      }, 4000);
    }
  },
  template: `
    <div class="video-container" style="background: linear-gradient(135deg,rgb(102, 234, 131) 0%,rgb(162, 107, 75) 100%); min-height: 100vh;">
      <div class="container mt-4 text-center">
        <!-- Hero Section -->
        <div class="jumbotron p-5 shadow-lg fade-in" style="background: linear-gradient(45deg,rgb(196, 235, 68) 0%, #f5576c 100%); border: none; border-radius: 30px; margin: 20px auto; max-width: 90%; box-shadow: 0 15px 35px rgba(0,0,0,0.1);">
          <h1 class="display-4 font-weight-bold text-white">Welcome to SAATHI</h1>
          <p class="lead text-white typewriter">{{ subheadline }}</p>
          <hr class="my-4">
          
          <div class="mt-4">
            <router-link to="/know-more" class="btn btn-lg mx-3 text-white" style="background: linear-gradient(45deg, #00b894 0%,rgb(206, 113, 0) 100%); border: none; border-radius: 30px; padding: 12px 30px; font-weight: 600; box-shadow: 0 8px 25px rgba(0,184,148,0.3); transition: all 0.3s ease;">Know More</router-link>
            <router-link to="/terms" class="btn btn-lg mx-3 text-white" style="background: linear-gradient(45deg, #e17055 0%, #fdcb6e 100%); border: none; border-radius: 30px; padding: 12px 30px; font-weight: 600; box-shadow: 0 8px 25px rgba(225,112,85,0.3); transition: all 0.3s ease;">Terms & Conditions</router-link>
          </div>
        </div>

        <!-- Testimonials Section -->
        <div class="mt-5 fade-in">
          <h3 class="text-dark mb-2">What Our Users Say</h3>
          <div class="row justify-content-center">
            <div class="col-md-6">
              <div class="card py-2 px-3 shadow-sm testimonial-card text-center" style="clip-path: ellipse(80% 60% at 50% 40%); border: none; box-shadow: 0 10px 30px rgb(42, 8, 236); background: linear-gradient(145deg,rgb(213, 223, 23) 0%,rgb(103, 119, 12) 100%); transition: all 0.3s ease;">
                <p style="color: black; font-size: 0.9rem; margin-bottom: 0.5rem;">"{{ testimonials[currentTestimonialIndex].text }}"</p>
                <h6 style="color: black; font-size: 0.8rem; margin-bottom: 0;">- {{ testimonials[currentTestimonialIndex].author }}</h6>
              </div>
            </div>
          </div>
        </div>
          
        <!-- Footer Section -->
        <div class="text-center mt-5 pb-3 text-dark">
          &copy; 2025 Saathi. All rights reserved.
        </div>
      </div>
    </div>
  `
});
