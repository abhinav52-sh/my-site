import { buildApt } from './worlds/apt.js';
import { buildHelmet } from './worlds/helmet.js';
import { buildCapstone } from './worlds/capstone.js';
import { buildContact } from './worlds/contact.js';
import { buildRobot } from './worlds/robot.js';
import { buildTickets } from './worlds/tickets.js';
import { buildPipeline } from './worlds/pipeline.js';

// Pocket worlds: one small scene per stop, entered from its pad. Each builder
// takes { renderer, showCard, setProgress, setParts } and returns { scene, camera,
// hud(), parts (kit.parts) or progress(), update(dt, t, controls), onPointerDown?(raycaster), getAction?(),
// dispose() }.
const BUILDERS = {
  apt: buildApt, helmet: buildHelmet, capstone: buildCapstone, contact: buildContact,
  robot: buildRobot, tickets: buildTickets, pipeline: buildPipeline,
};
export const POCKET_IDS = Object.keys(BUILDERS);
export const buildPocketWorld = (id, ctx) => BUILDERS[id](ctx);
