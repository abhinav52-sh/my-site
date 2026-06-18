/**
 * User Profile Data
 * 
 * This file contains all the static data for the User Profile application.
 * Modify this file to update the "About Me" section, Experience, Skills, and Contact info.
 */

export const USER_PROFILE = {
  name: 'Abhinav Sharma',
  initials: 'AS',
  role: 'Research Assistant · Software Engineer',
  location: 'Melbourne, Australia',
  email: 'contact@abhinavsharma.cc',
  phone: '+61 414 351 888',
  linkedin: 'https://linkedin.com/in/abhinav431',
  avatar: '/personal_image.png',

  // Typewriter effect roles
  roles: [
    'Software Engineer',
    'Security & ML Researcher',
    'Full Stack Developer',
    'Embedded / IoT Builder'
  ],

  // Stats for the profile card
  stats: {
    level: 21, // Will be dynamically calculated based on birth date in component
    wam: 74,
    wamLabel: 'Distinction Average'
  },

  birthDate: '2004-06-19', // YYYY-MM-DD

  // "About Me" section content
  bio: {
    intro: 'Final-year Software Engineering (Honours) student at Deakin University, working at the intersection of cyber security, machine learning, and embedded systems.',
    description: 'I currently work as a Research Assistant in IoT security, building data pipelines that mine device intelligence from app stores. My Honours thesis develops privacy-preserving APT detection with multi-modal deep learning, personalized federated learning (Flower) and explainable AI (SHAP) — manuscript in preparation for ICONIP 2026. Before that: led a 5-person frontend team on a commercial capstone, built a React Native ticketing app at Tecknova, and designed a LoRaWAN mining-safety wearable.',
    outro: 'Distinction average (WAM 74) · Melbourne, Australia · Research Assistant in IoT security, open to graduate & research roles across security, embedded systems and applied ML.'
  }
};

// Headline research — the profile's centerpiece for recruiters
export const RESEARCH_DATA = {
  title: 'Privacy-Preserving APT Detection',
  subtitle: 'Honours Thesis (SIT723/724) · Supervisor: Kallol K. Karmakar · Deakin University',
  venue: 'Manuscript in preparation · ICONIP 2026',
  summary: 'A multi-branch deep learning model fuses network traffic and host logs to detect Advanced Persistent Threats. Trained with personalized federated learning (Flower / FedPer) so organisations never share raw data, and audited with explainable AI (SHAP) to confirm it keys on genuine attack behaviour — including malware strains captured over a year after training.',
  metrics: [
    { value: '0.9998', label: 'AUPRC · CIC-APT-IIoT-2024' },
    { value: '+17.6', label: 'AUPRC pts over FedAvg' },
    { value: '99.7%', label: 'F1 on unseen malware' },
    { value: '0', label: 'false positives @ 98% recall' },
  ],
  appId: 'proj_apt',
};

// Cards in the profile's Featured Work strip — click opens the project app
export const FEATURED_PROJECTS = [
  { appId: 'proj_helmet', blurb: 'LoRaWAN safety wearable for coal miners — biometric + gas alerts with zero cellular or Wi-Fi infrastructure.' },
  { appId: 'proj_capstone', blurb: 'Led a 5-dev capstone team — dashboard & forecasting over 10,000+ products, API latency down 30%.' },
  { appId: 'proj_dev', blurb: 'Full-stack university community platform — Firebase auth, Stripe premium tier, real-time Q&A.' },
];

