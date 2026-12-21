import type { University, Scholarship, SeniorMentor, QuestionAnswer, UserAccount } from '../types/index.ts';
import { EXPANDED_REGIONAL_UNIVERSITIES } from './expandedRegionalUniversities.ts';
import { VERIFIED_SCHOLARSHIPS_CATALOG } from './verifiedScholarships.ts';

export const INITIAL_UNIVERSITIES: University[] = [
  {
    id: 'uni-vit-vellore',
    name: 'Vellore Institute of Technology',
    shortName: 'VIT Vellore',
    slug: 'vit-vellore',
    city: 'Vellore',
    state: 'Tamil Nadu',
    established: 1984,
    type: 'Deemed University',
    nirfRanking: 11,
    naacGrade: 'A++',
    logoUrl: 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?w=160&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
    campusSize: '372 Acres',
    officialWebsite: 'https://vit.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-10',
    overview: 'Consistently ranked among the top 15 engineering institutions in India by NIRF. VIT attracts hundreds of students from Nepal annually with state-of-the-art research laboratories, ABET-accredited engineering programs, and outstanding international placement records.',
    courses: [
      {
        id: 'vit-btech-cse',
        name: 'B.Tech in Computer Science & Engineering',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 198000,
        eligibility: 'NEB +2 Science (PCM) with minimum 60% aggregate (or 50% for SC/ST)',
        minPercentageNEB: 60,
        scholarshipUpTo: '25% to 50% SAARC merit waiver',
        seatsQuota: 'International / Direct Quota Available'
      },
      {
        id: 'vit-btech-ece',
        name: 'B.Tech in Electronics & Communication',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 176000,
        eligibility: 'NEB +2 Science (PCM) with minimum 60%',
        minPercentageNEB: 60,
        scholarshipUpTo: '30% SAARC Merit'
      },
      {
        id: 'vit-bba',
        name: 'Bachelor of Business Administration (BBA)',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 135000,
        eligibility: 'NEB +2 any stream with minimum 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: '20% Merit Waiver'
      },
      {
        id: 'vit-bca',
        name: 'Bachelor of Computer Applications (BCA)',
        degree: 'BCA',
        stream: 'Computer Applications & IT',
        duration: '3 Years',
        annualTuitionINR: 120000,
        eligibility: 'NEB +2 with Mathematics or Computer Science with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '25% Merit Waiver'
      },
      {
        id: 'vit-mtech-cse',
        name: 'M.Tech in Computer Science & Engineering',
        degree: 'M.Tech',
        stream: 'Engineering & Tech',
        duration: '2 Years',
        annualTuitionINR: 190000,
        eligibility: 'B.Tech / B.E / MCA / M.Sc in relevant field with min 60%',
        minPercentageNEB: 60,
        scholarshipUpTo: '30% SAARC Graduate Merit Scholarship'
      },
      {
        id: 'vit-mba',
        name: 'Master of Business Administration (MBA)',
        degree: 'MBA',
        stream: 'Management',
        duration: '2 Years',
        annualTuitionINR: 210000,
        eligibility: 'Bachelor Degree in any discipline with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: '25% International Tuition Concession'
      },
      {
        id: 'vit-mca',
        name: 'Master of Computer Applications (MCA)',
        degree: 'MCA',
        stream: 'Engineering & Tech',
        duration: '2 Years',
        annualTuitionINR: 145000,
        eligibility: 'BCA / B.Sc Computer Science / B.Sc with Math with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: '20% Merit Waiver'
      }
    ],
    hostelFeesAnnualINR: {
      nonAc: 68000,
      ac: 115000
    },
    messDetails: 'Specialized North Indian, South Indian, and special dietary mess blocks. Separate dining halls with pure vegetarian & non-veg counters.',
    facilities: [
      '24/7 Air-Conditioned Central Library',
      'High Performance Computing Cluster',
      'Multi-cuisine Food Courts',
      'Olympic-sized Swimming Pool & Indoor Stadium',
      'On-Campus Health Centre with Ambulances',
      'Dedicated International Relations Office'
    ],
    placementStats: {
      averagePackageLPA: 9.4,
      highestPackageLPA: 54.75, // Domestic
      highestDomesticPackageLPA: 54.75,
      highestInternationalPackageLPA: 102.0,
      highestDomesticPackageText: '₹54.75 LPA (Domestic)',
      highestInternationalPackageText: '₹1.02 Cr (International - Microsoft USA)',
      topRecruiters: ['Microsoft', 'Amazon', 'Qualcomm', 'Intel', 'JP Morgan Chase', 'TCS Ninja'],
      placementRatePercent: 94
    },
    scholarshipsAvailable: [
      'VIT SAARC Merit Scholarship (25-50% waiver)',
      'Undergraduate International Scholarship Scheme'
    ],
    admissionDeadlines: {
      session: '2027-2028 Intake Open',
      deadlineDate: '',
      isOngoing: true
    },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 180,
      nepaliAssociation: 'Nepali Students Cultural Wing VIT',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'VIT International Admissions Bulletin 2026'
  },
  {
    id: 'uni-mahe-manipal',
    name: 'Manipal Academy of Higher Education',
    shortName: 'MAHE Manipal',
    slug: 'mahe-manipal',
    city: 'Manipal',
    state: 'Karnataka',
    established: 1953,
    type: 'Deemed University',
    nirfRanking: 6,
    naacGrade: 'A++',
    logoUrl: 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?w=160&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=1200&auto=format&fit=crop&q=80',
    campusSize: '313 Acres',
    officialWebsite: 'https://manipal.edu',
    verifiedStatus: true,
    verifiedDate: '2026-03-12',
    overview: 'An Institution of Eminence deemed to be University. Kasturba Medical College (KMC) and Manipal Institute of Technology (MIT) are legendary institutions with strong cultural and academic bonds to Nepal, including a vast Nepali alumni network worldwide.',
    courses: [
      {
        id: 'mahe-btech-cse',
        name: 'B.Tech Computer Science & Engineering',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 325000,
        eligibility: 'NEB +2 Science with Physics, Math & Chemistry min 60%',
        minPercentageNEB: 60,
        scholarshipUpTo: 'MAHE International Merit (up to 20%)',
        seatsQuota: 'International Admissions Desk'
      },
      {
        id: 'mahe-bsc-nursing',
        name: 'B.Sc Nursing',
        degree: 'BSc Nursing',
        stream: 'Medicine & Health',
        duration: '4 Years',
        annualTuitionINR: 155000,
        eligibility: 'NEB +2 Science (PCB) with min 50% in aggregate',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Need-based concession available'
      },
      {
        id: 'mahe-bpharm',
        name: 'Bachelor of Pharmacy (B.Pharm)',
        degree: 'B.Pharm',
        stream: 'Medicine & Health',
        duration: '4 Years',
        annualTuitionINR: 245000,
        eligibility: 'NEB +2 Science (PCM or PCB) with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'KMC Academic Award'
      },
      {
        id: 'mahe-bba',
        name: 'BBA (Honors) Professional',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 210000,
        eligibility: 'NEB +2 any discipline with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Merit List Scholarship'
      }
    ],
    hostelFeesAnnualINR: {
      nonAc: 82000,
      ac: 138000
    },
    messDetails: 'High-hygiene ISO certified hostel cafeterias with dedicated North Indian, Continental, and South Indian stations.',
    facilities: [
      'Marena 6-storey Indoor Sports Complex',
      'Tertiary Care Teaching Hospital (KMC)',
      'High-speed Wi-Fi across scenic coastal campus',
      'Simulation & Virtual Anatomy Labs',
      'Vibrant Nepali Student Community'
    ],
    placementStats: {
      averagePackageLPA: 10.8,
      highestPackageLPA: 54.7,
      highestDomesticPackageLPA: 54.7,
      highestInternationalPackageLPA: 85.0,
      highestDomesticPackageText: '₹54.70 LPA (Domestic)',
      highestInternationalPackageText: '₹85.00 LPA (International - UK/Europe)',
      topRecruiters: ['Google', 'Goldman Sachs', 'Cisco', 'Deloitte', 'Pfizer', 'Novartis'],
      placementRatePercent: 93
    },
    scholarshipsAvailable: [
      'Scholarships for Academy of General Education Students',
      'Freeship and Merit-cum-Means Scholarships'
    ],
    admissionDeadlines: {
      session: '2027-2028 Intake Open',
      deadlineDate: '',
      isOngoing: true
    },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 220,
      nepaliAssociation: 'Manipal Nepali Society',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'MAHE Manipal Admissions Office 2026'
  },
  {
    id: 'uni-chandigarh-cu',
    name: 'Chandigarh University',
    shortName: 'CU Punjab',
    slug: 'chandigarh-university',
    city: 'Mohali',
    state: 'Punjab',
    established: 2012,
    type: 'Private University',
    nirfRanking: 27,
    naacGrade: 'A+',
    logoUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=160&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?w=1200&auto=format&fit=crop&q=80',
    campusSize: '200 Acres',
    officialWebsite: 'https://cuchd.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-05',
    overview: 'One of the fastest-growing universities in North India, heavily favored by Nepali students due to accessible fee structures, easy highway and rail access from Nepal border points (Birgunj, Nepalgunj, Banbasa), and generous CUCET academic scholarships up to 50%.',
    courses: [
      {
        id: 'cu-btech-cse',
        name: 'B.Tech in Artificial Intelligence & Machine Learning',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 160000,
        eligibility: 'NEB +2 Science (PCM) with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Up to 50% CUCET Nepal Scholarship',
        seatsQuota: 'Open for Nepali Citizens'
      },
      {
        id: 'cu-bba',
        name: 'Bachelor of Business Administration (BBA)',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 110000,
        eligibility: 'NEB +2 with min 50% in any stream',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Up to 40% based on +2 marks'
      },
      {
        id: 'cu-bca',
        name: 'Bachelor of Computer Applications (BCA)',
        degree: 'BCA',
        stream: 'Engineering & Tech',
        duration: '3 Years',
        annualTuitionINR: 105000,
        eligibility: 'NEB +2 with Mathematics/Computer, min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '30% Academic Waiver'
      },
      {
        id: 'cu-bsc-nursing',
        name: 'B.Sc Nursing',
        degree: 'BSc Nursing',
        stream: 'Medicine & Health',
        duration: '4 Years',
        annualTuitionINR: 135000,
        eligibility: 'NEB +2 Science with Biology (PCB), min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Merit Assistance'
      },
      {
        id: 'cu-diploma-cse',
        name: 'Diploma in Computer Science & Engineering (Polytechnic)',
        degree: 'Diploma',
        stream: 'Engineering & Tech',
        duration: '3 Years',
        annualTuitionINR: 75000,
        eligibility: 'Class 10 (SEE) with Mathematics & Science min 45%',
        minPercentageNEB: 45,
        scholarshipUpTo: '30% Special Polytechnic Scholarship'
      },
      {
        id: 'cu-diploma-mech',
        name: 'Diploma in Mechanical Engineering',
        degree: 'Diploma',
        stream: 'Engineering & Tech',
        duration: '3 Years',
        annualTuitionINR: 70000,
        eligibility: 'Class 10 (SEE) passed with min 45%',
        minPercentageNEB: 45,
        scholarshipUpTo: '25% Tuition Waiver'
      },
      {
        id: 'cu-mba',
        name: 'Master of Business Administration (MBA)',
        degree: 'MBA',
        stream: 'Management',
        duration: '2 Years',
        annualTuitionINR: 155000,
        eligibility: 'Graduation in any discipline with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Up to 40% CUCET Postgraduate Scholarship'
      },
      {
        id: 'cu-mca',
        name: 'Master of Computer Applications (MCA Cloud & DevOps)',
        degree: 'MCA',
        stream: 'Engineering & Tech',
        duration: '2 Years',
        annualTuitionINR: 120000,
        eligibility: 'BCA / B.Sc Computer Science / B.Tech with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '30% Merit Waiver'
      }
    ],
    hostelFeesAnnualINR: {
      nonAc: 62000,
      ac: 88000
    },
    messDetails: 'Dedicated North Indian mess with dal-bhat-tarkari daily options favored by Nepali students. Unlimited meal service.',
    facilities: [
      'Over 30 Industry-Sponsored Innovation Labs (IBM, Microsoft)',
      'Extensive Sports Grounds & Gymnasiums',
      'Free Wi-Fi across campus and hostel towers',
      'Direct Banking & ATM centers on campus',
      'Nepali Student Helpdesk & Festivals Celebration'
    ],
    placementStats: {
      averagePackageLPA: 7.2,
      highestPackageLPA: 54.75,
      highestDomesticPackageLPA: 54.75,
      highestInternationalPackageLPA: 170.0,
      highestDomesticPackageText: '₹54.75 LPA (Domestic)',
      highestInternationalPackageText: '₹1.70 Cr (International - US Global Offer)',
      topRecruiters: ['Wipro', 'Capgemini', 'IBM', 'Amazon', 'Cognizant', 'Flipkart'],
      placementRatePercent: 91
    },
    scholarshipsAvailable: [
      'CUCET Scholarship for International / Nepal Students (15% to 50%)',
      'COVID-19 Warriors & Single Girl Child concession'
    ],
    admissionDeadlines: {
      session: '2027-2028 Intake Open',
      deadlineDate: '',
      isOngoing: true
    },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 420,
      nepaliAssociation: 'Nepali Students Welfare Society CU',
      equivalenceSupport: true,
      borderPickupAvailable: true
    },
    isSampleData: true,
    dataSource: 'Chandigarh University International Relations 2026'
  },
  {
    id: 'uni-sharda-greaternoida',
    name: 'Sharda University',
    shortName: 'Sharda University',
    slug: 'sharda-university',
    city: 'Greater Noida',
    state: 'Uttar Pradesh',
    established: 2009,
    type: 'Private University',
    nirfRanking: 86,
    naacGrade: 'A+',
    logoUrl: 'https://images.unsplash.com/photo-1564981797816-1043664bf78d?w=160&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=1200&auto=format&fit=crop&q=80',
    campusSize: '63 Acres',
    officialWebsite: 'https://sharda.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-01',
    overview: 'Located in the Delhi NCR educational hub, Sharda University hosts one of the largest communities of Nepali students in India (>450 students). Offers special SAARC tuition waivers, multi-specialty 1200-bed on-campus Sharda Hospital for medical/nursing students, and seamless TU/AIU equivalence guidance.',
    courses: [
      {
        id: 'sharda-btech-cse',
        name: 'B.Tech in Computer Science & Engineering',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 175000,
        eligibility: 'NEB +2 Science (PCM) with minimum 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: '20% to 50% SAARC Fee Waiver',
        seatsQuota: 'SAARC Dedicated Quota'
      },
      {
        id: 'sharda-bba',
        name: 'Bachelor of Business Administration (BBA - Global)',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 130000,
        eligibility: 'NEB +2 with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '25% SAARC Waiver'
      },
      {
        id: 'sharda-bsc-nursing',
        name: 'B.Sc Nursing (Sharda School of Nursing)',
        degree: 'BSc Nursing',
        stream: 'Medicine & Health',
        duration: '4 Years',
        annualTuitionINR: 165000,
        eligibility: 'NEB +2 Science (PCB) with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'SAARC Special Concession'
      },
      {
        id: 'sharda-bpharm',
        name: 'Bachelor of Pharmacy (B.Pharm)',
        degree: 'B.Pharm',
        stream: 'Medicine & Health',
        duration: '4 Years',
        annualTuitionINR: 170000,
        eligibility: 'NEB +2 Science with min 50% in PCM/PCB',
        minPercentageNEB: 50,
        scholarshipUpTo: '20% SAARC Waiver'
      }
    ],
    hostelFeesAnnualINR: {
      nonAc: 75000,
      ac: 110000
    },
    messDetails: 'Specialized international mess with round-the-clock cafeteria, separate veg and non-veg sections.',
    facilities: [
      '1200-Bed Super Specialty Teaching Hospital',
      'Central Library with over 1.5 Lakh volumes',
      'Incubation Center for student startups',
      'Dedicated International Student Lounge',
      'Direct Delhi Metro connectivity to Knowledge Park II'
    ],
    placementStats: {
      averagePackageLPA: 6.8,
      highestPackageLPA: 45.0,
      highestDomesticPackageLPA: 45.0,
      highestInternationalPackageLPA: 100.0,
      highestDomesticPackageText: '₹45.00 LPA (Domestic)',
      highestInternationalPackageText: '₹1.00 Cr (International - Germany)',
      topRecruiters: ['Cognizant', 'HCL', 'Wipro', 'Tech Mahindra', 'Apollo Hospitals', 'Max Healthcare'],
      placementRatePercent: 88
    },
    scholarshipsAvailable: [
      'SAARC Special Merit Scholarship (20% to 50% waiver on tuition)',
      'Sports and Cultural Excellence Scholarship'
    ],
    admissionDeadlines: {
      session: '2027-2028 Intake Open',
      deadlineDate: '',
      isOngoing: true
    },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 460,
      nepaliAssociation: 'Nepali Students Association Sharda (NSAS)',
      equivalenceSupport: true,
      borderPickupAvailable: true
    },
    isSampleData: true,
    dataSource: 'Sharda Global Admissions Division 2026'
  },
  {
    id: 'uni-lpu-punjab',
    name: 'Lovely Professional University',
    shortName: 'LPU Punjab',
    slug: 'lovely-professional-university',
    city: 'Phagwara',
    state: 'Punjab',
    established: 2005,
    type: 'Private University',
    nirfRanking: 27,
    naacGrade: 'A++',
    logoUrl: 'https://images.unsplash.com/photo-1571260899304-425eee4c7efc?w=160&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?w=1200&auto=format&fit=crop&q=80',
    campusSize: '600+ Acres',
    officialWebsite: 'https://lpu.in',
    verifiedStatus: true,
    verifiedDate: '2026-02-28',
    overview: 'One of the largest single-campus universities in India, home to students from over 50 countries including an active population of 500+ students from Nepal. Features exceptional sports facilities, massive annual tech fests, and strong industry linkages.',
    courses: [
      {
        id: 'lpu-btech-cse',
        name: 'B.Tech in Computer Science & Engineering',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 180000,
        eligibility: 'NEB +2 Science (PCM) with min 55% or LPUNEST',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Up to 40% LPUNEST Scholarship for Nepal',
        seatsQuota: 'International Quota'
      },
      {
        id: 'lpu-bba-mba',
        name: 'Integrated BBA - MBA',
        degree: 'BBA',
        stream: 'Management',
        duration: '4 Years',
        annualTuitionINR: 140000,
        eligibility: 'NEB +2 any stream min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Up to 35% based on Board percentage'
      },
      {
        id: 'lpu-bsc-nursing',
        name: 'B.Sc Nursing',
        degree: 'BSc Nursing',
        stream: 'Medicine & Health',
        duration: '4 Years',
        annualTuitionINR: 145000,
        eligibility: 'NEB +2 Science (PCB) min 45%',
        minPercentageNEB: 45,
        scholarshipUpTo: '25% Academic Assistance'
      },
      {
        id: 'lpu-ballb',
        name: 'B.A. LL.B. (Honors)',
        degree: 'BA LLB',
        stream: 'Law & Humanities',
        duration: '5 Years',
        annualTuitionINR: 135000,
        eligibility: 'NEB +2 with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '30% Merit Waiver'
      }
    ],
    hostelFeesAnnualINR: {
      nonAc: 60000,
      ac: 85000
    },
    messDetails: 'Multiple mess halls providing North Indian, South Indian, and Nepali taste preferences. Student cooperative run mess also present.',
    facilities: [
      'Huge 600-acre residential campus with in-house shopping mall',
      'Indoor Olympic swimming pool & synthetic athletic track',
      'Hospital with round-the-clock emergency care',
      'High-speed Wi-Fi and automated laundry services',
      'Nepali Dashain and Tihar mega festivals organized on campus'
    ],
    placementStats: {
      averagePackageLPA: 7.0,
      highestPackageLPA: 64.0,
      topRecruiters: ['Google', 'Microsoft', 'Capgemini', 'Bosch', 'Infosys'],
      placementRatePercent: 90
    },
    scholarshipsAvailable: [
      'LPUNEST Nepal Scholarship Scheme (15% to 50% waiver)',
      'Need-based financial aid for underprivileged students'
    ],
    admissionDeadlines: {
      session: '2027-2028 Intake Open',
      deadlineDate: '',
      isOngoing: true
    },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 520,
      nepaliAssociation: 'Nepali Students Association LPU',
      equivalenceSupport: true,
      borderPickupAvailable: true
    },
    isSampleData: true,
    dataSource: 'LPU International Division 2026'
  },
  {
    id: 'uni-srm-chennai',
    name: 'SRM Institute of Science and Technology (Kattankulathur Main Campus, Chennai, Tamil Nadu)',
    shortName: 'SRM Kattankulathur (Main)',
    slug: 'srm-kattankulathur-chennai',
    city: 'Chennai',
    state: 'Tamil Nadu',
    established: 1985,
    type: 'Deemed University',
    nirfRanking: 18,
    naacGrade: 'A++',
    logoUrl: 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?w=160&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80',
    campusSize: '250 Acres',
    officialWebsite: 'https://srmist.edu.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-08',
    overview: 'A top-ranked private deemed university with a sprawling 250-acre main campus at Kattankulathur, Chennai. Popular for engineering, biotechnology, medicine, and management programs with an active cohort of international students from SAARC countries.',
    courses: [
      {
        id: 'srm-btech-cse',
        name: 'B.Tech Computer Science & Engineering',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 260000,
        eligibility: 'NEB +2 Science (PCM) with min 60%',
        minPercentageNEB: 60,
        scholarshipUpTo: 'SRM SAARC Merit Scheme (up to 35%)',
        seatsQuota: 'International Admissions Desk'
      },
      {
        id: 'srm-bba',
        name: 'Bachelor of Business Administration (BBA)',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 125000,
        eligibility: 'NEB +2 in any stream with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '25% Merit Waiver'
      },
      {
        id: 'srm-bpharm',
        name: 'Bachelor of Pharmacy (B.Pharm)',
        degree: 'B.Pharm',
        stream: 'Medicine & Health',
        duration: '4 Years',
        annualTuitionINR: 195000,
        eligibility: 'NEB +2 Science with min 50% in PCM/PCB',
        minPercentageNEB: 50,
        scholarshipUpTo: '25% SAARC Waiver'
      }
    ],
    hostelFeesAnnualINR: {
      nonAc: 72000,
      ac: 125000
    },
    messDetails: 'Wide selection of dietary cuisines including North Indian, South Indian, and special continental mess counters.',
    facilities: [
      'Hi-Tech Central Research Facility',
      'Over 200 Smart Interactive Classrooms',
      'On-Campus Railway Station (Kattankulathur)',
      '1500-Bed SRM Medical College Hospital',
      'Vibrant sports arenas and auditoriums'
    ],
    placementStats: {
      averagePackageLPA: 8.5,
      highestPackageLPA: 110.0,
      topRecruiters: ['Amazon', 'Microsoft', 'Barclays', 'Optum', 'TCS Digital'],
      placementRatePercent: 92
    },
    scholarshipsAvailable: [
      'SRM SAARC Students Scholarship (25-50%)',
      'Founder’s Merit Scholarship'
    ],
    admissionDeadlines: {
      session: '2027-2028 Intake Open',
      deadlineDate: '',
      isOngoing: true
    },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 160,
      nepaliAssociation: 'SRM Nepali Students Brotherhood',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'SRM Directorate of International Relations 2026'
  },
  {
    id: 'uni-srm-ramapuram',
    name: 'SRM Institute of Science and Technology (Ramapuram Campus, Chennai, Tamil Nadu)',
    shortName: 'SRM Ramapuram',
    slug: 'srm-ramapuram-chennai',
    city: 'Chennai',
    state: 'Tamil Nadu',
    established: 2004,
    type: 'Deemed University',
    nirfRanking: 42,
    naacGrade: 'A++',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
    campusSize: '27 Acres',
    officialWebsite: 'https://srmrmp.edu.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-10',
    overview: 'Located right inside Chennai city at Ramapuram, this urban SRMIST campus offers premier B.Tech, Architecture, Dental (BDS/MDS), and Management programs with accessible tuition fees and strong IT corridor placements.',
    courses: [
      {
        id: 'srm-rmp-btech-cse',
        name: 'B.Tech Computer Science & Engineering (AI & ML)',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 215000,
        eligibility: 'NEB +2 Science (PCM) with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Up to 35% SAARC Merit Waiver'
      },
      {
        id: 'srm-rmp-bca',
        name: 'Bachelor of Computer Applications (BCA)',
        degree: 'BCA',
        stream: 'Computer Applications & IT',
        duration: '3 Years',
        annualTuitionINR: 115000,
        eligibility: 'NEB +2 with Mathematics/Computer, min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '25% SAARC Merit Waiver'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 68000, ac: 115000 },
    messDetails: 'North Indian & South Indian hygienic mess blocks with vegetarian and non-vegetarian counters.',
    facilities: ['City-Center IT Corridor Access', 'Dental College & Hospital', 'AI & Cloud Computing Labs', 'AC & Non-AC Hostels'],
    placementStats: {
      averagePackageLPA: 7.4,
      highestPackageLPA: 45.0,
      topRecruiters: ['TCS', 'Cognizant', 'Wipro', 'Amazon', 'Zoho'],
      placementRatePercent: 90
    },
    scholarshipsAvailable: ['SRM SAARC Merit Scholarship (25-35%)', 'NEB +2 Merit Waiver'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 65,
      nepaliAssociation: 'SRM Ramapuram Nepali Student Circle',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'SRM Directorate of International Relations 2026'
  },
  {
    id: 'uni-srm-vadapalani',
    name: 'SRM Institute of Science and Technology (Vadapalani Campus, Chennai, Tamil Nadu)',
    shortName: 'SRM Vadapalani',
    slug: 'srm-vadapalani-chennai',
    city: 'Chennai',
    state: 'Tamil Nadu',
    established: 2009,
    type: 'Deemed University',
    nirfRanking: 46,
    naacGrade: 'A++',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
    campusSize: 'City Tech Campus',
    officialWebsite: 'https://srmistvdp.edu.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-10',
    overview: 'SRMIST Vadapalani City Campus in central Chennai features fully air-conditioned classrooms, direct Chennai Metro connectivity, and specialized Engineering, Management, and Commerce faculties.',
    courses: [
      {
        id: 'srm-vdp-btech-cse',
        name: 'B.Tech Computer Science & Business Systems',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 225000,
        eligibility: 'NEB +2 Science (PCM) with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Up to 30% SAARC Merit Waiver'
      },
      {
        id: 'srm-vdp-bba',
        name: 'Bachelor of Business Administration (BBA)',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 120000,
        eligibility: 'NEB +2 any stream with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '25% Merit Waiver'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 70000, ac: 118000 },
    messDetails: 'Dedicated North Indian and South Indian dining halls with wholesome meals.',
    facilities: ['100% Central AC Smart Classrooms', 'Direct Metro Rail Connectivity', 'SIMS Multi-Specialty Hospital on Campus', 'Modern Robotics Labs'],
    placementStats: {
      averagePackageLPA: 7.2,
      highestPackageLPA: 42.5,
      topRecruiters: ['Infosys', 'HCL', 'Accenture', 'Deloitte', 'IBM'],
      placementRatePercent: 89
    },
    scholarshipsAvailable: ['SRM SAARC Tuition Waiver', 'Academic Excellence Grant'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 45,
      nepaliAssociation: 'SRM Chennai Nepali Students Network',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'SRM Directorate of International Relations 2026'
  },
  {
    id: 'uni-srm-ncr-ghaziabad',
    name: 'SRM Institute of Science and Technology (NCR Campus, Ghaziabad, Uttar Pradesh)',
    shortName: 'SRM NCR Ghaziabad',
    slug: 'srm-ncr-ghaziabad',
    city: 'Ghaziabad',
    state: 'Uttar Pradesh',
    established: 1997,
    type: 'Deemed University',
    nirfRanking: 52,
    naacGrade: 'A++',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=1200&auto=format&fit=crop&q=80',
    campusSize: '27 Acres',
    officialWebsite: 'https://srmup.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-10',
    overview: 'SRMIST Delhi-NCR Campus at Modinagar, Ghaziabad (Uttar Pradesh) offers the prestigious SRMIST degree in North India with easy rail/road access from Nepal borders (Raxaul, Gorakhpur, Sunauli) and affordable tuition fees.',
    courses: [
      {
        id: 'srm-ncr-btech-cse',
        name: 'B.Tech Computer Science & Engineering',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 185000,
        eligibility: 'NEB +2 Science (PCM) with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Up to 40% SAARC Merit Waiver'
      },
      {
        id: 'srm-ncr-bpharm',
        name: 'Bachelor of Pharmacy (B.Pharm - PCI Approved)',
        degree: 'B.Pharm',
        stream: 'Pharmacy',
        duration: '4 Years',
        annualTuitionINR: 140000,
        eligibility: 'NEB +2 Science (PCM/PCB) with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '30% SAARC Merit Waiver'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 65000, ac: 105000 },
    messDetails: 'North Indian & Nepali taste-friendly mess (Roti, Steamed Rice, Dal, Paneer & Chicken specials).',
    facilities: ['Delhi-Meerut RRTS Rapid Metro Access', 'Central Innovation & AI Labs', 'Boys & Girls Secure Hostels', 'Sports Complex'],
    placementStats: {
      averagePackageLPA: 7.0,
      highestPackageLPA: 44.0,
      topRecruiters: ['Amazon', 'TCS', 'Wipro', 'Capgemini', 'Cognizant'],
      placementRatePercent: 89
    },
    scholarshipsAvailable: ['SRM North India SAARC Scholarship (25-40%)', 'NEB +2 Merit Concession'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 110,
      nepaliAssociation: 'SRM NCR Nepali Students Society',
      equivalenceSupport: true,
      borderPickupAvailable: true
    },
    isSampleData: true,
    dataSource: 'SRM NCR International Admissions 2026'
  },
  {
    id: 'uni-srm-ap-amaravati',
    name: 'SRM University, AP (Amaravati, Andhra Pradesh)',
    shortName: 'SRM University AP',
    slug: 'srm-university-ap-amaravati',
    city: 'Amaravati',
    state: 'Andhra Pradesh',
    established: 2017,
    type: 'Private University',
    nirfRanking: 48,
    naacGrade: 'A+',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80',
    campusSize: '200 Acres',
    officialWebsite: 'https://srmap.edu.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-11',
    overview: 'A world-class research-intensive university in Andhra Pradesh capital region designed by Perkins+Will (USA), featuring collaborations with MIT, UC Berkeley, and generous 25%–75% SAARC merit scholarships for Nepali students.',
    courses: [
      {
        id: 'srm-ap-btech-cse',
        name: 'B.Tech Computer Science & Engineering',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 200000,
        eligibility: 'NEB +2 Science (PCM) with min 60%',
        minPercentageNEB: 60,
        scholarshipUpTo: 'Up to 75% SRM AP SAARC Merit Scholarship'
      },
      {
        id: 'srm-ap-bba',
        name: 'BBA (Honours) International Business',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 155000,
        eligibility: 'NEB +2 any stream with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Up to 50% SAARC Waiver'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 70000, ac: 115000 },
    messDetails: 'Dedicated North Indian & Continental dining counters with hygienic 4-meal plan.',
    facilities: ['Perkins+Will Designed Smart Campus', 'Next-Gen Research & Semiconductor Labs', 'International Hostels', 'Global Semester Abroad Track'],
    placementStats: {
      averagePackageLPA: 9.9,
      highestPackageLPA: 50.0,
      topRecruiters: ['PayPal', 'Amazon', 'Marvell', 'kvp', 'Deloitte'],
      placementRatePercent: 93
    },
    scholarshipsAvailable: ['SRM AP SAARC Merit Scholarship (25% to 75%)', 'Embassy COMPEX Compatible'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 85,
      nepaliAssociation: 'Nepali Students Association SRM AP',
      equivalenceSupport: true,
      borderPickupAvailable: true
    },
    isSampleData: true,
    dataSource: 'SRM AP International Directorate 2026'
  },
  {
    id: 'uni-srm-sonepat-haryana',
    name: 'SRM University, Delhi-NCR (Sonepat, Haryana)',
    shortName: 'SRM Sonepat (Delhi-NCR)',
    slug: 'srm-university-sonepat-haryana',
    city: 'Sonepat',
    state: 'Haryana',
    established: 2013,
    type: 'Private University',
    nirfRanking: 85,
    naacGrade: 'A+',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
    campusSize: '47.68 Acres',
    officialWebsite: 'https://srmuniversity.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-11',
    overview: 'Located in Rajiv Gandhi Education City, Sonepat (Delhi-NCR), SRM University Delhi-NCR is AIU & UGC recognized and offers specialized B.Tech (IBM/Xebia collaborations), Law, Management, and Hotel Management programs.',
    courses: [
      {
        id: 'srm-snp-btech-cse',
        name: 'B.Tech CSE (Data Science & AI with IBM)',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 175000,
        eligibility: 'NEB +2 Science (PCM) with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Up to 50% Chancellor SAARC Scholarship'
      },
      {
        id: 'srm-snp-ballb',
        name: 'B.A. LL.B. (Honours) - BCI Approved',
        degree: 'BA LLB',
        stream: 'Law & Humanities',
        duration: '5 Years',
        annualTuitionINR: 135000,
        eligibility: 'NEB +2 any stream with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '30% SAARC Merit Waiver'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 65000, ac: 105000 },
    messDetails: 'North Indian & Nepali friendly mess serving fresh dal-bhat-roti-sabzi and evening snacks.',
    facilities: ['Rajiv Gandhi Education City Hub', 'IBM & Xebia Center of Excellence', 'Moot Court & Law Library', '24/7 Medical & Security'],
    placementStats: {
      averagePackageLPA: 6.8,
      highestPackageLPA: 50.0,
      topRecruiters: ['IBM', 'Xebia', 'TCS', 'Infosys', 'Cognizant'],
      placementRatePercent: 88
    },
    scholarshipsAvailable: ['SRM Chancellor SAARC Scholarship (25-50%)', 'NEB +2 GPA Concession'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 90,
      nepaliAssociation: 'SRM Sonepat Nepali Student Wing',
      equivalenceSupport: true,
      borderPickupAvailable: true
    },
    isSampleData: true,
    dataSource: 'SRM Sonepat International Admissions 2026'
  },
  {
    id: 'uni-srm-sikkim-gangtok',
    name: 'SRM University, Sikkim (Gangtok, Sikkim)',
    shortName: 'SRM Sikkim (Gangtok)',
    slug: 'srm-university-sikkim-gangtok',
    city: 'Gangtok',
    state: 'Sikkim',
    established: 2013,
    type: 'Private University',
    nirfRanking: 95,
    naacGrade: 'A+',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
    campusSize: 'Hill Campus',
    officialWebsite: 'https://srmus.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-11',
    overview: 'Situated in Tadong, Gangtok (Sikkim) right next to eastern Nepal (Kakarbhitta/Ilam border), SRM University Sikkim offers a familiar Himalayan climate, Nepali-speaking local culture, and affordable IT, Management, and Hospitality degrees.',
    courses: [
      {
        id: 'srm-skm-bca',
        name: 'Bachelor of Computer Applications (BCA) / B.Sc IT',
        degree: 'BCA',
        stream: 'Computer Applications & IT',
        duration: '3 Years',
        annualTuitionINR: 95000,
        eligibility: 'NEB +2 any stream with min 45%',
        minPercentageNEB: 45,
        scholarshipUpTo: 'Up to 40% SAARC / Neighboring State Waiver'
      },
      {
        id: 'srm-skm-bba',
        name: 'BBA / B.Sc Hospitality & Tourism Management',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 90000,
        eligibility: 'NEB +2 any stream with min 45%',
        minPercentageNEB: 45,
        scholarshipUpTo: '30% SAARC Merit Concession'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 58000, ac: 82000 },
    messDetails: 'Authentic Himalayan & Nepali cuisine mess in Gangtok with warm dining halls.',
    facilities: ['Proximity to Eastern Nepal (Kakarbhitta Border)', 'Nepali-Speaking Cultural Environment', 'Hospitality & IT Labs', 'Scenic Gangtok Campus'],
    placementStats: {
      averagePackageLPA: 5.5,
      highestPackageLPA: 18.0,
      topRecruiters: ['Taj Hotels', 'Marriott', 'Wipro', 'TCS', 'HDFC Bank'],
      placementRatePercent: 86
    },
    scholarshipsAvailable: ['SRM Sikkim SAARC Special Concession (25-40%)', 'Eastern Himalayan Merit Grant'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 140,
      nepaliAssociation: 'SRM Gangtok Nepali Students Union',
      equivalenceSupport: true,
      borderPickupAvailable: true
    },
    isSampleData: true,
    dataSource: 'SRM University Sikkim Admissions 2026'
  },
  {
    id: 'uni-christ-bangalore',
    name: 'Christ (Deemed to be University)',
    shortName: 'Christ University',
    slug: 'christ-university-bangalore',
    city: 'Bengaluru',
    state: 'Karnataka',
    established: 1969,
    type: 'Deemed University',
    nirfRanking: 60,
    naacGrade: 'A+',
    logoUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=160&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1200&auto=format&fit=crop&q=80',
    campusSize: '75 Acres (Main Campus)',
    officialWebsite: 'https://christuniversity.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-02',
    overview: 'Centrally located in Bangalore, India’s Silicon Valley. Renowned for rigorous academics, high professionalism, exceptional commerce and management programs (BBA, B.Com, MBA), and strong industry internships.',
    courses: [
      {
        id: 'christ-bba',
        name: 'Bachelor of Business Administration (BBA Finance & IB)',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 230000,
        eligibility: 'NEB +2 in any discipline with min 60% aggregate',
        minPercentageNEB: 60,
        scholarshipUpTo: 'Merit-cum-means scholarship after 1st year',
        seatsQuota: 'International Admissions'
      },
      {
        id: 'christ-bca',
        name: 'Bachelor of Computer Applications (BCA)',
        degree: 'BCA',
        stream: 'Engineering & Tech',
        duration: '3 Years',
        annualTuitionINR: 165000,
        eligibility: 'NEB +2 with Mathematics/Computer, min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Merit Scholarship'
      },
      {
        id: 'christ-ballb',
        name: 'B.A. LL.B. (Honors) - School of Law',
        degree: 'BA LLB',
        stream: 'Law & Humanities',
        duration: '5 Years',
        annualTuitionINR: 215000,
        eligibility: 'NEB +2 any stream with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Dean’s Honor List Scholarship'
      }
    ],
    hostelFeesAnnualINR: {
      nonAc: 65000,
      ac: 105000
    },
    messDetails: 'High-standard dining facilities, multiple cafeterias with South & North Indian, continental and vegetarian food.',
    facilities: [
      'State-of-the-art libraries with international research access',
      'Finance & Bloomberg Terminal Lab',
      'Moot Court Hall for Law Students',
      'Auditoriums and cultural spaces',
      'Dedicated counseling and international student cell'
    ],
    placementStats: {
      averagePackageLPA: 7.8,
      highestPackageLPA: 21.4,
      topRecruiters: ['EY', 'PwC', 'KPMG', 'Deloitte', 'DE Shaw', 'Target'],
      placementRatePercent: 91
    },
    scholarshipsAvailable: [
      'Alumni Association Need-cum-Merit Scholarship',
      'Bishop Jonas Thaliath Scholarship'
    ],
    admissionDeadlines: {
      session: '2027-2028 Intake Open',
      deadlineDate: '',
      isOngoing: true
    },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 95,
      nepaliAssociation: 'Nepali Students at Christ',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'Christ University Office of International Admissions 2026'
  },
  {
    id: 'uni-symbiosis-pune',
    name: 'Symbiosis International (Deemed University)',
    shortName: 'Symbiosis Pune',
    slug: 'symbiosis-international-pune',
    city: 'Pune',
    state: 'Maharashtra',
    established: 1971,
    type: 'Deemed University',
    nirfRanking: 32,
    naacGrade: 'A++',
    logoUrl: 'https://images.unsplash.com/photo-1564981797816-1043664bf78d?w=160&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
    campusSize: '300+ Acres (Lavale Campus)',
    officialWebsite: 'https://siu.edu.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-04',
    overview: 'Motto: "Promoting International Understanding through Quality Education". Symbiosis was founded specifically as a home away from home for international students. Excellent destination for Nepali students pursuing Management, Law (SLS), Mass Communication, and Computer Studies.',
    courses: [
      {
        id: 'symbiosis-bba',
        name: 'Bachelor of Business Administration (SCMS Pune)',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 340000,
        eligibility: 'NEB +2 in any stream with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'SCIE International Student Scholarship',
        seatsQuota: 'International Student Category (SCIE)'
      },
      {
        id: 'symbiosis-bca',
        name: 'Bachelor of Computer Applications (SICSR Pune)',
        degree: 'BCA',
        stream: 'Engineering & Tech',
        duration: '3 Years',
        annualTuitionINR: 195000,
        eligibility: 'NEB +2 in any stream with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Merit-based fee concession'
      },
      {
        id: 'symbiosis-ballb',
        name: 'B.A. LL.B. (Honours) - Symbiosis Law School',
        degree: 'BA LLB',
        stream: 'Law & Humanities',
        duration: '5 Years',
        annualTuitionINR: 395000,
        eligibility: 'NEB +2 with min 50% aggregate',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Ram Jethmalani Merit Scholarship'
      }
    ],
    hostelFeesAnnualINR: {
      nonAc: 95000,
      ac: 155000
    },
    messDetails: 'High-grade multi-cuisine food courts in Lavale and Viman Nagar campuses with healthy organic meal options.',
    facilities: [
      'Symbiosis Centre for International Education (SCIE) dedicated building',
      'Modern digital libraries and research centres',
      'Lavale hilltop campus amphitheatre and wellness center',
      'Gym, swimming pool and health clinics',
      'Regular International Food Festivals and Nepali New Year celebrations'
    ],
    placementStats: {
      averagePackageLPA: 9.8,
      highestPackageLPA: 36.5,
      topRecruiters: ['Deloitte', 'Barclays', 'Credit Suisse', 'Morgan Stanley', 'Amazon'],
      placementRatePercent: 93
    },
    scholarshipsAvailable: [
      'Symbiosis Centre for International Education (SCIE) Scholarship',
      'University Sports and Academic Scholarships'
    ],
    admissionDeadlines: {
      session: '2027-2028 Intake Open',
      deadlineDate: '',
      isOngoing: true
    },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 130,
      nepaliAssociation: 'Symbiosis Nepali Students Council',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'Symbiosis Centre for International Education 2026'
  },
  {
    id: 'uni-delhi-du',
    name: 'University of Delhi',
    shortName: 'DU New Delhi',
    slug: 'university-of-delhi',
    city: 'New Delhi',
    state: 'Delhi',
    established: 1922,
    type: 'Central / Government',
    nirfRanking: 6,
    naacGrade: 'A++',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
    campusSize: '69+ Acres (North & South Campus)',
    officialWebsite: 'https://www.du.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-12',
    overview: 'India’s premier Central University in New Delhi (North & South Campus), home to legendary constituent colleges (SRCC, Hindu, Miranda House, St. Stephen’s, Hansraj, FMS) and a primary destination for ICCR & Foreign Students Registry (FSR) Nepali scholars.',
    courses: [
      {
        id: 'du-bba-bms',
        name: 'BBA (Financial Investment Analysis) / BMS (SSCBS)',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 / 4 Years',
        annualTuitionINR: 36000,
        eligibility: 'NEB +2 with minimum 60% via DU Foreign Students Registry (FSR) / ICCR',
        minPercentageNEB: 60,
        scholarshipUpTo: 'ICCR Full Scholarship & Central Govt Subsidized Fee'
      },
      {
        id: 'du-bcom-hons',
        name: 'B.Com (Honours) / B.A. (Honours) Economics',
        degree: 'B.Com (Hons)',
        stream: 'Management',
        duration: '3 / 4 Years',
        annualTuitionINR: 28000,
        eligibility: 'NEB +2 with minimum 60% via DU Foreign Students Registry (FSR) / ICCR',
        minPercentageNEB: 60,
        scholarshipUpTo: 'ICCR Full Scholarship & Central Govt Subsidized Fee'
      },
      {
        id: 'du-ba-llb',
        name: 'B.A. LL.B. (Honours) / BBA LL.B. (Faculty of Law)',
        degree: 'BA LLB',
        stream: 'Law & Humanities',
        duration: '5 Years',
        annualTuitionINR: 42000,
        eligibility: 'NEB +2 with minimum 55% via DU FSR / CUET / SAARC Quota',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Central University Subsidized Legal Education'
      },
      {
        id: 'du-btech-cse',
        name: 'B.Tech Computer Science & Engineering (Cluster Innovation Centre / FoT)',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 48000,
        eligibility: 'NEB +2 Science (PCM) with min 60%',
        minPercentageNEB: 60,
        scholarshipUpTo: 'DU FSR / ICCR Merit Grant'
      },
      {
        id: 'du-bca-bsc-cs',
        name: 'B.Sc (Honours) Computer Science / BCA Equivalent',
        degree: 'BCA',
        stream: 'Computer Applications & IT',
        duration: '3 / 4 Years',
        annualTuitionINR: 32000,
        eligibility: 'NEB +2 with Mathematics min 60%',
        minPercentageNEB: 60,
        scholarshipUpTo: 'Central Govt Subsidized Fee'
      },
      {
        id: 'du-bsc-hons',
        name: 'B.Sc (Honours) Physics / Chemistry / Biotechnology',
        degree: 'B.Sc (Hons)',
        stream: 'Applied Sciences',
        duration: '3 / 4 Years',
        annualTuitionINR: 26000,
        eligibility: 'NEB +2 Science with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'ICCR & DU FSR Concession'
      },
      {
        id: 'du-mba-fms',
        name: 'Master of Business Administration (FMS Delhi)',
        degree: 'MBA',
        stream: 'Management',
        duration: '2 Years',
        annualTuitionINR: 50000,
        eligibility: 'Bachelor Degree with min 55% via FSR / ICCR',
        minPercentageNEB: 55,
        scholarshipUpTo: 'FMS Central Govt Subsidized Tuition'
      },
      {
        id: 'du-mca',
        name: 'Master of Computer Applications (Department of Computer Science)',
        degree: 'MCA',
        stream: 'Computer Applications & IT',
        duration: '2 Years',
        annualTuitionINR: 34000,
        eligibility: 'Bachelor Degree with Mathematics min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'DU FSR Merit Grant'
      },
      {
        id: 'du-bjmc',
        name: 'B.A. (Honours) Journalism & Mass Communication (Delhi School of Journalism)',
        degree: 'B.Des / BJMC',
        stream: 'Design & Media',
        duration: '3 / 4 Years',
        annualTuitionINR: 38000,
        eligibility: 'NEB +2 any stream with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Central University Subsidized Fee'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 48000, ac: 75000 },
    messDetails: 'Subsidized central university hostel messes across North & South Campus including International Students House (ISH).',
    facilities: ['Delhi University Central Library System', 'Foreign Students Registry (FSR) Desk', 'North & South Campus Metro Connectivity', 'International Students House'],
    placementStats: {
      averagePackageLPA: 11.5,
      highestPackageLPA: 51.0,
      topRecruiters: ['McKinsey', 'BCG', 'Bain', 'Deloitte', 'Google', 'EY'],
      placementRatePercent: 94
    },
    scholarshipsAvailable: ['ICCR Scholarship Scheme (Nepal Desk)', 'DU Foreign Students Registry Merit Concession'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 380,
      nepaliAssociation: 'Nepali Students Union Delhi University',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'DU Foreign Students Registry (fsr.du.ac.in) 2026'
  },
  {
    id: 'uni-bhu-varanasi',
    name: 'Banaras Hindu University',
    shortName: 'BHU Varanasi',
    slug: 'banaras-hindu-university',
    city: 'Varanasi',
    state: 'Uttar Pradesh',
    established: 1916,
    type: 'Central / Government',
    nirfRanking: 5,
    naacGrade: 'A++',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
    campusSize: '1300 Acres',
    officialWebsite: 'https://www.bhu.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-12',
    overview: 'Founded by Pandit Madan Mohan Malaviya in 1916 in Varanasi (just hours from the Nepal border), Banaras Hindu University (BHU) is an Institution of Eminence with deep historical ties to Nepal, educating generations of Nepali prime ministers, doctors, and scholars.',
    courses: [
      {
        id: 'bhu-btech-ag-ft',
        name: 'B.Tech in Food Technology / Dairy Tech / Agricultural Engineering',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 42000,
        eligibility: 'NEB +2 Science (PCM) with min 55% (ICCR / COMPEX / BHU International Cell)',
        minPercentageNEB: 55,
        scholarshipUpTo: 'ICCR & COMPEX Full Scholarship Eligible'
      },
      {
        id: 'bhu-bba-bcom',
        name: 'BBA / B.Com (Honours) Financial Markets Management (FMM)',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 / 4 Years',
        annualTuitionINR: 32000,
        eligibility: 'NEB +2 with min 50% (BHU International Student Quota)',
        minPercentageNEB: 50,
        scholarshipUpTo: 'SAARC Subsidized Central Govt Fee'
      },
      {
        id: 'bhu-bcom-hons',
        name: 'B.Com (Honours) Faculty of Commerce',
        degree: 'B.Com (Hons)',
        stream: 'Management',
        duration: '3 / 4 Years',
        annualTuitionINR: 25000,
        eligibility: 'NEB +2 with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'ICCR & Central Govt Subsidized Fee'
      },
      {
        id: 'bhu-ba-llb',
        name: 'B.A. LL.B. (Honours) Faculty of Law BHU',
        degree: 'BA LLB',
        stream: 'Law & Humanities',
        duration: '5 Years',
        annualTuitionINR: 38000,
        eligibility: 'NEB +2 any stream with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'SAARC & ICCR Legal Studies Grant'
      },
      {
        id: 'bhu-bca',
        name: 'BCA / B.Sc (Honours) Computer Science',
        degree: 'BCA',
        stream: 'Computer Applications & IT',
        duration: '3 / 4 Years',
        annualTuitionINR: 30000,
        eligibility: 'NEB +2 with Mathematics min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Central University Subsidized Fee'
      },
      {
        id: 'bhu-bsc-ag',
        name: 'B.Sc (Honours) Agriculture / Science',
        degree: 'B.Sc (Hons)',
        stream: 'Applied Sciences',
        duration: '4 Years',
        annualTuitionINR: 35000,
        eligibility: 'NEB +2 Science with min 55% (ICCR / BHU International Cell)',
        minPercentageNEB: 55,
        scholarshipUpTo: 'ICCR & COMPEX Full Scholarship Eligible'
      },
      {
        id: 'bhu-bsc-nursing',
        name: 'B.Sc Nursing (Institute of Medical Sciences - IMS BHU)',
        degree: 'B.Sc Nursing',
        stream: 'Nursing & Allied Health',
        duration: '4 Years',
        annualTuitionINR: 40000,
        eligibility: 'NEB +2 Science (PCB) with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Central Government Medical Subsidy'
      },
      {
        id: 'bhu-bpharm',
        name: 'B.Pharm / B.Pharm (Ayurveda) IMS BHU',
        degree: 'B.Pharm',
        stream: 'Pharmacy',
        duration: '4 Years',
        annualTuitionINR: 44000,
        eligibility: 'NEB +2 Science (PCM/PCB) with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'ICCR & SAARC Quota'
      },
      {
        id: 'bhu-mba',
        name: 'Master of Business Administration (IM-BHU)',
        degree: 'MBA',
        stream: 'Management',
        duration: '2 Years',
        annualTuitionINR: 48000,
        eligibility: 'Bachelor Degree with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Central University International Quota'
      },
      {
        id: 'bhu-mca',
        name: 'Master of Computer Applications (MCA)',
        degree: 'MCA',
        stream: 'Computer Applications & IT',
        duration: '2 Years',
        annualTuitionINR: 34000,
        eligibility: 'Bachelor Degree with Mathematics min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Central University International Quota'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 38000, ac: 62000 },
    messDetails: 'Dedicated International House Complex mess in BHU Varanasi serving fresh vegetarian and non-vegetarian North Indian & Nepali meals.',
    facilities: ['1300-Acre Lush Green Campus', 'Sir Sunderlal Hospital (IMS-BHU)', 'Sayaji Rao Gaekwad Central Library', 'International Student Hostel'],
    placementStats: {
      averagePackageLPA: 10.2,
      highestPackageLPA: 42.0,
      topRecruiters: ['IBM', 'Infosys', 'ICICI Bank', 'Deloitte', 'KPMG'],
      placementRatePercent: 91
    },
    scholarshipsAvailable: ['ICCR Nepal Scholarship Scheme', 'Embassy of India COMPEX Scheme'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 410,
      nepaliAssociation: 'BHU Nepali Students Samaj Varanasi',
      equivalenceSupport: true,
      borderPickupAvailable: true
    },
    isSampleData: true,
    dataSource: 'BHU International Centre Varanasi 2026'
  },
  {
    id: 'uni-jmi-delhi',
    name: 'Jamia Millia Islamia',
    shortName: 'JMI New Delhi',
    slug: 'jamia-millia-islamia',
    city: 'New Delhi',
    state: 'Delhi',
    established: 1920,
    type: 'Central / Government',
    nirfRanking: 3,
    naacGrade: 'A++',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80',
    campusSize: '239 Acres',
    officialWebsite: 'https://jmi.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-12',
    overview: 'Ranked #3 among Indian Universities by NIRF, Jamia Millia Islamia (A Central University in New Delhi) offers top-tier Faculty of Engineering & Technology, Architecture, Mass Communication (AJK MCRC), Law, and Management with a dedicated SAARC Foreign Students Advisor office.',
    courses: [
      {
        id: 'jmi-btech-cse',
        name: 'B.Tech in Computer Engineering / Civil / Mechanical',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 46000,
        eligibility: 'NEB +2 Science (PCM) with min 55% (SAARC / Foreign National Quota)',
        minPercentageNEB: 55,
        scholarshipUpTo: 'SAARC Concession & ICCR Scholarship'
      },
      {
        id: 'jmi-bba',
        name: 'Bachelor of Business Administration (BBA)',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 38000,
        eligibility: 'NEB +2 any stream with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'SAARC Countries Fee Rebate'
      },
      {
        id: 'jmi-bcom-hons',
        name: 'B.Com (Honours)',
        degree: 'B.Com (Hons)',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 32000,
        eligibility: 'NEB +2 with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'SAARC Countries Fee Rebate'
      },
      {
        id: 'jmi-ba-llb',
        name: 'B.A. LL.B. (Honours) Faculty of Law',
        degree: 'BA LLB',
        stream: 'Law & Humanities',
        duration: '5 Years',
        annualTuitionINR: 40000,
        eligibility: 'NEB +2 with min 50% (SAARC Quota)',
        minPercentageNEB: 50,
        scholarshipUpTo: 'SAARC Legal Studies Fee Rebate'
      },
      {
        id: 'jmi-bca-bsc',
        name: 'B.Sc Computer Science / BCA Track',
        degree: 'BCA',
        stream: 'Computer Applications & IT',
        duration: '3 Years',
        annualTuitionINR: 35000,
        eligibility: 'NEB +2 with Mathematics min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'SAARC Countries Fee Rebate'
      },
      {
        id: 'jmi-diploma-eng',
        name: 'Diploma in Computer / Civil / Mechanical Engineering (University Polytechnic)',
        degree: 'Diploma in Engineering',
        stream: 'Engineering & Tech',
        duration: '3 Years',
        annualTuitionINR: 28000,
        eligibility: 'SEE / 10th or +2 with min 45%',
        minPercentageNEB: 45,
        scholarshipUpTo: 'Central Polytechnic Subsidized Fee'
      },
      {
        id: 'jmi-bjmc',
        name: 'B.A. (Hons) Mass Media / Journalism (AJK MCRC)',
        degree: 'B.Des / BJMC',
        stream: 'Design & Media',
        duration: '3 Years',
        annualTuitionINR: 42000,
        eligibility: 'NEB +2 any stream with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'SAARC Countries Fee Rebate'
      },
      {
        id: 'jmi-mba',
        name: 'Master of Business Administration (MBA Full Time)',
        degree: 'MBA',
        stream: 'Management',
        duration: '2 Years',
        annualTuitionINR: 48000,
        eligibility: 'Bachelor Degree with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'SAARC Countries Fee Rebate'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 45000, ac: 72000 },
    messDetails: 'Hygienic central university hostels with affordable North Indian vegetarian and non-vegetarian dining halls.',
    facilities: ['Dr. Zakir Husain Central Library', 'AJK Mass Communication Research Centre', 'MA Pataudi Sports Complex', 'Direct Delhi Metro Magenta Line Station'],
    placementStats: {
      averagePackageLPA: 9.6,
      highestPackageLPA: 48.0,
      topRecruiters: ['Microsoft', 'Adobe', 'Samsung R&D', 'Accenture', 'L&T'],
      placementRatePercent: 92
    },
    scholarshipsAvailable: ['JMI SAARC Countries Fee Concession', 'ICCR General Scholarship Scheme'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 150,
      nepaliAssociation: 'Jamia Nepali Students Forum',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'Office of the Foreign Students Advisor, JMI 2026'
  },
  {
    id: 'uni-jnu-delhi',
    name: 'Jawaharlal Nehru University',
    shortName: 'JNU New Delhi',
    slug: 'jawaharlal-nehru-university',
    city: 'New Delhi',
    state: 'Delhi',
    established: 1969,
    type: 'Central / Government',
    nirfRanking: 2,
    naacGrade: 'A++',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=1200&auto=format&fit=crop&q=80',
    campusSize: '1000 Acres',
    officialWebsite: 'https://www.jnu.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-12',
    overview: 'Ranked #2 in India by NIRF (University Category), Jawaharlal Nehru University (JNU) in New Delhi is globally acclaimed for its School of Engineering, School of Computer & Systems Sciences, International Studies (SIS), Biotechnology, and Economics.',
    courses: [
      {
        id: 'jnu-btech-cse',
        name: 'B.Tech in Computer Science & Engineering (School of Engineering)',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 48000,
        eligibility: 'NEB +2 Science (PCM) with min 60% (DASA / ICCR / SAARC Nationals)',
        minPercentageNEB: 60,
        scholarshipUpTo: 'ICCR Scholarship & Central Govt Subsidized Fee'
      },
      {
        id: 'jnu-mba',
        name: 'MBA (Atal Bihari Vajpayee School of Management and Entrepreneurship)',
        degree: 'MBA',
        stream: 'Management',
        duration: '2 Years',
        annualTuitionINR: 50000,
        eligibility: 'Bachelor Degree with min 55% (SAARC / Foreign Nationals)',
        minPercentageNEB: 55,
        scholarshipUpTo: 'SAARC Student Tuition Concession'
      },
      {
        id: 'jnu-mca',
        name: 'Master of Computer Applications (MCA)',
        degree: 'MCA',
        stream: 'Computer Applications & IT',
        duration: '2 Years',
        annualTuitionINR: 28000,
        eligibility: 'Bachelor Degree with Mathematics/Computer Science min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'SAARC Student Tuition Concession'
      },
      {
        id: 'jnu-mtech',
        name: 'M.Tech in Computer Science & Technology / Data Science',
        degree: 'M.Tech',
        stream: 'Engineering & Tech',
        duration: '2 Years',
        annualTuitionINR: 32000,
        eligibility: 'B.Tech / M.Sc with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'ICCR & JNU SAARC Concession'
      },
      {
        id: 'jnu-msc',
        name: 'M.Sc in Biotechnology / Life Sciences / Physics',
        degree: 'M.Sc',
        stream: 'Applied Sciences',
        duration: '2 Years',
        annualTuitionINR: 25000,
        eligibility: 'B.Sc with min 55%',
        minPercentageNEB: 55,
        scholarshipUpTo: 'Central Govt Subsidized Fee'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 42000, ac: 68000 },
    messDetails: '18 residential hostels (including Mahanadi & Yamuna hostels) with student-run cooperative messes.',
    facilities: ['9-Storey Dr. B.R. Ambedkar Central Library', '1000-Acre Aravalli Ridge Campus', 'Atal Bihari Vajpayee School of Management', '24/7 Health Center'],
    placementStats: {
      averagePackageLPA: 11.0,
      highestPackageLPA: 46.0,
      topRecruiters: ['Google', 'Amazon', 'Cisco', 'World Bank', 'UNDP', 'IBM'],
      placementRatePercent: 93
    },
    scholarshipsAvailable: ['ICCR Silver Jubilee & General Scholarship', 'SAARC Merit Fee Waiver'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 140,
      nepaliAssociation: 'JNU Nepali Students Collective',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'JNU International Students Office 2026'
  },
  {
    id: 'uni-iisc-bangalore',
    name: 'Indian Institute of Science',
    shortName: 'IISc Bengaluru',
    slug: 'indian-institute-of-science-bengaluru',
    city: 'Bengaluru',
    state: 'Karnataka',
    established: 1909,
    type: 'Central / Government',
    nirfRanking: 1,
    naacGrade: 'A++',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
    campusSize: '400 Acres',
    officialWebsite: 'https://iisc.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-12',
    overview: 'Ranked #1 University in India by NIRF since inception, the Indian Institute of Science (IISc) Bengaluru is India’s flagship institution for advanced scientific and technological research and undergraduate/postgraduate STEM education.',
    courses: [
      {
        id: 'iisc-btech-math',
        name: 'B.Tech in Mathematics and Computing / B.Sc (Research)',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 200000,
        eligibility: 'NEB +2 Science (PCM) with top merit + entrance qualification',
        minPercentageNEB: 75,
        scholarshipUpTo: 'IISc International Fellowship & ICCR Stipend'
      },
      {
        id: 'iisc-mtech-ai',
        name: 'M.Tech in Artificial Intelligence & Computer Science',
        degree: 'M.Tech',
        stream: 'Engineering & Tech',
        duration: '2 Years',
        annualTuitionINR: 150000,
        eligibility: 'B.E. / B.Tech in relevant discipline with min 65%',
        minPercentageNEB: 65,
        scholarshipUpTo: 'Monthly Research Assistantship'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 52000, ac: 80000 },
    messDetails: 'Five large dining halls (A, B, C, D & E messes) offering North Indian vegetarian, South Indian, and non-vegetarian menus.',
    facilities: ['Supercomputer Education and Research Centre (SERC)', 'J.R.D. Tata Memorial Library', 'Centre for Nano Science and Engineering', 'Office of International Relations'],
    placementStats: {
      averagePackageLPA: 28.0,
      highestPackageLPA: 86.0,
      topRecruiters: ['NVIDIA', 'Google DeepMind', 'Microsoft Research', 'Qualcomm', 'Apple', 'Texas Instruments'],
      placementRatePercent: 98
    },
    scholarshipsAvailable: ['IISc International Student Fellowship', 'ICCR & COMPEX STEM Grants'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 45,
      nepaliAssociation: 'IISc Nepali Researchers & Students Network',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'IISc Office of International Relations 2026'
  },
  {
    id: 'uni-bits-pilani',
    name: 'Birla Institute of Technology and Science (BITS Pilani)',
    shortName: 'BITS Pilani',
    slug: 'bits-pilani',
    city: 'Pilani',
    state: 'Rajasthan',
    established: 1964,
    type: 'Deemed University',
    nirfRanking: 19,
    naacGrade: 'A++',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
    campusSize: '328 Acres',
    officialWebsite: 'https://www.bits-pilani.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-12',
    overview: 'An Institution of Eminence renowned for its Practice School internship program, zero-attendance flexibility, startup culture, and International Student Admissions (ISA) track welcoming Nepali students with SAT/NEB high merit.',
    courses: [
      {
        id: 'bits-be-cse',
        name: 'B.E. (Honours) Computer Science / Electronics',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 485000,
        eligibility: 'NEB +2 Science (PCM) min 75% (International Student Admissions Scheme)',
        minPercentageNEB: 75,
        scholarshipUpTo: '15% to 80% BITS International Merit Tuition Waiver'
      },
      {
        id: 'bits-bpharm',
        name: 'B.Pharm (Honours)',
        degree: 'B.Pharm',
        stream: 'Pharmacy',
        duration: '4 Years',
        annualTuitionINR: 440000,
        eligibility: 'NEB +2 Science (PCM/PCB) with min 70%',
        minPercentageNEB: 70,
        scholarshipUpTo: 'Up to 50% ISA Merit Scholarship'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 64000, ac: 98000 },
    messDetails: 'Fully residential Bhawan messes with high-nutrition North & South Indian menus and night canteens.',
    facilities: ['Practice School Corporate Internship System', 'Center for Entrepreneurial Leadership', 'Clock Tower Central Library', 'Student Activity Center (SAC)'],
    placementStats: {
      averagePackageLPA: 20.7,
      highestPackageLPA: 60.75,
      topRecruiters: ['Google', 'Atlassian', 'Uber', 'Goldman Sachs', 'Amazon', 'Flipkart'],
      placementRatePercent: 96
    },
    scholarshipsAvailable: ['BITS International Student Admissions (ISA) Merit Waiver (15%–80%)', 'Semester Performance Scholarship'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 85,
      nepaliAssociation: 'BITS Nepali Students Association',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'BITS Pilani International Admissions 2026'
  },
  {
    id: 'uni-amu-aligarh',
    name: 'Aligarh Muslim University',
    shortName: 'AMU Aligarh',
    slug: 'aligarh-muslim-university',
    city: 'Aligarh',
    state: 'Uttar Pradesh',
    established: 1920,
    type: 'Central / Government',
    nirfRanking: 8,
    naacGrade: 'A+',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80',
    campusSize: '1155 Acres',
    officialWebsite: 'https://www.amu.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-12',
    overview: 'Ranked #8 among Top Indian Universities by NIRF, Aligarh Muslim University (AMU) is a historic residential Central University in Uttar Pradesh offering Zakir Husain College of Engineering & Technology (ZHCET), Jawaharlal Nehru Medical College, Law, and Commerce.',
    courses: [
      {
        id: 'amu-btech-cse',
        name: 'B.Tech in Computer Engineering / Electrical / Civil (ZHCET)',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 45000,
        eligibility: 'NEB +2 Science (PCM) with min 55% (Foreign Nationals / SAARC Quota)',
        minPercentageNEB: 55,
        scholarshipUpTo: 'SAARC Subsidized Fee & ICCR Scholarship'
      },
      {
        id: 'amu-bba',
        name: 'Bachelor of Business Administration / Management Studies',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 / 4 Years',
        annualTuitionINR: 34000,
        eligibility: 'NEB +2 with min 50% aggregate',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Central University SAARC Fee Concession'
      },
      {
        id: 'amu-bcom',
        name: 'B.Com (Honours) Faculty of Commerce',
        degree: 'B.Com (Hons)',
        stream: 'Management',
        duration: '3 / 4 Years',
        annualTuitionINR: 28000,
        eligibility: 'NEB +2 with min 50% aggregate',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Central University SAARC Fee Concession'
      },
      {
        id: 'amu-ba-llb',
        name: 'B.A. LL.B. (5-Year Integrated Faculty of Law)',
        degree: 'BA LLB',
        stream: 'Law & Humanities',
        duration: '5 Years',
        annualTuitionINR: 36000,
        eligibility: 'NEB +2 with min 50% aggregate',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Central University SAARC Fee Concession'
      },
      {
        id: 'amu-bca-cs',
        name: 'B.Sc (Honours) Computer Applications / BCA Track',
        degree: 'BCA',
        stream: 'Computer Applications & IT',
        duration: '3 / 4 Years',
        annualTuitionINR: 32000,
        eligibility: 'NEB +2 with Mathematics min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: 'Central University SAARC Fee Concession'
      },
      {
        id: 'amu-diploma-eng',
        name: 'Diploma in Engineering (University Polytechnic AMU)',
        degree: 'Diploma in Engineering',
        stream: 'Engineering & Tech',
        duration: '3 Years',
        annualTuitionINR: 26000,
        eligibility: 'SEE / 10th or +2 with min 45%',
        minPercentageNEB: 45,
        scholarshipUpTo: 'Central University Subsidized Fee'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 35000, ac: 58000 },
    messDetails: 'Traditional Hall of Residence dining halls with affordable, high-quality vegetarian and non-vegetarian meals.',
    facilities: ['Maulana Azad Library (14+ Lakh Books)', 'Zakir Husain College of Engineering & Tech', 'JN Medical College Hospital', 'International Students Cell'],
    placementStats: {
      averagePackageLPA: 8.8,
      highestPackageLPA: 38.0,
      topRecruiters: ['Siemens', 'L&T', 'TCS', 'Wipro', 'Amazon', 'Axis Bank'],
      placementRatePercent: 89
    },
    scholarshipsAvailable: ['ICCR Nepal Scholarship Scheme', 'AMU SAARC Student Concession'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 120,
      nepaliAssociation: 'AMU Nepali Students Association',
      equivalenceSupport: true,
      borderPickupAvailable: false
    },
    isSampleData: true,
    dataSource: 'AMU International Students Cell 2026'
  },
  {
    id: 'uni-kiit-bhubaneswar',
    name: 'Kalinga Institute of Industrial Technology',
    shortName: 'KIIT Bhubaneswar',
    slug: 'kiit-bhubaneswar',
    city: 'Bhubaneswar',
    state: 'Odisha',
    established: 1992,
    type: 'Deemed University',
    nirfRanking: 15,
    naacGrade: 'A++',
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?w=1200&auto=format&fit=crop&q=80',
    campusSize: '700+ Acres',
    officialWebsite: 'https://kiit.ac.in',
    verifiedStatus: true,
    verifiedDate: '2026-03-12',
    overview: 'Ranked #15 among Indian Universities by NIRF and recognized as an Institution of Eminence, KIIT Deemed to be University in Bhubaneswar hosts one of the largest and most vibrant Nepali student communities in Eastern India (600+ Nepali students).',
    courses: [
      {
        id: 'kiit-btech-cse',
        name: 'B.Tech in Computer Science & Engineering',
        degree: 'B.Tech',
        stream: 'Engineering & Tech',
        duration: '4 Years',
        annualTuitionINR: 225000,
        eligibility: 'NEB +2 Science (PCM) with min 60% aggregate',
        minPercentageNEB: 60,
        scholarshipUpTo: 'KIIT SAARC Nepal Merit Scholarship (up to 50%)',
        seatsQuota: 'Dedicated Nepal & SAARC Admission Desk'
      },
      {
        id: 'kiit-bba',
        name: 'Bachelor of Business Administration (BBA) / BCA',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 155000,
        eligibility: 'NEB +2 any stream with min 50%',
        minPercentageNEB: 50,
        scholarshipUpTo: '30% SAARC Tuition Waiver'
      }
    ],
    hostelFeesAnnualINR: { nonAc: 65000, ac: 110000 },
    messDetails: 'Dedicated International Hostel messes serving authentic Nepali, North Indian, and continental meals daily.',
    facilities: ['2600-Bed KIMS Super Specialty Hospital', '18 World-Class Sports Complexes & Olympic Stadiums', 'Central Rose Garden & 30+ Food Courts', 'Dedicated Nepal Relations Officer'],
    placementStats: {
      averagePackageLPA: 8.5,
      highestPackageLPA: 63.0,
      topRecruiters: ['Amazon', 'Deloitte', 'HighRadius', 'Microsoft', 'Accenture', 'Cognizant'],
      placementRatePercent: 93
    },
    scholarshipsAvailable: ['KIIT SAARC Merit Scholarship for Nepal', 'Embassy of India COMPEX / ICCR Partner'],
    admissionDeadlines: { session: '2027-2028 Intake Open', deadlineDate: '', isOngoing: true },
    nepalSupport: {
      internationalDesk: true,
      nepaliStudentCount: 620,
      nepaliAssociation: 'KIIT Nepali Student Society (KNSS)',
      equivalenceSupport: true,
      borderPickupAvailable: true
    },
    isSampleData: true,
    dataSource: 'KIIT International Relations Office 2026'
  },
  ...EXPANDED_REGIONAL_UNIVERSITIES
];

export const INITIAL_SCHOLARSHIPS: Scholarship[] = VERIFIED_SCHOLARSHIPS_CATALOG;

export const INITIAL_MENTORS: SeniorMentor[] = [];

export const INITIAL_COMMUNITY_QA: QuestionAnswer[] = [];

export const INITIAL_USER: UserAccount = {
  id: '',
  userIdCode: '',
  name: '',
  email: '',
  phone: '',
  role: 'student',
  cityInNepal: '',
  address: '',
  currentEducation: '',
  qualification: '',
  courseInterest: '',
  isProfileComplete: false,
  avatar: '',
  savedUniversityIds: [],
  savedScholarshipIds: [],
  compareListIds: [],
  inquiries: [],
  isVerified: false
};

