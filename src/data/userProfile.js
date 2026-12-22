/**
 * Profile data for the main site (src/site) and the desktop's terminal.
 *
 * Every fact here is from the resume or written by Abhinav. To shorten
 * something, trim these sentences; do not add claims, numbers or tools.
 */

export const USER_PROFILE = {
  name: 'Abhinav Sharma',
  initials: 'AS',
  role: 'Software engineering graduate, Deakin University',
  headline: 'Software engineering graduate from Deakin University',
  degree: 'Software Engineering (Honours) graduate',
  location: 'Melbourne, Australia',
  email: 'contact@abhinavsharma.cc',
  phone: '+61 414 351 888',
  phoneHref: 'tel:+61414351888',
  linkedin: 'https://linkedin.com/in/abhinav431',
  github: 'https://github.com/abhinav52-sh',
  avatar: '/personal_image.png',
};

export const WORK_EXPERIENCE = [
  {
    role: 'Research Assistant, IoT Security',
    org: 'Deakin University',
    detail: 'Supervisor: Naeem Syed',
    date: 'Jun 2026 – Nov 2026',
    points: [
      'I built a dataset of 3,999 consumer IoT devices with a two-stage Python pipeline, recording where every field came from.',
      'I developed two ways to rate device risk and stored the results in an OWL ontology.',
    ],
  },
  {
    role: 'Mobile Application Developer Intern',
    org: 'Tecknova IT Solutions',
    date: 'Nov 2025 – Feb 2026',
    points: [
      'We built a React Native ticket-selling app for iOS and Android from scratch.',
      'I wrote the login, the location features, the payments and the home page.',
    ],
  },
  {
    role: 'Web Development Team Lead',
    org: 'DataBytes, DiscountMate',
    detail: 'Capstone project',
    date: 'Apr 2025 – Oct 2025',
    points: [
      'I led a five-person agile team building DiscountMate, a price-comparison platform, for the web first.',
      'I built the dashboard and price-forecasting screens.',
    ],
  },
];

export const EDUCATION = {
  degree: 'Bachelor of Software Engineering (Honours)',
  org: 'Deakin University',
  date: '2026',
  wam: 'WAM 77 (Distinction)',
  coursework: 'Coursework: Distributed Systems, Algorithms, Secure System Design, AI/ML Foundations.',
};

export const SKILL_GROUPS = [
  { label: 'Languages', items: ['Python', 'JavaScript', 'TypeScript', 'SQL', 'C++', 'HTML/CSS'] },
  { label: 'Web and mobile', items: ['React Native', 'React', 'Supabase (PostgreSQL)', 'Firebase', 'Node.js', 'REST APIs', 'Stripe', 'PayMongo'] },
  { label: 'Tools and practices', items: ['Git', 'Linux', 'Docker', 'Agile/Scrum'] },
  { label: 'Data and ML', items: ['TensorFlow', 'scikit-learn', 'Federated learning (Flower)', 'SHAP', 'LLMs (Ollama and hosted models)'] },
  { label: 'Embedded and IoT', items: ['Arduino', 'Raspberry Pi', 'LoRa and LoRaWAN'] },
  { label: 'Security', items: ['MITRE ATT&CK', 'CVE/NVD', 'ETSI EN 303 645'] },
];
