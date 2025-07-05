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
    <div class="video-container" style="background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); min-height: 100vh;">
      <div class="container py-5 text-center">
        <!-- Hero Section -->
        <div class="jumbotron p-5 shadow fade-in" 
             style="background: rgba(255, 255, 255, 0.15); border-radius: 20px; backdrop-filter: blur(15px); border: 1px solid rgba(255, 255, 255, 0.2); box-shadow: 0 10px 30px rgba(0,0,0,0.2); max-width: 800px; margin: 0 auto;">
          <h1 class="display-4 fw-bold text-dark mb-3">Welcome to <span style="color: #f0932b;">SAATHI</span></h1>
          <p class="lead text-dark typewriter" style="font-size: 1.25rem;">{{ subheadline }}</p>
          <hr class="my-4">

          <div class="mt-4 d-flex justify-content-center gap-3">
            <router-link to="/know-more" class="btn btn-lg fw-semibold px-4"
              style="background: linear-gradient(45deg, #6a11cb, #2575fc); color: white; border: none; border-radius: 12px; box-shadow: 0 8px 25px rgba(106,17,203,0.4); transition: 0.3s;">
              Know More
            </router-link>
            <router-link to="/terms" class="btn btn-lg fw-semibold px-4"
              style="background: linear-gradient(45deg,rgb(234, 101, 105),rgb(241, 163, 141)); color: white; border: none; border-radius: 12px; box-shadow: 0 8px 25px rgba(255,154,158,0.4); transition: 0.3s;">
              Terms & Conditions
            </router-link>
          </div>
        </div>

        <!-- Testimonials Section -->
        <div class="mt-5 fade-in">
          <h3 class="text-dark mb-4 fw-semibold">What Our Users Say</h3>
          <div class="row justify-content-center">
            <div class="col-md-8">
              <div class="testimonial-card text-center p-4 shadow-sm" 
                style="background: rgba(255, 255, 255, 0.15); border-radius: 16px; backdrop-filter: blur(12px); border: 1px solid rgba(255, 255, 255, 0.2); transition: all 0.3s ease;">
                <p class="fs-6 text-dark mb-3 fw-normal">"{{ testimonials[currentTestimonialIndex].text }}"</p>
                <h6 class="text-dark fw-semibold mb-0">- {{ testimonials[currentTestimonialIndex].author }}</h6>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
});