export const TIMELINE_DATA = [
  {
    year: '2026',
    title: 'APT Detection — Honours Thesis',
    company: 'Honours Research · Deakin University',
    type: 'education',
    description: 'Personalised Federated Multi-Modal Learning for APT detection — 99.98% AUPRC, +17.6pp over FedAvg; manuscript in preparation for ICONIP 2026'
  },
  {
    year: '2026',
    title: 'Research Assistant — IoT Security',
    company: 'Deakin University',
    type: 'work',
    description: 'Mining IoT device data from Play Store companion apps for security analysis — two-stage Play + Aptoide pipeline, attribute taxonomy, reproducible cached runs'
  },
  {
    year: '2025',
    title: 'Mobile App Developer Intern',
    company: 'Tecknova IT Solutions',
    type: 'work',
    description: 'Building a cross-platform React Native ticket-selling app'
  },
  {
    year: '2025',
    title: 'Web Development Team Lead',
    company: 'DataBytes - DiscountMate',
    type: 'work',
    description: 'Led frontend development for the capstone project'
  },
  {
    year: '2024',
    title: 'Smart LoRaWAN Helmet',
    company: 'IoT Project',
    type: 'project',
    description: 'Built safety monitoring system for coal miners'
  },
  {
    year: '2022 – 2026',
    title: 'Software Engineering (Honours)',
    company: 'Deakin University',
    type: 'education',
    description: 'Four-year honours degree — started 2022, completing 2026. Distinction average (WAM 74).'
  },

];

export const EXPERIENCE_DATA = [
  {
    role: 'Research Assistant — IoT Security',
    company: 'Deakin University',
    date: 'Jun 2026 - Present',
    color: '#4cc9f0',
    current: true,
    points: [
      'Building a two-stage extraction pipeline that mines IoT device information (model, manufacturer, connectivity, ecosystem) from Google Play companion-app listings for downstream security analysis.',
      'Established the headline finding that ~0% of companion apps publish exact device models, motivating a two-resolution dataset design rather than a model-only extractor.',
      'Collecting across multiple stores (Google Play + Aptoide) with cached, reproducible runs, and drafting the attribute taxonomy the pipeline fills.'
    ]
  },
  {
    role: 'Mobile Application Developer (Intern)',
    company: 'Tecknova IT Solutions',
    date: 'Nov 2025 - Feb 2026',
    color: '#61dafb', // React Blue
    points: [
      'Developed a high-performance, cross-platform ticket selling application from scratch using React Native.',
      'Collaborated closely with the web team to synchronize the mobile app with the in-development backend infrastructure.',
      'Designed clean, intuitive mobile UI components for a seamless experience across iOS and Android.'
    ]
  },
  {
    role: 'Web Development Team Lead',
    company: 'DataBytes - DiscountMate (Capstone)',
    date: 'Apr 2025 - Oct 2025',
    color: null, // Uses theme accent (resolved in component)
    points: [
      'Led a 5-member development team delivering key frontend features.',
      'Delivered product dashboard, forecast pages, and notifications.',
      'Improved user efficiency by 25% and cut API response times by 30%.',
      'Mentored 3 junior developers, reducing training time by 40%.'
    ]
  },
  {
    role: 'Developer',
    company: 'Smart LoRaWAN Helmet',
    date: 'Aug 2024 - Sep 2024',
    color: '#2ecc71', // Specific color override
    points: [
      'Built an IoT-based helmet to monitor biometrics for coal mine workers.',
      'Implemented LoRaWAN communication and full-stack admin portal.',
      'Improved worker safety by enabling real-time alerts.'
    ]
  }
];

export const SKILLS_DATA = [
  {
    category: 'LANGUAGES & CORE',
    items: [
      { label: 'Python' },
      { label: 'C++' },
      { label: 'C#' },
      { label: 'JavaScript (ES6+)' },
      { label: '.NET Framework' }
    ]
  },
  {
    category: 'WEB & CLOUD',
    items: [
      { label: 'ReactJS', highlight: true },
      { label: 'React Native' },
      { label: 'Node.js' },
      { label: 'Firebase' },
      { label: 'Stripe API' },
      { label: 'REST APIs' },
      { label: 'Tailwind CSS' }
    ]
  },
  {
    category: 'HARDWARE & SYSTEMS',
    items: [
      { label: 'Arduino' },
      { label: 'Raspberry Pi' },
      { label: 'LoRaWAN', highlight: true },
      { label: 'Linux / Bash' },
      { label: 'Docker' },
      { label: 'Git / Agile' }
    ]
  },
  {
    category: 'AI & ML',
    items: [
      { label: 'TensorFlow' },
      { label: 'Python', highlight: true },
      { label: 'Federated Learning' },
      { label: 'Scikit-learn' },
      { label: 'Agentic AI' }
    ]
  }
];
