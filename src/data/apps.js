// Everything the desktop can open. The key is the app id used in ?open= links
// that people have already shared, so never rename or remove one.
//   color  a work colour from system.css (--c-NAME); left out = neutral
//   short  a shorter name, for under an icon
//   say    one line under the dots while the app is pointed at
//   href   opening it leaves the desktop for that page
//   more   for a project: the page that tells the whole story
//   words  extra words people type in search and the terminal
export const APPS = {
  proj_tickets: { title: 'Ticket app', short: 'Tickets', width: 400, height: 720, color: 'tickets', say: 'Find an event and buy a ticket.', more: '/work/ticket-app/', words: 'tickets events mobile react native supabase intern' },
  proj_capstone: { title: 'DiscountMate', width: 960, height: 640, color: 'discountmate', say: 'Compare grocery prices.', more: '/work/discountmate/', words: 'capstone team web prices' },
  proj_pipeline: { title: 'IoT device research', short: '3,999 devices', width: 900, height: 590, color: 'iot', say: '3,999 devices, one dot each.', more: '/work/iot-devices/', words: 'pipeline dataset python job iot' },
  proj_apt: { title: 'Honours thesis', short: 'Thesis', width: 820, height: 660, color: 'thesis', say: 'Learning together, keeping data apart.', more: '/work/thesis/', words: 'apt threat detection federated detector' },
  proj_helmet: { title: 'Smart mining helmet', short: 'Helmet', width: 760, height: 500, color: 'helmet', say: 'Gas and heart rate, by radio.', more: '/work/mining-helmet/', words: 'helmet lora arduino' },
  proj_robot: { title: 'Patrol robot', short: 'Robot', width: 740, height: 690, color: 'robot', say: 'Drive it from here.', more: '/work/patrol-robot/', words: 'robot surveillance raspberry pi' },

  terminal: { title: 'Terminal', width: 700, height: 500, color: 'robot', say: 'Type help.', words: 'console command shell cli code' },
  skills: { title: 'Tools', width: 960, height: 700, color: 'discountmate', say: 'Fifteen small tools that run in your browser.', words: 'system monitor network device' },
  notepad: { title: 'Notepad', width: 620, height: 500, color: 'helmet', say: 'Notes stay on this device.', words: 'note text write' },
  settings: { title: 'Settings', width: 600, height: 560, color: 'thesis', say: 'Colours, text size, windows.', words: 'theme colour color preferences about' },

  game_snake: { title: 'Snake', width: 720, height: 680, color: 'robot', say: 'Eat, grow, do not crash.' },
  game_2048: { title: '2048', width: 480, height: 580, color: 'helmet', say: 'Slide, add, repeat.', words: 'numbers puzzle' },
  game_tictactoe: { title: 'Tic tac toe', width: 460, height: 560, color: 'discountmate', say: 'Three in a row.', words: 'noughts crosses xo' },
  game_maze: { title: 'Maze', width: 560, height: 640, color: 'tickets', say: 'Find the way out.', words: 'maze runner' },
  game_tetris: { title: 'Tetris', width: 560, height: 740, color: 'thesis', say: 'Blocks fall. Clear lines.', words: 'blocks' },
  signal_courier: { title: 'Drive through my work', short: 'Drive', href: '/game/', color: 'iot', say: 'A small world with a car in it.', words: 'signal courier drive car 3d game' },

  about: { title: 'Main site', href: '/', color: 'tickets', say: 'Back to where you came from.', words: 'about home profile portfolio abhinav me bio' },
  projects: { title: 'All my work', href: '/#work', color: 'iot', say: 'The six projects on one page.', words: 'projects work portfolio' },
  contact: { title: 'Contact me', href: '/#contact', color: 'helmet', say: 'Email, LinkedIn and GitHub.', words: 'email mail message linkedin github phone' },
};

export const PROJECTS = ['proj_tickets', 'proj_capstone', 'proj_pipeline', 'proj_apt', 'proj_helmet', 'proj_robot'];
export const GAMES = ['game_snake', 'game_2048', 'game_tictactoe', 'game_maze', 'game_tetris'];
export const SITE_LINKS = ['about', 'projects', 'contact'];

// An icon opens an app; three of them open one tool inside Tools directly.
// `key` is also the drawing (AppArt.jsx) and the shape the dots take (stage/shapes.js).
const app = (id) => ({ key: id, id, title: APPS[id].title, short: APPS[id].short, say: APPS[id].say, color: APPS[id].color, words: APPS[id].words });
const tool = (key, title, say, color) => ({ key, id: 'skills', title, say, color, params: { initialTool: key } });

const TOOL_ICONS = [
  tool('speed', 'Speed test', 'How fast is this connection?', 'iot'),
  tool('chirp', 'Text to sound', 'Send words as sound.', 'thesis'),
  tool('listen', 'See sound', 'The dots move to your microphone.', 'tickets'),
];
// The dock, in three groups, and everything there is, for the launcher and phones.
export const DOCK = [
  PROJECTS.map(app),
  ['terminal', 'skills', 'notepad'].map(app),
  ['game_snake', 'game_tetris', 'signal_courier'].map(app),
];
export const SHELVES = [
  { label: 'My work', icons: PROJECTS.map(app) },
  { label: 'Apps', icons: [...['terminal', 'skills'].map(app), ...TOOL_ICONS, ...['notepad', 'settings'].map(app)] },
  { label: 'Games', icons: [...['signal_courier', 'game_snake', 'game_tetris', 'game_2048', 'game_maze', 'game_tictactoe'].map(app)] },
];
export const iconFor = app;

// Colour variables for an app's icon or window: --c the work colour, --c-d the
// same dark enough for text on light, --p the colour of the dots and drawings.
export const appVars = (color) => (color
  ? { '--c': `var(--c-${color})`, '--c-d': `var(--c-${color}-d)`, '--on-c': 'var(--ink)', '--p': `var(--d-${color})` }
  : { '--c': 'var(--text)', '--c-d': 'var(--text)', '--on-c': 'var(--bg)', '--p': 'var(--text)' });
