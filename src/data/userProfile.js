/**
 * User Profile Data
 * 
 * This file contains all the static data for the User Profile application.
 * Modify this file to update the "About Me" section, Experience, Skills, and Contact info.
 */

export const USER_PROFILE = {
  name: 'Abhinav Sharma',
  initials: 'AS',
  role: 'Software Engineer',
  location: 'Melbourne, Australia',
  email: 'abhinav431@gmail.com',
  phone: '+61 414 351 888',
  linkedin: 'https://linkedin.com/in/abhinav431',
  avatar: 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png',

  // Typewriter effect roles
  roles: [
    'Software Engineer',
    'Full Stack Developer',
    'AI Enthusiast',
    'Problem Solver'
  ],

  // Stats for the profile card
  stats: {
    level: 21, // Will be dynamically calculated based on birth date in component
    wam: 79,
    wamLabel: 'Distinction Average'
  },

  birthDate: '2004-06-19', // YYYY-MM-DD

  // "About Me" section content
  // "About Me" section content
  bio: {
    intro: 'Final-year Bachelor of Software Engineering (Honours) student with a passion for Secure System Design, Agentic AI Automation, and Distributed Architectures.',
    description: 'I bridge the gap between hardware and intelligent software to solve complex real-world problems. Experienced in full-stack development, embedded systems, and AI/ML.',
    outro: 'Proven track record of delivering scalable web and mobile applications in agile environments. I thrive where innovation meets practicality.'
  }
};

export const TIMELINE_DATA = [
  {
    year: '2025',
    title: 'Mobile App Developer Intern',
    company: 'Tecknova IT Solutions',
    type: 'work',
    description: 'Building React Native ticket selling app'
  },
  {
    year: '2025',
    title: 'Honours Research',
    company: 'Unified APT Detection',
    type: 'education',
    description: 'ML-based thread detection using Federated Learning'
  },
  {
    year: '2025',
    title: 'Web Development Team Lead',
    company: 'DataBytes - DiscountMate',
    type: 'work',
    description: 'Leading frontend development for capstone project'
  },
  {
    year: '2024',
    title: 'Smart LoRaWAN Helmet',
    company: 'IoT Project',
    type: 'project',
    description: 'Built safety monitoring system for coal miners'
  },
  {
    year: '2022',
    title: 'Software Engineering (Honours)',
    company: 'Deakin University',
    type: 'education',
    description: 'Distinction average (WAM: 79)'
  },

];

export const EXPERIENCE_DATA = [
  {
    role: 'Mobile Application Developer (Intern)',
    company: 'Tecknova IT Solutions',
    date: 'Present',
    color: '#61dafb', // React Blue
    points: [
      'Developing a high-performance, cross-platform ticket selling application from scratch using React Native.',
      'Collaborating closely with the web team to synchronize the mobile app with the in-development backend infrastructure.',
      'Designing clean, intuitive mobile UI components to ensure seamless user experience across iOS and Android.'
    ]
  },
  {
    role: 'Web Development Team Lead',
    company: 'DataBytes - DiscountMate (Capstone)',
    date: 'Apr 2025 - Present',
    color: 'accent', // Uses theme accent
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
