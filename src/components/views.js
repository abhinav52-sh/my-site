import { lazy } from 'react';

// One chunk per app, fetched when it is opened (or when its icon is pointed at).
const recreation = () => import('./apps/Recreation');
const load = {
  proj_tickets: recreation, proj_capstone: recreation, proj_pipeline: recreation, proj_apt: recreation, proj_helmet: recreation, proj_robot: recreation,
  terminal: () => import('./apps/Terminal'),
  skills: () => import('./apps/SystemMonitor'),
  notepad: () => import('./apps/Notepad'),
  settings: () => import('./apps/Settings'),
  game_snake: () => import('./games/SnakeGame'),
  game_2048: () => import('./games/Game2048'),
  game_tictactoe: () => import('./games/TicTacToe'),
  game_maze: () => import('./games/MazeGame'),
  game_tetris: () => import('./games/TetrisGame'),
};

export const VIEWS = Object.fromEntries(Object.entries(load).map(([id, fn]) => [id, lazy(fn)]));
export const warm = (id) => { load[id]?.().catch(() => { /* opening it will report the problem */ }); };
