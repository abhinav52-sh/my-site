// Words for the main site. Every fact traces to the resume, the thesis or the project's
// own files. Shorten freely; never add a claim.
import { USER_PROFILE } from '../data/userProfile.js';

export { USER_PROFILE as ME, SKILL_GROUPS as SKILLS, EDUCATION } from '../data/userProfile.js';

export const SITE = 'https://abhinavsharma.cc';

// The six scenes of the home page, most relevant to a software job first.
// `id` is the anchor, the shape the dots take (shapes.js) and the colour (--c-ID, --d-ID).
export const WORK = [
  {
    id: 'tickets',
    title: 'Ticket app',
    line: 'As an intern I wrote the login, home page, payments and live chat of an app for buying and selling tickets.',
    tryIt: 'Buy a ticket, or message the seller.',
    meta: 'Tecknova IT Solutions, Nov 2025 to Feb 2026. React Native, Supabase. For iOS and Android.',
    href: '/work/ticket-app/',
    link: 'See what I built',
  },
  {
    id: 'discountmate',
    title: 'DiscountMate',
    line: 'I led five people building a grocery price-comparison site. I built its dashboard, forecasting and product pages, and its notifications.',
    tryIt: 'Drag a past price and watch the forecast.',
    meta: 'Capstone team lead, Apr to Oct 2025. React Native, MongoDB, Agile.',
    href: '/work/discountmate/',
    link: 'See my part in it',
  },
  {
    id: 'iot',
    title: '3,999 devices',
    line: 'I built the Python pipeline that collected them, with a source for every field. Each dot here is one device.',
    tryIt: 'Switch a source off and see what goes missing.',
    meta: 'Research Assistant, Deakin University, Jun to Nov 2026.',
    href: '/work/iot-devices/',
    link: 'See the pipeline',
  },
  {
    id: 'thesis',
    title: 'Threat detector',
    line: 'Organisations train it together without handing over their data. This small one is learning right now.',
    tryIt: 'Choose what the two clients share.',
    meta: 'Honours thesis, Deakin University, 2025 to 2026. Python, TensorFlow.',
    href: '/work/thesis/',
    link: 'Read the thesis',
  },
  {
    id: 'helmet',
    title: 'Mining helmet',
    line: 'It senses gas and heart rate underground, and radios the readings to a dashboard at the surface. I led the team of three.',
    tryIt: 'Let some gas in.',
    photo: 'helmet',
    meta: 'Arduino, LoRa, React, Firebase.',
    href: '/work/mining-helmet/',
    link: 'Look inside',
  },
  {
    id: 'robot',
    title: 'Patrol robot',
    line: 'It streams video to a control centre that uses computer vision, finds buried metal, and can repeat a path. We built it as a team.',
    tryIt: 'Drive it and find four pieces of metal.',
    photo: 'robot',
    meta: 'May to Jun 2023. C++, Arduino, Raspberry Pi.',
    href: '/work/patrol-robot/',
    link: 'See how it works',
  },
];

export const PAGES = {
  home: {
    path: '/',
    title: 'Abhinav Sharma, software engineering graduate',
    description: 'Software engineering graduate in Melbourne. I build mobile apps, web platforms and data pipelines, and I am open to graduate and junior roles.',
  },
  'ticket-app': {
    path: '/work/ticket-app/',
    title: 'Ticket app, by Abhinav Sharma',
    description: 'A phone app for buying and selling event tickets. I wrote its login, home page, payments and live chat. Try a working copy.',
  },
  discountmate: {
    path: '/work/discountmate/',
    title: 'DiscountMate, by Abhinav Sharma',
    description: 'A grocery price-comparison site. I led the web team of five and built its dashboard, forecasting and product pages. Try a working copy.',
  },
  thesis: {
    path: '/work/thesis/',
    title: 'Threat detection without pooling data, by Abhinav Sharma',
    description: 'My Honours thesis: a model that detects threats in network traffic and host logs, trained across clients that never share raw data.',
  },
  'iot-devices': {
    path: '/work/iot-devices/',
    title: 'IoT device research, by Abhinav Sharma',
    description: 'A dataset of 3,999 IoT devices with the source of every field, and two ways to rate how risky each one is.',
  },
  'mining-helmet': {
    path: '/work/mining-helmet/',
    title: 'Smart mining helmet, by Abhinav Sharma',
    description: 'A helmet for coal mine workers that senses gas and heart rate and radios the readings to the surface.',
  },
  'patrol-robot': {
    path: '/work/patrol-robot/',
    title: 'Patrol robot, by Abhinav Sharma',
    description: 'A small robot that streams video, finds buried metal and can repeat a path it was driven. Drive a copy of it in the browser.',
  },
  'not-found': { path: '/404', title: 'Page not found, Abhinav Sharma', description: 'This page does not exist.', noindex: true },
};

export const PERSON = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: USER_PROFILE.name,
  jobTitle: 'Software engineer',
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'Deakin University' },
  url: SITE,
  image: `${SITE}/personal_image.png`,
  sameAs: [USER_PROFILE.linkedin, USER_PROFILE.github],
};
