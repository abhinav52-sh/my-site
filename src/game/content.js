// What each stop on the map says. Written plainly, first person — this is
// Abhinav talking, not marketing copy. Positions are spread around the open
// ground so you drive out to find them; the intro sits near spawn.
// `parts` are the buttons inside a stop: each does one real part of the project
// in the room (worlds/*.js) and says what it was.
export const CHAPTERS = [
  {
    id: 'intro',
    title: 'Abhinav Sharma',
    pos: [0, -22],
    lines: [
      'Software engineering graduate from Deakin University.',
      'I have built a mobile app, web frontends, research pipelines and some hardware.',
      'Drive around. Each colour is one piece of that work.',
    ],
  },
  {
    id: 'apt',
    title: 'Honours thesis: threat detection',
    pos: [-73, -48],
    lines: [
      'A model that detects threats in network traffic and host logs.',
      'It trains with Flower, so separate clients never pool their raw data.',
      'I used SHAP to check which features the model relies on.',
    ],
    parts: [
      { id: 'learn', name: 'Learn together', text: 'Each client trains on its own data. Only part of the model travels to the server and back, never the data.' },
      { id: 'private', name: 'Keep a layer private', text: 'When the clients held different types of data, keeping the last layers private scored 0.9657. Sharing the whole model scored 0.7894. The score is AUPRC, where 1 is perfect.' },
      { id: 'detect', name: 'Catch a threat', text: 'The model reads network traffic and host logs together, so a threat that looks safe in one can still show in the other.' },
      { id: 'fresh', name: 'Try newer malware', text: 'I tested it on Lumma Stealer, recorded in December 2025, which it had never seen. It caught 62% of it and raised no false alarms.' },
      { id: 'why', name: 'Ask it why', text: 'I used SHAP to see what its answers rest on. An early version was ignoring the network data, so I fixed how it was trained.' },
    ],
  },
  {
    id: 'helmet',
    title: 'Smart mining helmet',
    pos: [78, -42],
    lines: [
      'A helmet that monitors a coal mine worker’s heart rate.',
      'A LoRa module sends the readings up to a dashboard at the surface.',
      'It also senses methane and carbon monoxide in the air.',
    ],
    parts: [
      { id: 'sense', name: 'Read the sensors', text: 'Two gas sensors and a heart rate sensor sit in the helmet, read by an Arduino Nano 33 IoT.' },
      { id: 'radio', name: 'Follow the radio', text: 'A LoRa radio in the helmet sends the readings to a second one at the surface. The prototype used two SX1278 radios.' },
      { id: 'gas', name: 'Let gas in', text: 'When the air turns dangerous, the dashboard shows an alert in real time.' },
      { id: 'add', name: 'Add a helmet', text: 'A new helmet gets its own card as soon as its first reading arrives. The dashboard is a React app reading from Firebase.' },
      { id: 'inside', name: 'Look inside', text: 'I led the team of three that built it: two gas sensors, a heart rate sensor, an Arduino, a LoRa radio and a battery in one hard hat.' },
    ],
  },
  {
    id: 'capstone',
    title: 'DiscountMate: web team lead',
    pos: [-64, 59],
    lines: [
      'I led a five-person agile team building a price-comparison platform.',
      'I built the dashboard and price-forecasting screens.',
      'I also worked on the product catalogue API integration.',
    ],
    parts: [
      { id: 'compare', name: 'Compare the shops', text: 'DiscountMate compares grocery prices between shops. I built its product pages, and the categories split into pages.' },
      { id: 'forecast', name: 'Forecast a price', text: 'I built the dashboard and the price-forecasting screens.' },
      { id: 'database', name: 'Move the data', text: 'The prices used to come from a file. I connected the site to a MongoDB database instead, so new prices appear in it.' },
      { id: 'notify', name: 'Get a notification', text: 'I built the notifications, and the small messages that confirm what you did, such as adding to the basket.' },
      { id: 'team', name: 'Lead the team', text: 'I led five people. I ran the weekly meeting, and reviewed and merged more than 20 waiting code changes.' },
    ],
  },
  {
    id: 'robot',
    title: 'Autonomous surveillance robot',
    pos: [-100, 4],
    lines: [
      'A four-wheeled patrol robot our team built with Arduino and C++.',
      'It streams video to a Raspberry Pi control centre that uses computer vision.',
      'A sensor finds buried metal, and it can repeat a path it was driven.',
    ],
    parts: [
      { id: 'drive', name: 'Drive it', text: 'The remote sends one word at a time, such as forward or left. When the words stop arriving, the robot stops too.' },
      { id: 'camera', name: 'Turn the camera', text: 'The camera pans and tilts, and streams video to the control centre.' },
      { id: 'vision', name: 'Spot a landmine', text: 'The control centre used computer vision on the video. In our tests it spotted mock landmines.' },
      { id: 'metal', name: 'Find buried metal', text: 'A camera cannot see underground. A separate sensor on the robot notices metal as it drives over it.' },
      { id: 'repeat', name: 'Repeat a path', text: 'Each command is saved to an SD card while you drive. The robot reads them back in order and drives the path again by itself.' },
    ],
  },
  {
    id: 'tickets',
    title: 'Ticket-selling app',
    pos: [104, 30],
    lines: [
      'A ticket-selling app we built from scratch in React Native.',
      'It runs on iOS and Android.',
      'I wrote the login, payments, location features and home page.',
    ],
    parts: [
      { id: 'signin', name: 'Sign in', text: 'I wrote sign-up, login and Apple sign-in for both kinds of phone, and a password reset email that opens the app.' },
      { id: 'browse', name: 'Find an event', text: 'The first events load behind the opening screen, and the rest arrive as you scroll.' },
      { id: 'near', name: 'Enter an area', text: 'I wrote the location features, which notice when a phone enters an area.' },
      { id: 'pay', name: 'Buy a ticket', text: 'The server asks the payment company whether it was really paid before it books the ticket.' },
      { id: 'chat', name: 'Message the seller', text: 'Messages arrive live. A buyer who asks twice about a ticket returns to the same chat.' },
      { id: 'shared', name: 'Open the website', text: 'The app and the website share one Supabase backend, so a ticket sold on one is sold on both.' },
    ],
  },
  {
    id: 'pipeline',
    title: 'Research pipeline',
    pos: [0, 104],
    lines: [
      'A Python pipeline that collects details about IoT devices, from my job at Deakin.',
      'The dataset holds 3,999 devices, with the source recorded for each field.',
      'I also developed two ways to rate how risky each device is.',
    ],
    parts: [
      { id: 'collect', name: 'Collect a device', text: 'A two-stage Python pipeline. Language models pull the details of a device out of app listings, Android apps and other public sources.' },
      { id: 'source', name: 'Remove a source', text: 'Every field records where it came from, so you can tell exactly what each source gave.' },
      { id: 'standard', name: 'Check a standard', text: 'One of my two ratings is based on ETSI EN 303 645, a security standard for home IoT devices.' },
      { id: 'attacks', name: 'Known attacks', text: 'The other links a device to attack techniques in MITRE ATT&CK and to published vulnerabilities.' },
      { id: 'trace', name: 'Trace a rating', text: 'Devices and ratings are stored as linked facts (an ontology), so every rating can be followed back to its evidence.' },
      { id: 'all', name: 'See all 3,999', text: 'The real dataset holds 3,999 devices. Here is one dot for each.' },
    ],
  },
  {
    id: 'contact',
    title: 'Say hello',
    pos: [62, 76],
    lines: [
      'contact@abhinavsharma.cc',
      'linkedin.com/in/abhinav431',
      'I am looking for graduate and junior software engineering roles.',
    ],
  },
];
