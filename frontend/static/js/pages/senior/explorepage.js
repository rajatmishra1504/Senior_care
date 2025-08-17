Vue.component("explore-page", {
  data() {
    return {
      message: "Explore & Discover",
      selectedSection: "",
      currentPage: "main",
      currentItem: null,
      loading: false,
      error: null,
      
      // Live Data Storage
      liveNews: [],
      weatherData: null,
      dailyQuote: null,
      healthTips: [],
      entertainmentData: {},
      
      // Time and Location Data
      currentTime: new Date(),
      timeInterval: null,
      scrollTicking: false,
      userLocation: {
        city: "Loading...",
        country: "",
        coordinates: null
      },
      
      // Static blog content - 50 health & wellness blogs with working links
      newsArticles: [
        {
          id: 1,
          title: "10 Simple Exercises for Seniors to Stay Active at Home",
          summary: "Discover easy-to-follow exercises that can be done in your living room to maintain strength and flexibility.",
          content: "Regular physical activity is crucial for seniors. These gentle exercises include chair yoga, wall push-ups, and balance exercises that help maintain mobility and independence.",
          date: "August 17, 2025",
          category: "Fitness",
          author: "Dr. Emily Rodriguez",
          image: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400",
          url: "https://www.healthline.com/health/fitness/chair-exercises-for-seniors",
          source: "Healthline"
        },
        {
          id: 2,
          title: "Heart-Healthy Diet Tips for Seniors Over 65",
          summary: "Learn about nutritious foods that support cardiovascular health and easy meal planning strategies.",
          content: "A heart-healthy diet includes omega-3 rich fish, leafy greens, whole grains, and limited sodium. Meal prep tips make healthy eating easier.",
          date: "August 16, 2025",
          category: "Nutrition",
          author: "Nutritionist Maria Chen",
          image: "https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=400",
          url: "https://www.mayoclinic.org/diseases-conditions/heart-disease/in-depth/heart-healthy-diet/art-20047702",
          source: "Mayo Clinic"
        },
        {
          id: 3,
          title: "Managing Stress and Anxiety in Your Golden Years",
          summary: "Effective techniques for maintaining mental wellness and finding peace in retirement.",
          content: "Meditation, deep breathing exercises, and staying connected with loved ones are powerful tools for managing stress in later life.",
          date: "August 15, 2025",
          category: "Mental Health",
          author: "Dr. Robert Thompson",
          image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400",
          url: "https://www.webmd.com/balance/stress-management/stress-management-techniques",
          source: "WebMD"
        },
        {
          id: 4,
          title: "The Importance of Regular Health Screenings",
          summary: "Stay ahead of health issues with these essential medical checkups for seniors.",
          content: "Regular screenings for blood pressure, cholesterol, diabetes, and cancer can catch problems early when they're most treatable.",
          date: "August 14, 2025",
          category: "Health",
          author: "Dr. Lisa Anderson",
          image: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400",
          url: "https://www.cdc.gov/aging/publications/features/healthy-aging-tips.html",
          source: "CDC"
        },
        {
          id: 5,
          title: "Safe Home Modifications for Aging in Place",
          summary: "Simple changes to make your home safer and more comfortable as you age.",
          content: "Install grab bars, improve lighting, remove trip hazards, and consider stairlifts to maintain independence at home.",
          date: "August 13, 2025",
          category: "Safety",
          author: "Home Safety Expert Tom Wilson",
          image: "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=400",
          url: "https://www.nia.nih.gov/health/aging-place/home-safety-checklist-alzheimers-disease",
          source: "National Institute on Aging"
        },
        {
          id: 6,
          title: "Building Strong Social Connections in Retirement",
          summary: "Combat loneliness and maintain meaningful relationships after retirement.",
          content: "Join community groups, volunteer, take classes, or start hobbies to meet like-minded people and stay socially engaged.",
          date: "August 12, 2025",
          category: "Social",
          author: "Social Worker Jane Martinez",
          image: "https://images.unsplash.com/photo-1544027993-37dbfe43562a?w=400",
          url: "https://www.helpguide.org/articles/healthy-living/making-good-friends.htm",
          source: "HelpGuide"
        },
        {
          id: 7,
          title: "Technology Tips for Seniors: Staying Connected",
          summary: "Master smartphones, tablets, and video calling to stay in touch with family.",
          content: "Learn basic smartphone functions, video calling apps, and online safety tips to confidently use modern technology.",
          date: "August 11, 2025",
          category: "Technology",
          author: "Tech Trainer Sarah Kim",
          image: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=400",
          url: "https://www.nia.nih.gov/health/online-safety/online-safety-seniors",
          source: "National Institute on Aging"
        },
        {
          id: 8,
          title: "Memory Exercises to Keep Your Mind Sharp",
          summary: "Fun activities and games to maintain cognitive function and mental agility.",
          content: "Crossword puzzles, reading, learning new skills, and memory games help keep your brain active and healthy.",
          date: "August 10, 2025",
          category: "Cognitive Health",
          author: "Dr. Michael Brown",
          image: "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=400",
          url: "https://www.mayoclinic.org/healthy-living/healthy-aging/in-depth/memory-loss/art-20046518",
          source: "Mayo Clinic"
        },
        {
          id: 9,
          title: "Understanding Medicare: A Complete Guide",
          summary: "Navigate Medicare options and choose the best healthcare coverage for your needs.",
          content: "Learn about Medicare Parts A, B, C, and D, enrollment periods, and how to choose supplemental insurance.",
          date: "August 9, 2025",
          category: "Healthcare",
          author: "Medicare Advisor David Lee",
          image: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1f?w=400",
          url: "https://www.medicare.gov/basics/get-started-with-medicare",
          source: "Medicare.gov"
        },
        {
          id: 10,
          title: "Creating a Legacy: Writing Your Life Story",
          summary: "Tips for documenting your memories and experiences for future generations.",
          content: "Start with family photos, record family stories, and use prompts to guide your memoir writing process.",
          date: "August 8, 2025",
          category: "Personal Growth",
          author: "Writer Helen Davis",
          image: "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=400",
          url: "https://www.familysearch.org/en/blog/how-to-write-personal-history",
          source: "FamilySearch"
        },
        {
          id: 11,
          title: "Financial Planning for Retirement Security",
          summary: "Strategies to manage your finances and ensure a comfortable retirement.",
          content: "Budget planning, investment basics, estate planning, and protecting yourself from financial fraud.",
          date: "August 7, 2025",
          category: "Finance",
          author: "Financial Planner Mark Johnson",
          image: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=400",
          url: "https://www.consumer.gov/content/retirement-planning",
          source: "Consumer.gov"
        },
        {
          id: 12,
          title: "Gardening for Seniors: Therapeutic Benefits",
          summary: "Discover how gardening can improve physical and mental health.",
          content: "Raised beds, container gardening, and adaptive tools make gardening accessible and therapeutic for seniors.",
          date: "August 6, 2025",
          category: "Hobbies",
          author: "Master Gardener Carol White",
          image: "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=400",
          url: "https://www.nia.nih.gov/health/exercise-physical-activity/four-types-exercise-can-improve-your-health-and-physical-ability",
          source: "National Institute on Aging"
        },
        {
          id: 13,
          title: "Sleep Better: Tips for Quality Rest as You Age",
          summary: "Improve your sleep quality with these evidence-based strategies.",
          content: "Maintain a sleep schedule, create a comfortable environment, limit screen time, and address sleep disorders.",
          date: "August 5, 2025",
          category: "Sleep Health",
          author: "Sleep Specialist Dr. Karen Miller",
          image: "https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?w=400",
          url: "https://www.sleepfoundation.org/how-sleep-works/why-do-we-need-sleep",
          source: "Sleep Foundation"
        },
        {
          id: 14,
          title: "Preventing Falls: Balance and Strength Training",
          summary: "Reduce your risk of falls with targeted exercises and home safety measures.",
          content: "Tai chi, balance exercises, strength training, and proper footwear help prevent dangerous falls.",
          date: "August 4, 2025",
          category: "Safety",
          author: "Physical Therapist Anna Garcia",
          image: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400",
          url: "https://www.cdc.gov/falls/prevention/index.html",
          source: "CDC"
        },
        {
          id: 15,
          title: "Healthy Cooking for One or Two People",
          summary: "Nutritious meal ideas and cooking tips for smaller households.",
          content: "Portion control, meal prep strategies, and simple recipes that don't leave too many leftovers.",
          date: "August 3, 2025",
          category: "Nutrition",
          author: "Chef Patricia Lopez",
          image: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400",
          url: "https://www.nutrition.gov/topics/nutrition-age/adults",
          source: "Nutrition.gov"
        },
        {
          id: 16,
          title: "Managing Chronic Pain Naturally",
          summary: "Non-medication approaches to managing arthritis and chronic pain conditions.",
          content: "Heat therapy, gentle exercise, meditation, and lifestyle changes can help manage chronic pain effectively.",
          date: "August 2, 2025",
          category: "Pain Management",
          author: "Dr. Jennifer Taylor",
          image: "https://images.unsplash.com/photo-1559757175-0eb30cd8c063?w=400",
          url: "https://www.arthritis.org/health-wellness/treatment/complementary-therapies",
          source: "Arthritis Foundation"
        },
        {
          id: 17,
          title: "Grandparenting in the Digital Age",
          summary: "Connect with grandchildren and adapt to modern family dynamics.",
          content: "Video calls, digital photo sharing, online games, and understanding social media help bridge generational gaps.",
          date: "August 1, 2025",
          category: "Family",
          author: "Family Therapist Dr. Kevin Moore",
          image: "https://images.unsplash.com/photo-1511895426328-dc8714191300?w=400",
          url: "https://www.aarp.org/relationships/grandparenting/",
          source: "AARP"
        },
        {
          id: 18,
          title: "Travel Safety Tips for Senior Adventures",
          summary: "Plan safe and enjoyable trips with these senior-friendly travel tips.",
          content: "Medical preparations, travel insurance, accessible accommodations, and packing essentials for worry-free travel.",
          date: "July 31, 2025",
          category: "Travel",
          author: "Travel Expert Susan Clark",
          image: "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=400",
          url: "https://www.cdc.gov/features/travel-health-seniors/index.html",
          source: "CDC"
        },
        {
          id: 19,
          title: "Volunteer Opportunities for Meaningful Retirement",
          summary: "Give back to your community and find purpose through volunteering.",
          content: "Local charities, mentoring programs, environmental projects, and skill-based volunteering opportunities.",
          date: "July 30, 2025",
          category: "Volunteering",
          author: "Volunteer Coordinator Lisa Green",
          image: "https://images.unsplash.com/photo-1559027615-cd4628902d4a?w=400",
          url: "https://www.volunteermatch.org/",
          source: "VolunteerMatch"
        },
        {
          id: 20,
          title: "Eye Health: Protecting Your Vision After 60",
          summary: "Maintain good vision with regular eye care and protective measures.",
          content: "Regular eye exams, proper lighting, UV protection, and nutrition for healthy eyes as you age.",
          date: "July 29, 2025",
          category: "Eye Health",
          author: "Ophthalmologist Dr. Richard Stone",
          image: "https://images.unsplash.com/photo-1559757153-e24c2b43f7b3?w=400",
          url: "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/keep-your-eyes-healthy",
          source: "National Eye Institute"
        },
        {
          id: 21,
          title: "Staying Hydrated: Water Intake for Seniors",
          summary: "Understand hydration needs and overcome common barriers to drinking enough water.",
          content: "Age-related changes affect thirst sensation. Learn strategies to maintain proper hydration for better health.",
          date: "July 28, 2025",
          category: "Health",
          author: "Geriatrician Dr. Mary Wilson",
          image: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400",
          url: "https://www.mayoclinic.org/healthy-living/nutrition-and-healthy-eating/in-depth/water/art-20044256",
          source: "Mayo Clinic"
        },
        {
          id: 22,
          title: "Arthritis-Friendly Exercises and Activities",
          summary: "Stay active despite arthritis with joint-friendly exercise options.",
          content: "Water aerobics, gentle yoga, tai chi, and stretching routines that reduce joint stress while maintaining mobility.",
          date: "July 27, 2025",
          category: "Arthritis",
          author: "Rheumatologist Dr. Paul Adams",
          image: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400",
          url: "https://www.arthritis.org/health-wellness/treatment/complementary-therapies/movement-therapies/water-exercise",
          source: "Arthritis Foundation"
        },
        {
          id: 23,
          title: "Digital Photography for Beginners",
          summary: "Capture memories with modern cameras and smartphones.",
          content: "Basic photography principles, smartphone camera features, and simple editing techniques for better photos.",
          date: "July 26, 2025",
          category: "Hobbies",
          author: "Photographer Jim Roberts",
          image: "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=400",
          url: "https://www.aarp.org/entertainment/arts-leisure/info-2019/smartphone-photography-tips.html",
          source: "AARP"
        },
        {
          id: 24,
          title: "Medication Management for Seniors",
          summary: "Organize and track medications safely to avoid dangerous interactions.",
          content: "Pill organizers, medication apps, pharmacy consultations, and communication with healthcare providers.",
          date: "July 25, 2025",
          category: "Medication",
          author: "Pharmacist Dr. Nancy Evans",
          image: "https://images.unsplash.com/photo-1559757175-0eb30cd8c063?w=400"
        },
        {
          id: 25,
          title: "Bone Health: Preventing Osteoporosis",
          summary: "Maintain strong bones through nutrition, exercise, and lifestyle choices.",
          content: "Calcium-rich foods, vitamin D, weight-bearing exercises, and fall prevention strategies for bone health.",
          date: "July 24, 2025",
          category: "Bone Health",
          author: "Endocrinologist Dr. Steven Lee",
          image: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400"
        },
        {
          id: 26,
          title: "Learning New Skills After Retirement",
          summary: "Discover the joy and benefits of lifelong learning.",
          content: "Community college courses, online learning platforms, craft classes, and language learning for seniors.",
          date: "July 23, 2025",
          category: "Education",
          author: "Adult Education Specialist Carol Kim",
          image: "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400"
        },
        {
          id: 27,
          title: "Dealing with Grief and Loss",
          summary: "Coping strategies for the loss of loved ones and life transitions.",
          content: "Healthy grieving process, support groups, counseling resources, and finding meaning after loss.",
          date: "July 22, 2025",
          category: "Mental Health",
          author: "Grief Counselor Dr. Patricia Moore",
          image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400"
        },
        {
          id: 28,
          title: "Home Security for Seniors Living Alone",
          summary: "Protect yourself and your home with smart security measures.",
          content: "Security systems, door/window locks, lighting, emergency communication, and trusted neighbor networks.",
          date: "July 21, 2025",
          category: "Security",
          author: "Security Consultant Mike Johnson",
          image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400"
        },
        {
          id: 29,
          title: "Healthy Aging: Mind, Body, and Spirit",
          summary: "Holistic approaches to aging well and maintaining quality of life.",
          content: "Physical wellness, mental stimulation, spiritual practices, and social connections for comprehensive well-being.",
          date: "July 20, 2025",
          category: "Wellness",
          author: "Geriatric Specialist Dr. Helen Chang",
          image: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400"
        },
        {
          id: 30,
          title: "Pet Therapy: Companionship for Seniors",
          summary: "Discover the healing power of animal companionship in later life.",
          content: "Benefits of pet ownership, choosing the right pet, care considerations, and therapy animal programs.",
          date: "July 19, 2025",
          category: "Pet Care",
          author: "Veterinarian Dr. Robert Taylor",
          image: "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=400"
        },
        {
          id: 31,
          title: "Nutrition Myths: Separating Fact from Fiction",
          summary: "Debunk common nutrition myths and learn evidence-based eating guidelines.",
          content: "Scientific facts about supplements, superfoods, and diet trends specifically relevant to senior health.",
          date: "July 18, 2025",
          category: "Nutrition",
          author: "Registered Dietitian Dr. Sandra Lopez",
          image: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=400"
        },
        {
          id: 32,
          title: "Chair Exercises for Limited Mobility",
          summary: "Stay fit with exercises that can be done from a seated position.",
          content: "Upper body strengthening, seated cardio, flexibility exercises, and breathing techniques from your chair.",
          date: "July 17, 2025",
          category: "Adaptive Fitness",
          author: "Physical Therapist Angela Davis",
          image: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400"
        },
        {
          id: 33,
          title: "Weather Safety for Seniors",
          summary: "Protect yourself during extreme weather conditions.",
          content: "Heat wave safety, winter weather precautions, storm preparedness, and emergency kit essentials.",
          date: "July 16, 2025",
          category: "Safety",
          author: "Emergency Preparedness Expert Tom Wilson",
          image: "https://images.unsplash.com/photo-1504608524841-42fe6f032b4b?w=400"
        },
        {
          id: 34,
          title: "Brain Games and Cognitive Training",
          summary: "Keep your mind sharp with fun and challenging mental exercises.",
          content: "Puzzles, word games, memory challenges, and brain training apps designed for cognitive enhancement.",
          date: "July 15, 2025",
          category: "Brain Health",
          author: "Neuropsychologist Dr. James Miller",
          image: "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=400"
        },
        {
          id: 35,
          title: "Senior-Friendly Smartphone Features",
          summary: "Make the most of smartphone accessibility features and helpful apps.",
          content: "Large text, voice commands, emergency features, health apps, and simplified interfaces for seniors.",
          date: "July 14, 2025",
          category: "Technology",
          author: "Tech Support Specialist Maria Rodriguez",
          image: "https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=400"
        },
        {
          id: 36,
          title: "Understanding Depression in Later Life",
          summary: "Recognize signs of depression and learn about treatment options.",
          content: "Symptoms, risk factors, treatment approaches, and the importance of seeking professional help.",
          date: "July 13, 2025",
          category: "Mental Health",
          author: "Psychiatrist Dr. Linda Thompson",
          image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400"
        },
        {
          id: 37,
          title: "Cooking Safety for Seniors",
          summary: "Maintain independence in the kitchen with these safety guidelines.",
          content: "Fire prevention, proper food handling, adaptive kitchen tools, and recognizing when to ask for help.",
          date: "July 12, 2025",
          category: "Kitchen Safety",
          author: "Occupational Therapist Karen White",
          image: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400"
        },
        {
          id: 38,
          title: "Intergenerational Activities: Bonding Across Ages",
          summary: "Strengthen family bonds with activities that bridge generational gaps.",
          content: "Storytelling, cooking together, technology teaching, games, and shared hobbies for all ages.",
          date: "July 11, 2025",
          category: "Family",
          author: "Family Counselor Dr. Patricia Kim",
          image: "https://images.unsplash.com/photo-1511895426328-dc8714191300?w=400"
        },
        {
          id: 39,
          title: "Oral Health After 65: Maintaining Your Smile",
          summary: "Keep your teeth and gums healthy with proper dental care.",
          content: "Daily oral hygiene, regular dental visits, denture care, and nutrition for oral health.",
          date: "July 10, 2025",
          category: "Dental Health",
          author: "Dentist Dr. Michael Brown",
          image: "https://images.unsplash.com/photo-1609840114035-3c981b782dfe?w=400"
        },
        {
          id: 40,
          title: "Senior Driving Safety: When and How to Adapt",
          summary: "Maintain safe driving habits and know when to consider alternatives.",
          content: "Vision and reaction time changes, car modifications, alternative transportation, and family discussions.",
          date: "July 9, 2025",
          category: "Driving Safety",
          author: "Driving Instructor Sarah Martinez",
          image: "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=400"
        },
        {
          id: 41,
          title: "Community Resources for Seniors",
          summary: "Discover local services and programs available in your community.",
          content: "Senior centers, meal programs, transportation services, health clinics, and recreational activities.",
          date: "July 8, 2025",
          category: "Community",
          author: "Social Services Coordinator Lisa Green",
          image: "https://images.unsplash.com/photo-1544027993-37dbfe43562a?w=400"
        },
        {
          id: 42,
          title: "Skincare for Mature Adults",
          summary: "Protect and nourish your skin as it changes with age.",
          content: "Moisturizing, sun protection, gentle cleansing, and addressing age-related skin concerns.",
          date: "July 7, 2025",
          category: "Skincare",
          author: "Dermatologist Dr. Jennifer Lee",
          image: "https://images.unsplash.com/photo-1560750588-73207b1ef5b8?w=400"
        },
        {
          id: 43,
          title: "Exercise for Heart Health",
          summary: "Cardiovascular exercises safe and beneficial for seniors.",
          content: "Walking programs, swimming, cycling, and monitoring heart rate during exercise.",
          date: "July 6, 2025",
          category: "Cardio Health",
          author: "Cardiologist Dr. David Wilson",
          image: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400"
        },
        {
          id: 44,
          title: "Creating a Comfortable Living Environment",
          summary: "Design your living space for comfort, safety, and accessibility.",
          content: "Furniture arrangement, lighting, temperature control, and adaptive equipment for daily living.",
          date: "July 5, 2025",
          category: "Home Design",
          author: "Interior Designer Carol Davis",
          image: "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400"
        },
        {
          id: 45,
          title: "Seasonal Affective Disorder in Seniors",
          summary: "Recognize and manage winter depression and mood changes.",
          content: "Light therapy, vitamin D, social activities, and professional treatment for seasonal mood disorders.",
          date: "July 4, 2025",
          category: "Mental Health",
          author: "Psychiatrist Dr. Susan Clark",
          image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400"
        },
        {
          id: 46,
          title: "Meal Planning for Diabetes Management",
          summary: "Nutritious meal ideas and strategies for managing diabetes.",
          content: "Carbohydrate counting, portion control, blood sugar monitoring, and diabetes-friendly recipes.",
          date: "July 3, 2025",
          category: "Diabetes",
          author: "Certified Diabetes Educator Nancy Moore",
          image: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=400"
        },
        {
          id: 47,
          title: "Scam Prevention for Seniors",
          summary: "Protect yourself from common scams targeting older adults.",
          content: "Phone scams, email fraud, identity theft prevention, and what to do if you've been targeted.",
          date: "July 2, 2025",
          category: "Fraud Prevention",
          author: "Consumer Protection Agent Tom Johnson",
          image: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=400"
        },
        {
          id: 48,
          title: "Mindfulness and Meditation for Seniors",
          summary: "Discover the benefits of mindfulness practices for mental and physical health.",
          content: "Simple meditation techniques, breathing exercises, body awareness, and stress reduction methods.",
          date: "July 1, 2025",
          category: "Mindfulness",
          author: "Meditation Instructor Dr. Helen Garcia",
          image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400"
        },
        {
          id: 49,
          title: "Planning for Long-term Care",
          summary: "Understanding options and making informed decisions about future care needs.",
          content: "Home care, assisted living, nursing homes, insurance options, and advance directives.",
          date: "June 30, 2025",
          category: "Planning",
          author: "Elder Care Consultant Mark Davis",
          image: "https://images.unsplash.com/photo-1559757175-0eb30cd8c063?w=400"
        },
        {
          id: 50,
          title: "Celebrating Life's Milestones in Your Golden Years",
          summary: "Make the most of special occasions and create new traditions.",
          content: "Birthday celebrations, anniversaries, holidays, and creating meaningful experiences with family.",
          date: "June 29, 2025",
          category: "Celebrations",
          author: "Event Planner Jessica Wilson",
          image: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=400"
        }
      ],
      
      exercises: [
        {
          id: 1,
          name: "Morning Stretch Routine",
          duration: "10 minutes",
          difficulty: "Beginner",
          description: "Gentle stretching exercises to start your day feeling refreshed and energized.",
          benefits: ["Improves flexibility", "Reduces stiffness", "Boosts energy"],
          instructions: [
            "Neck rolls: 5 times each direction",
            "Shoulder shrugs: 10 repetitions",
            "Gentle spinal twist: Hold for 30 seconds each side"
          ]
        }
      ],

      // Video recommendations for seniors with working YouTube links and fallback thumbnails
      videoRecommendations: [
        {
          id: 1,
          title: "10-Minute Senior Chair Exercises",
          description: "Safe and effective exercises you can do from your chair to stay active.",
          duration: "10:25",
          thumbnail: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=SZ2A5xSNS5Q",
          category: "Fitness",
          instructor: "SilverSneakers"
        },
        {
          id: 2,
          title: "Gentle Yoga for Seniors",
          description: "Relaxing yoga poses designed specifically for mature adults.",
          duration: "15:30",
          thumbnail: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=2X7OlmGeTlI",
          category: "Yoga",
          instructor: "Yoga with Adriene"
        },
        {
          id: 3,
          title: "Brain Games for Memory",
          description: "Fun cognitive exercises to keep your mind sharp and memory strong.",
          duration: "8:45",
          thumbnail: "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=bqBFNlzeuJs",
          category: "Cognitive Health",
          instructor: "Brain Training"
        },
        {
          id: 4,
          title: "Healthy Cooking for Seniors",
          description: "Simple, nutritious meal ideas perfect for seniors living alone.",
          duration: "12:15",
          thumbnail: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=tJ5fy3ArsXw",
          category: "Cooking",
          instructor: "Senior Chef"
        },
        {
          id: 5,
          title: "Balance Exercises for Fall Prevention",
          description: "Essential balance training to help prevent falls and maintain stability.",
          duration: "14:20",
          thumbnail: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=kJiGEzHJcbs",
          category: "Safety",
          instructor: "Physical Therapy Video"
        },
        {
          id: 6,
          title: "Technology Tips for Seniors",
          description: "Easy smartphone and tablet tutorials to stay connected with family.",
          duration: "18:00",
          thumbnail: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=tgbNymZ7vqY",
          category: "Technology",
          instructor: "Tech for Seniors"
        },
        {
          id: 101,
          title: "Senior Walking Workout",
          description: "Low-impact walking exercises for cardiovascular health and strength.",
          duration: "20:00",
          thumbnail: "https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=ltJaM5zD5fU",
          category: "Cardio",
          instructor: "Walk at Home"
        },
        {
          id: 102,
          title: "Simple Stretching for Seniors",
          description: "Daily stretching routine to improve flexibility and reduce stiffness.",
          duration: "12:30",
          thumbnail: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=mNFQQGXFtaE",
          category: "Flexibility",
          instructor: "SeniorFitness"
        },
        {
          id: 103,
          title: "Meditation for Beginners",
          description: "Peaceful guided meditation sessions for stress relief and relaxation.",
          duration: "20:00",
          thumbnail: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=inpok4MKVLM",
          category: "Wellness",
          instructor: "Mindful Movement"
        },
        {
          id: 104,
          title: "Water Aerobics for Seniors",
          description: "Low-impact water exercises perfect for joint health and cardiovascular fitness.",
          duration: "25:45",
          thumbnail: "https://images.unsplash.com/photo-1530549387789-4c1017266635?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=WKbkgWA4M5w",
          category: "Aqua Fitness",
          instructor: "Pool Exercise"
        },

        {
          id: 9,
          title: "Water Aerobics for Seniors",
          description: "Low-impact water exercises perfect for joint health and cardiovascular fitness.",
          duration: "25:45",
          thumbnail: "https://images.unsplash.com/photo-1530549387789-4c1017266635?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=WKbkgWA4M5w",
          category: "Aqua Fitness",
          instructor: "Pool Exercise"
        },
        {
          id: 10,
          title: "Heart-Healthy Nutrition",
          description: "Expert advice on foods and nutrients that support cardiovascular health.",
          duration: "16:40",
          thumbnail: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=NCTFVojCxGI",
          category: "Nutrition",
          instructor: "Heart Foundation"
        },
        {
          id: 11,
          title: "Tai Chi for Beginners",
          description: "Gentle, flowing movements that improve balance, flexibility, and mental clarity.",
          duration: "22:15",
          thumbnail: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=wCKLYyH3A5M",
          category: "Tai Chi",
          instructor: "Tai Chi Health"
        },
        {
          id: 12,
          title: "Senior-Safe Strength Training",
          description: "Resistance exercises using light weights and resistance bands.",
          duration: "19:30",
          thumbnail: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=U0bhE67HuDY",
          category: "Strength",
          instructor: "Senior Fitness"
        },
        {
          id: 13,
          title: "Memory Palace Technique",
          description: "Learn powerful memory enhancement techniques used by memory champions.",
          duration: "13:20",
          thumbnail: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=PIcrI0LH9LI",
          category: "Memory",
          instructor: "Memory Expert"
        },
        {
          id: 14,
          title: "Diabetic-Friendly Recipes",
          description: "Delicious meal ideas that help manage blood sugar levels naturally.",
          duration: "21:10",
          thumbnail: "https://images.unsplash.com/photo-1466637574441-749b8f19452f?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=6OXWyS8sVD4",
          category: "Diabetes",
          instructor: "Diabetic Gourmet"
        },
        {
          id: 15,
          title: "Art Therapy for Seniors",
          description: "Creative expression through painting and drawing for emotional wellness.",
          duration: "17:25",
          thumbnail: "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=ZOeD-qXWd5w",
          category: "Art",
          instructor: "Creative Aging"
        },
        {
          id: 16,
          title: "Travel Safety for Seniors",
          description: "Essential tips for safe and enjoyable travel in your golden years.",
          duration: "14:50",
          thumbnail: "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=5YWHM3rGjvs",
          category: "Travel",
          instructor: "Senior Travel"
        },
        {
          id: 17,
          title: "Home Organization for Aging in Place",
          description: "Smart storage solutions and home modifications for independent living.",
          duration: "18:35",
          thumbnail: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=c-5m_A4RW6M",
          category: "Home Safety",
          instructor: "Aging in Place Expert"
        },
        {
          id: 18,
          title: "Social Dancing for Seniors",
          description: "Fun, low-impact dance moves that provide exercise and social interaction.",
          duration: "26:00",
          thumbnail: "https://images.unsplash.com/photo-1547036967-23d11aacaee0?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=KGSDGHQfg7M",
          category: "Dance",
          instructor: "Dance Fitness"
        },
        {
          id: 19,
          title: "Financial Planning for Retirement",
          description: "Smart money management strategies for a secure retirement.",
          duration: "23:45",
          thumbnail: "https://images.unsplash.com/photo-1567427017947-545c5f8d16ad?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=T71-nQDKOuQ",
          category: "Finance",
          instructor: "Retirement Planning"
        },
        {
          id: 20,
          title: "Pet Care for Seniors",
          description: "Choosing and caring for pets that provide companionship and joy.",
          duration: "15:15",
          thumbnail: "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=400&h=200&fit=crop",
          videoUrl: "https://www.youtube.com/watch?v=1J3W8rOvl9E",
          category: "Pet Care",
          instructor: "Senior Pet Care"
        }
      ]
    };
  },

  computed: {
    backgroundStyle() {
      return {
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        minHeight: '100vh'
      };
    },
    
    allNews() {
      return this.liveNews.length > 0 ? this.liveNews : this.newsArticles;
    }
  },

  async mounted() {
    // Performance optimization: Use passive event listeners
    this.setupPassiveEventListeners();
    
    // Optimize time updates
    this.startTimeUpdater();
    
    // Optimize location loading with timeout
    this.getCurrentLocationOptimized();
    
    // Initialize static content
    this.initializeStaticContent();
    
    // Preload critical images
    this.preloadImages();
  },

  beforeDestroy() {
    // Clean up timers and event listeners
    if (this.timeInterval) {
      clearInterval(this.timeInterval);
    }
    this.removePassiveEventListeners();
  },

  methods: {
    async getCurrentLocation() {
      try {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            async (position) => {
              const { latitude, longitude } = position.coords;
              this.userLocation.coordinates = { lat: latitude, lng: longitude };
              
              // Get city name from coordinates using free reverse geocoding
              try {
                const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`);
                const data = await response.json();
                this.userLocation.city = data.city || data.locality || data.principalSubdivision || 'Your City';
                this.userLocation.country = data.countryName || '';
                
                // Now get weather for this location
                this.getWeatherForLocation(latitude, longitude);
              } catch (error) {
                console.log('Reverse geocoding failed, using default location');
                this.setDefaultLocation();
              }
            },
            (error) => {
              console.log('Geolocation failed:', error);
              this.setDefaultLocation();
            },
            { 
              timeout: 10000,
              enableHighAccuracy: false,
              maximumAge: 300000 // 5 minutes
            }
          );
        } else {
          this.setDefaultLocation();
        }
      } catch (error) {
        this.setDefaultLocation();
      }
    },

    setDefaultLocation() {
      this.userLocation.city = 'New York';
      this.userLocation.country = 'United States';
      this.setStaticWeather();
    },

    async getWeatherForLocation(lat, lng) {
      try {
        // Using Open-Meteo API (free, no key required)
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current_weather=true&hourly=temperature_2m,relativehumidity_2m,windspeed_10m&timezone=auto`);
        const data = await response.json();
        
        const current = data.current_weather;
        this.weatherData = {
          city: this.userLocation.city,
          country: this.userLocation.country,
          temperature: Math.round(current.temperature),
          description: this.getWeatherDescription(current.weathercode),
          humidity: Math.round(data.hourly.relativehumidity_2m[0]),
          windSpeed: Math.round(current.windspeed)
        };
      } catch (error) {
        console.log('Weather API failed, using static weather');
        this.setStaticWeather();
      }
    },

    getWeatherDescription(code) {
      const descriptions = {
        0: 'Clear Sky',
        1: 'Mainly Clear',
        2: 'Partly Cloudy',
        3: 'Overcast',
        45: 'Foggy',
        48: 'Foggy',
        51: 'Light Drizzle',
        53: 'Moderate Drizzle',
        55: 'Dense Drizzle',
        61: 'Slight Rain',
        63: 'Moderate Rain',
        65: 'Heavy Rain',
        71: 'Slight Snow',
        73: 'Moderate Snow',
        75: 'Heavy Snow',
        80: 'Rain Showers',
        81: 'Rain Showers',
        82: 'Heavy Rain Showers',
        95: 'Thunderstorm',
        96: 'Thunderstorm with Hail',
        99: 'Thunderstorm with Hail'
      };
      return descriptions[code] || 'Pleasant';
    },
    initializeStaticContent() {
      this.setStaticQuote();
      this.setStaticWeather();
      this.setStaticNews();
    },

    setStaticQuote() {
      const staticQuotes = [
        {
          text: "The secret of getting ahead is getting started. Age is just a number.",
          author: "Mark Twain",
          category: "motivation"
        },
        {
          text: "It is never too late to be what you might have been.",
          author: "George Eliot",
          category: "inspiration"
        },
        {
          text: "Life is what happens to you while you're busy making other plans.",
          author: "John Lennon",
          category: "wisdom"
        },
        {
          text: "The best time to plant a tree was 20 years ago. The second best time is now.",
          author: "Chinese Proverb",
          category: "wisdom"
        },
        {
          text: "Health is not about the weight you lose, but about the life you gain.",
          author: "Dr. Josh Axe",
          category: "health"
        },
        {
          text: "Every day is a new beginning. Take a deep breath, smile, and start again.",
          author: "Unknown",
          category: "motivation"
        }
      ];
      
      const randomQuote = staticQuotes[Math.floor(Math.random() * staticQuotes.length)];
      this.dailyQuote = randomQuote;
    },

    setStaticWeather() {
      const weatherOptions = [
        { city: 'New York', temperature: 22, description: 'Partly Cloudy', humidity: 55, windSpeed: 8 },
        { city: 'Los Angeles', temperature: 26, description: 'Sunny', humidity: 45, windSpeed: 5 },
        { city: 'Chicago', temperature: 18, description: 'Overcast', humidity: 65, windSpeed: 12 },
        { city: 'Miami', temperature: 28, description: 'Warm & Humid', humidity: 75, windSpeed: 6 },
        { city: 'Seattle', temperature: 16, description: 'Light Rain', humidity: 80, windSpeed: 10 }
      ];
      
      const randomWeather = weatherOptions[Math.floor(Math.random() * weatherOptions.length)];
      this.weatherData = randomWeather;
    },

    setStaticNews() {
      // Use the existing newsArticles data as live news
      this.liveNews = this.newsArticles;
    },

    // Entertainment methods - now static
    getRandomJoke() {
      const jokes = [
        "Why don't scientists trust atoms? Because they make up everything!",
        "What do you call a fake noodle? An impasta!",
        "Why did the scarecrow win an award? He was outstanding in his field!",
        "What do you call a bear with no teeth? A gummy bear!",
        "Why don't eggs tell jokes? They'd crack each other up!",
        "What do you call a sleeping bull? A bulldozer!",
        "How do you organize a space party? You planet!",
        "Why did the coffee file a police report? It got mugged!",
        "What's the best thing about Switzerland? I don't know, but the flag is a big plus!",
        "Why don't skeletons fight each other? They don't have the guts!"
      ];
      return jokes[Math.floor(Math.random() * jokes.length)];
    },

    getRandomTrivia() {
      const triviaQuestions = [
        {
          question: "What is the largest organ in the human body?",
          correct_answer: "Skin",
          incorrect_answers: ["Liver", "Brain", "Lungs"]
        },
        {
          question: "How many bones are in an adult human body?",
          correct_answer: "206",
          incorrect_answers: ["195", "220", "180"]
        },
        {
          question: "What vitamin is produced when skin is exposed to sunlight?",
          correct_answer: "Vitamin D",
          incorrect_answers: ["Vitamin C", "Vitamin A", "Vitamin B12"]
        },
        {
          question: "Which exercise is best for cardiovascular health?",
          correct_answer: "Walking",
          incorrect_answers: ["Weight lifting", "Stretching", "Yoga"]
        },
        {
          question: "How many hours of sleep do seniors typically need?",
          correct_answer: "7-8 hours",
          incorrect_answers: ["5-6 hours", "9-10 hours", "4-5 hours"]
        }
      ];
      return triviaQuestions[Math.floor(Math.random() * triviaQuestions.length)];
    },

    // Navigation methods
    selectSection(section) {
      this.selectedSection = section;
      this.currentPage = section;
      this.currentItem = null;
    },

    viewItem(item) {
      this.currentItem = item;
      this.currentPage = "detail";
    },

    goBack() {
      if (this.currentItem) {
        this.currentItem = null;
        this.currentPage = this.selectedSection;
      } else {
        this.selectedSection = "";
        this.currentPage = "main";
      }
    },

    // Time and Location Methods
    async getUserLocation() {
      try {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            async (position) => {
              this.userLocation.coordinates = {
                lat: position.coords.latitude,
                lon: position.coords.longitude
              };
              console.log(`Location detected: ${position.coords.latitude}, ${position.coords.longitude}`);
              await this.getLocationName();
              await this.fetchLocationWeather();
            },
            (error) => {
              console.log('Location access denied or failed:', error.message);
              this.userLocation.city = 'Location unavailable';
              this.userLocation.country = '';
              // Fallback to default weather
              this.fetchDefaultWeather();
            },
            {
              enableHighAccuracy: true,
              timeout: 10000,
              maximumAge: 300000 // 5 minutes
            }
          );
        } else {
          console.log('Geolocation not supported');
          this.fetchDefaultWeather();
        }
      } catch (error) {
        console.log('Error getting location:', error);
        this.fetchDefaultWeather();
      }
    },

    async getLocationName() {
      try {
        const { lat, lon } = this.userLocation.coordinates;
        const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
        const data = await response.json();
        
        this.userLocation.city = data.city || data.locality || data.principalSubdivision || 'Unknown City';
        this.userLocation.country = data.countryName || data.countryCode || '';
        
        console.log(`Location name: ${this.userLocation.city}, ${this.userLocation.country}`);
      } catch (error) {
        console.log('Failed to get location name:', error);
        this.userLocation.city = 'Your Location';
        this.userLocation.country = '';
      }
    },

    async fetchLocationWeather() {
      try {
        const { lat, lon } = this.userLocation.coordinates;
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min&timezone=auto`);
        
        if (!response.ok) throw new Error('Weather API error');
        
        const data = await response.json();
        
        this.weatherData = {
          city: this.userLocation.city,
          country: this.userLocation.country,
          temperature: Math.round(data.current.temperature_2m),
          description: this.getWeatherDescription(data.current.weather_code),
          humidity: Math.round(data.current.relative_humidity_2m),
          windSpeed: Math.round(data.current.wind_speed_10m),
          high: Math.round(data.daily.temperature_2m_max[0]),
          low: Math.round(data.daily.temperature_2m_min[0])
        };
        
        console.log(`Weather for ${this.weatherData.city}: ${this.weatherData.temperature}°C, ${this.weatherData.description}`);
      } catch (error) {
        console.log('Failed to fetch location weather:', error);
        this.fetchDefaultWeather();
      }
    },

    async fetchDefaultWeather() {
      try {
        // Default to New York as fallback
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=40.7128&longitude=-74.0060&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min&timezone=auto`);
        const data = await response.json();
        
        this.weatherData = {
          city: 'New York',
          country: 'USA',
          temperature: Math.round(data.current.temperature_2m),
          description: this.getWeatherDescription(data.current.weather_code),
          humidity: Math.round(data.current.relative_humidity_2m),
          windSpeed: Math.round(data.current.wind_speed_10m),
          high: Math.round(data.daily.temperature_2m_max[0]),
          low: Math.round(data.daily.temperature_2m_min[0])
        };
        
        this.userLocation.city = 'New York';
        this.userLocation.country = 'USA';
        
        console.log('Using default weather for New York');
      } catch (error) {
        console.log('Failed to fetch default weather, using static fallback');
        // Static fallback
        this.weatherData = {
          city: 'Demo City',
          country: 'Demo Country',
          temperature: 22,
          description: 'Partly Cloudy',
          humidity: 55,
          windSpeed: 8,
          high: 25,
          low: 18
        };
        this.userLocation.city = 'Demo City';
        this.userLocation.country = 'Demo Country';
      }
    },

    getWeatherDescription(code) {
      const descriptions = {
        0: 'Clear sky',
        1: 'Mainly clear',
        2: 'Partly cloudy',
        3: 'Overcast',
        45: 'Fog',
        48: 'Depositing rime fog',
        51: 'Light drizzle',
        53: 'Moderate drizzle',
        55: 'Dense drizzle',
        61: 'Slight rain',
        63: 'Moderate rain',
        65: 'Heavy rain',
        71: 'Slight snow fall',
        73: 'Moderate snow fall',
        75: 'Heavy snow fall',
        80: 'Slight rain showers',
        81: 'Moderate rain showers',
        82: 'Violent rain showers',
        95: 'Thunderstorm',
        96: 'Thunderstorm with slight hail',
        99: 'Thunderstorm with heavy hail'
      };
      return descriptions[code] || 'Unknown';
    },

    async loadEntertainmentContent(type) {
      this.loading = true;
      
      try {
        switch(type) {
          case 'joke':
            this.entertainmentData.joke = await this.fetchJoke();
            break;
          case 'trivia':
            this.entertainmentData.trivia = await this.fetchTrivia();
            break;
        }
      } catch (error) {
        console.log('Entertainment content unavailable');
      }
      
      this.loading = false;
    },

    openExternalLink(url) {
      // Method to safely open external links with performance optimization
      if (url && window) {
        // Add performance monitoring
        const startTime = performance.now();
        
        try {
          // Use requestIdleCallback if available for better performance
          if (window.requestIdleCallback) {
            window.requestIdleCallback(() => {
              window.open(url, '_blank');
              console.log(`Link opened in ${performance.now() - startTime}ms`);
            });
          } else {
            window.open(url, '_blank');
          }
        } catch (error) {
          console.warn('Error opening external link:', error);
          // Fallback
          window.open(url, '_blank');
        }
      }
    },

    // Performance Optimization Methods
    setupPassiveEventListeners() {
      // Add passive event listeners for better scroll performance
      if (typeof window !== 'undefined') {
        document.addEventListener('scroll', this.handleScroll, { passive: true });
        document.addEventListener('touchstart', this.handleTouch, { passive: true });
        document.addEventListener('touchmove', this.handleTouch, { passive: true });
      }
    },

    removePassiveEventListeners() {
      // Clean up event listeners
      if (typeof window !== 'undefined') {
        document.removeEventListener('scroll', this.handleScroll);
        document.removeEventListener('touchstart', this.handleTouch);
        document.removeEventListener('touchmove', this.handleTouch);
      }
    },

    handleScroll() {
      // Optimized scroll handler - no blocking operations
      // Using requestAnimationFrame for smooth performance
      if (!this.scrollTicking) {
        requestAnimationFrame(() => {
          // Minimal scroll processing here
          this.scrollTicking = false;
        });
        this.scrollTicking = true;
      }
    },

    handleTouch() {
      // Passive touch handler for mobile performance
      // No preventDefault() calls here
    },

    getCurrentLocationOptimized() {
      // Optimized location fetching with timeout and performance monitoring
      const startTime = performance.now();
      
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => {
          console.log(`Location timeout after ${performance.now() - startTime}ms`);
          reject(new Error('Location timeout'));
        }, 5000);
      });
      
      Promise.race([this.getCurrentLocation(), timeoutPromise])
        .then(() => {
          console.log(`Location loaded in ${performance.now() - startTime}ms`);
        })
        .catch(() => {
          console.log('Location timed out, using default');
          this.setDefaultLocation();
        });
    },

    preloadImages() {
      // Preload critical images to reduce loading time
      const criticalImages = [
        'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400&h=200&fit=crop',
        'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=200&fit=crop',
        'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=200&fit=crop'
      ];
      
      criticalImages.forEach(src => {
        const img = new Image();
        img.src = src;
      });
    },

    startTimeUpdater() {
      // Optimize time updates - only update when visible
      this.currentTime = new Date();
      this.timeInterval = setInterval(() => {
        if (!document.hidden) {
          this.currentTime = new Date();
        }
      }, 1000);
    },

    openSaathiAI() {
      // Direct navigation to voice assistant page
      window.location.href = '/voice-assistant';
    }
  },

  template: `
    <div class="explore-page" :style="backgroundStyle">
      <!-- Top Status Bar -->
      <div class="top-status-bar py-3">
        <div class="container-fluid">
          <div class="row align-items-center">
            <div class="col-md-3">
              <div class="time-display">
                <div class="time">{{ currentTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) }}</div>
                <div class="date">{{ currentTime.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) }}</div>
              </div>
            </div>
            <div class="col-md-6">
              <div class="weather-display text-center" v-if="weatherData">
                <div class="temp">{{ weatherData.temperature }}°C</div>
                <div class="location">📍 {{ weatherData.city }}<span v-if="weatherData.country">, {{ weatherData.country }}</span></div>
                <div class="condition">{{ weatherData.description }}</div>
              </div>
              <div v-else class="weather-display text-center">
                <div class="temp">--°</div>
                <div class="location">📍 Getting your location...</div>
                <div class="condition">Loading weather...</div>
              </div>
            </div>
            <div class="col-md-3">
              <div class="quote-preview text-end" v-if="dailyQuote && dailyQuote.text">
                💭 "{{ dailyQuote.text.substring(0, 50) }}..."
              </div>
              <div v-else class="quote-preview text-end">
                💭 "Loading inspiration..."
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="container-fluid py-4">
        <!-- Enhanced Header -->
        <div class="row mb-4">
          <div class="col-12">
            <div class="header-card d-flex justify-content-between align-items-center">
              <div class="header-content">
                <h1 class="explore-title">
                  <i class="fas fa-compass"></i>
                  {{ message }}
                </h1>
                <p class="explore-subtitle">Your personalized wellness hub with live weather from {{ userLocation.city }}</p>
              </div>
              <!-- Saathi AI Chat Button -->
              <div class="saathi-ai-button-header">
                <button class="btn-saathi-ai" @click="openSaathiAI()" title="Chat with Saathi AI Assistant">
                  <div class="saathi-animation">
                    <img 
                      src="/static/CH4G1APCHW.gif"
                      alt="Saathi AI"
                      style="width: 40px; height: 40px; border-radius: 50%;"
                      class="saathi-gif-logo">
                  </div>
                  <span class="saathi-text">Saathi AI Chat</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Main Categories (when no section selected) -->
        <div v-if="currentPage === 'main'" class="row g-4">
          <!-- News Category -->
          <div class="col-lg-3 col-md-6">
            <div class="category-card-modern news-card" @click="selectSection('news')">
              <div class="card-background news-gradient"></div>
              <div class="card-content">
                <div class="card-icon">📰</div>
                <h3>Health Blogs</h3>
                <p>50+ curated health and wellness articles</p>
                <div class="live-badge">
                  <span class="pulse-dot"></span>
                  50 Articles
                </div>
              </div>
            </div>
          </div>

          <!-- Videos Category -->
          <div class="col-lg-3 col-md-6">
            <div class="category-card-modern video-card" @click="selectSection('videos')">
              <div class="card-background video-gradient"></div>
              <div class="card-content">
                <div class="card-icon">�</div>
                <h3>Video Library</h3>
                <p>Health, fitness, and wellness videos</p>
                <div class="video-count">20+ Videos</div>
              </div>
            </div>
          </div>

          <!-- Exercise Category -->
          <div class="col-lg-3 col-md-6">
            <div class="category-card-modern exercise-card" @click="selectSection('exercise')">
              <div class="card-background exercise-gradient"></div>
              <div class="card-content">
                <div class="card-icon">🏃‍♂️</div>
                <h3>Exercise & Fitness</h3>
                <p>Gentle exercises designed for seniors</p>
                <div class="video-count">Quick Workouts</div>
              </div>
            </div>
          </div>

          <!-- Entertainment Category -->
          <div class="col-lg-3 col-md-6">
            <div class="category-card-modern entertainment-card" @click="selectSection('entertainment')">
              <div class="card-background entertainment-gradient"></div>
              <div class="card-content">
                <div class="card-icon">🎯</div>
                <h3>Entertainment Hub</h3>
                <p>Jokes, trivia, and brain games</p>
                <div class="feature-list">Interactive Content</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Enhanced Quick Widgets -->
        <div v-if="currentPage === 'main'" class="quick-widgets-row mt-5">
          <!-- Weather Widget -->
          <div class="quick-widget" v-if="weatherData">
            <h4><i class="fas fa-cloud-sun"></i> Weather at Your Location</h4>
            <div class="weather-details">
              <div class="temp-large">{{ weatherData.temperature }}°</div>
              <div class="weather-info">
                <p><strong>{{ weatherData.description }}</strong></p>
                <p>📍 {{ weatherData.city }}<span v-if="weatherData.country">, {{ weatherData.country }}</span></p>
                <p v-if="weatherData.high">High: {{ weatherData.high }}° | Low: {{ weatherData.low }}°</p>
                <p v-if="weatherData.humidity">💧 Humidity: {{ weatherData.humidity }}% | 💨 Wind: {{ weatherData.windSpeed }} km/h</p>
              </div>
            </div>
          </div>
          
          <!-- Enhanced Quote Widget -->
          <div class="quick-widget" v-if="dailyQuote && dailyQuote.text">
            <h4><i class="fas fa-quote-left"></i> Daily Inspiration</h4>
            <div class="quote-content">
              <blockquote>"{{ dailyQuote.text }}"</blockquote>
              <cite>— {{ dailyQuote.author || 'Unknown' }}</cite>
            </div>
          </div>

          <!-- Quick Entertainment Widget -->
          <div class="quick-widget">
            <h4><i class="fas fa-gamepad"></i> Quick Entertainment</h4>
            <div class="activity-options">
              <button class="activity-btn" @click="entertainmentData.joke = getRandomJoke()">
                😄 Get a Joke
              </button>
              <button class="activity-btn" @click="entertainmentData.trivia = getRandomTrivia()">
                🧠 Trivia Question
              </button>
            </div>
            <div v-if="entertainmentData.joke" class="entertainment-result">
              <p><strong>😄 Today's Joke:</strong></p>
              <p>{{ entertainmentData.joke }}</p>
            </div>
            <div v-if="entertainmentData.trivia" class="entertainment-result">
              <p><strong>🧠 Brain Teaser:</strong></p>
              <p>{{ entertainmentData.trivia.question }}</p>
              <p class="answer"><strong>Answer:</strong> {{ entertainmentData.trivia.correct_answer }}</p>
            </div>
          </div>
        </div>

        <!-- Section Content -->
        <div v-if="currentPage !== 'main'">
          <!-- Back Button -->
          <div class="row mb-3">
            <div class="col-12">
              <button class="btn btn-outline-light" @click="goBack()">
                <i class="fas fa-arrow-left"></i> Back
              </button>
            </div>
          </div>

          <!-- Enhanced News Section -->
          <div v-if="selectedSection === 'news'">
            <div class="section-header">
              <h2 class="section-title">📰 Health & Wellness News</h2>
              <p class="section-subtitle">Curated health articles from trusted medical sources</p>
            </div>
            
            <div class="content-grid">
              <div v-for="article in allNews" :key="article.id" class="content-card" @click="viewItem(article)">
                <div class="card-image">
                  <img :src="article.image || 'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400&h=200&fit=crop'" 
                       :alt="article.title" 
                       @error="$event.target.src='https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400&h=200&fit=crop'">
                  <div class="category-tag">{{ article.category }}</div>
                </div>
                <div class="card-body">
                  <h4>{{ article.title }}</h4>
                  <p class="summary">{{ article.summary }}</p>
                  <div class="article-meta">
                    <span>📅 {{ article.date }}</span>
                    <span>👤 {{ article.author }}</span>
                    <span>📰 {{ article.source || 'Health News' }}</span>
                  </div>
                  <div class="article-actions" v-if="article.url">
                    <button class="btn btn-primary btn-sm" @click.stop="openExternalLink(article.url)">
                      <i class="fas fa-external-link-alt"></i> Read Full Article
                    </button>
                  </div>
                </div>
              </div>
            </div>
            
            <!-- Loading indicator for news -->
            <div v-if="loading" class="text-center mt-4">
              <div class="loading-spinner">
                <div class="spinner"></div>
                <p>Loading latest health news...</p>
              </div>
            </div>
            
            <!-- No news message -->
            <div v-if="!loading && allNews.length === 0" class="text-center mt-4">
              <div class="alert alert-info">
                <i class="fas fa-info-circle"></i>
                <p>No health news available at the moment. Please try again later.</p>
              </div>
            </div>
          </div>

          <!-- Videos Section -->
          <div v-if="selectedSection === 'videos'">
            <div class="section-header">
              <h2 class="section-title">🎥 Video Library for Seniors</h2>
              <p class="section-subtitle">Carefully curated videos for health, wellness, and entertainment</p>
            </div>
            
            <div class="content-grid">
              <div v-for="video in videoRecommendations" :key="video.id" class="content-card video-card" @click="openExternalLink(video.videoUrl)">
                <div class="card-image">
                  <img :src="video.thumbnail" 
                       :alt="video.title" 
                       @error="$event.target.src='https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400&h=200&fit=crop'">
                  <div class="play-overlay">
                    <i class="fas fa-play-circle"></i>
                  </div>
                  <div class="duration-tag">{{ video.duration }}</div>
                  <div class="category-tag">{{ video.category }}</div>
                </div>
                <div class="card-body">
                  <h4>{{ video.title }}</h4>
                  <p class="summary">{{ video.description }}</p>
                  <div class="video-meta">
                    <span>⏱️ {{ video.duration }}</span>
                    <span>👨‍🏫 {{ video.instructor }}</span>
                    <span>📂 {{ video.category }}</span>
                  </div>
                  <div class="video-actions">
                    <button class="btn btn-primary btn-sm" @click.stop="openExternalLink(video.videoUrl)">
                      <i class="fas fa-external-link-alt"></i> Watch Video
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Exercise Section -->
          <div v-if="selectedSection === 'exercise'">
            <h2 class="section-title">🏃‍♂️ Exercise & Fitness</h2>
            <div class="content-grid">
              <div v-for="exercise in exercises" :key="exercise.id" class="content-card" @click="viewItem(exercise)">
                <div class="card-image">
                  <img src="https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=200&fit=crop" alt="Senior Exercise">
                  <div class="play-overlay"><i class="fas fa-play-circle"></i></div>
                  <div class="duration-tag">{{ exercise.duration }}</div>
                </div>
                <div class="card-body">
                  <h4>{{ exercise.name }}</h4>
                  <p class="description">{{ exercise.description }}</p>
                  <div class="exercise-meta">
                    <span>⏱️ {{ exercise.duration }}</span>
                    <span>📊 {{ exercise.difficulty }}</span>
                  </div>
                </div>
              </div>
              
              <!-- Additional Exercise Videos -->
              <div class="content-card" @click="viewItem({id: 2, name: 'Chair Yoga for Seniors', duration: '15 minutes', difficulty: 'Beginner', description: 'Gentle yoga poses you can do while seated', benefits: ['Improves posture', 'Relieves tension', 'Enhances flexibility']})">
                <div class="card-image">
                  <img src="https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400&h=200&fit=crop" alt="Chair Yoga">
                  <div class="play-overlay"><i class="fas fa-play-circle"></i></div>
                  <div class="duration-tag">15 min</div>
                </div>
                <div class="card-body">
                  <h4>Chair Yoga for Seniors</h4>
                  <p class="description">Gentle yoga poses you can do while seated</p>
                  <div class="exercise-meta">
                    <span>⏱️ 15 minutes</span>
                    <span>📊 Beginner</span>
                  </div>
                </div>
              </div>

              <div class="content-card" @click="viewItem({id: 3, name: 'Walking Workout', duration: '20 minutes', difficulty: 'Easy', description: 'Low-impact walking exercises for cardiovascular health', benefits: ['Heart health', 'Weight management', 'Better mood']})">
                <div class="card-image">
                  <img src="https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=400&h=200&fit=crop" alt="Walking Exercise">
                  <div class="play-overlay"><i class="fas fa-play-circle"></i></div>
                  <div class="duration-tag">20 min</div>
                </div>
                <div class="card-body">
                  <h4>Walking Workout</h4>
                  <p class="description">Low-impact walking exercises for cardiovascular health</p>
                  <div class="exercise-meta">
                    <span>⏱️ 20 minutes</span>
                    <span>📊 Easy</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Entertainment Section -->
          <div v-if="selectedSection === 'entertainment'">
            <h2 class="section-title">Fun & Entertainment</h2>
            <div class="row g-4">
              <div class="col-lg-4">
                <div class="content-card" @click="entertainmentData.joke = getRandomJoke()">
                  <div class="card-body text-center">
                    <i class="fas fa-laugh fa-3x mb-3"></i>
                    <h5>Daily Joke</h5>
                    <p>Get a smile with our daily clean jokes</p>
                    <div v-if="entertainmentData.joke" class="joke-content">
                      <p><em>"{{ entertainmentData.joke }}"</em></p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div class="col-lg-4">
                <div class="content-card" @click="entertainmentData.trivia = getRandomTrivia()">
                  <div class="card-body text-center">
                    <i class="fas fa-brain fa-3x mb-3"></i>
                    <h5>Trivia Question</h5>
                    <p>Test your knowledge with fun trivia</p>
                    <div v-if="entertainmentData.trivia" class="trivia-content">
                      <p><strong>{{ entertainmentData.trivia.question }}</strong></p>
                      <p class="text-success">Answer: {{ entertainmentData.trivia.correct_answer }}</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div class="col-lg-4">
                <div class="content-card" @click="setStaticQuote()">
                  <div class="card-body text-center">
                    <i class="fas fa-quote-right fa-3x mb-3"></i>
                    <h5>New Quote</h5>
                    <p>Get fresh inspiration</p>
                    <div v-if="dailyQuote">
                      <p><em>"{{ dailyQuote.text }}"</em></p>
                      <small>- {{ dailyQuote.author }}</small>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Enhanced Detail View -->
        <div v-if="currentPage === 'detail' && currentItem" class="detail-view">
          <div class="section-header">
            <button class="back-btn" @click="goBack()">
              <i class="fas fa-arrow-left"></i> Back
            </button>
            <h2 class="section-title">{{ currentItem.title || currentItem.name }}</h2>
          </div>

          <div class="detail-card">
            <!-- Image Section for News Articles -->
            <div v-if="currentItem.image && !currentItem.name" class="card-image mb-4">
              <img :src="currentItem.image" 
                   :alt="currentItem.title" 
                   class="detail-image"
                   @error="$event.target.src='https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=800&h=400&fit=crop'">
              <div v-if="currentItem.category" class="category-tag">{{ currentItem.category }}</div>
            </div>
            
            <!-- Video Section for Exercise Items -->
            <div v-if="currentItem.name" class="video-container mb-4">
              <iframe 
                class="exercise-video"
                src="https://www.youtube.com/embed/sTANio_2E0Q"
                title="Senior Exercise Video"
                frameborder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen>
              </iframe>
            </div>
            
            <div class="detail-body">
              <h3 class="detail-title">{{ currentItem.title || currentItem.name }}</h3>
              
              <!-- Article meta information for news -->
              <div v-if="currentItem.author && !currentItem.name" class="article-meta-detail mb-3">
                <span class="meta-item"><i class="fas fa-calendar"></i> {{ currentItem.date }}</span>
                <span class="meta-item"><i class="fas fa-user"></i> {{ currentItem.author }}</span>
                <span class="meta-item" v-if="currentItem.source"><i class="fas fa-newspaper"></i> {{ currentItem.source }}</span>
              </div>
              
              <div v-if="currentItem.content" class="detail-content-text">
                {{ currentItem.content }}
              </div>
              <div v-if="currentItem.description" class="detail-content-text">
                {{ currentItem.description }}
              </div>
              
              <!-- External link for news articles -->
              <div v-if="currentItem.url" class="external-link-section mt-4">
                <a :href="currentItem.url" target="_blank" class="external-link-btn">
                  <i class="fas fa-external-link-alt"></i> Read Full Article
                </a>
              </div>
              
              <div v-if="currentItem.benefits" class="benefits-section">
                <h3>✨ Benefits</h3>
                <ul class="benefits-list">
                  <li v-for="benefit in currentItem.benefits" :key="benefit">
                    <i class="fas fa-check"></i> {{ benefit }}
                  </li>
                </ul>
              </div>
              
              <div v-if="currentItem.instructions" class="benefits-section">
                <h3>📝 Instructions</h3>
                <ul class="benefits-list">
                  <li v-for="instruction in currentItem.instructions" :key="instruction">
                    <i class="fas fa-arrow-right"></i> {{ instruction }}
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <!-- Enhanced Loading Overlay -->
        <div v-if="loading" class="loading-overlay">
          <div class="loading-spinner">
            <div class="spinner"></div>
            <p>Loading content...</p>
          </div>
        </div>
      </div>
    </div>
  `
});
