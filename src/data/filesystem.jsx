import React from 'react';
import { HelmetApp, APTApp, CapstoneApp, RobotApp, DevDeakinApp } from '../components/ProjectPages';

export const fileSystem = {
  about: {
    title: "User Profile",
    icon: "/icons/user.svg",
    width: 450,
    height: 600,
    type: "profile",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  contact: {
    title: "Contact Me",
    icon: "/icons/mail.svg",
    width: 440,
    height: 600,
    type: "contact",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  skills: {
    title: "System Monitor",
    icon: "/icons/monitor.svg",
    width: 600,
    height: 450,
    type: "monitor",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  projects: {
    title: "File Manager",
    icon: "/icons/folder.svg",
    width: 700,
    height: 450,
    type: "explorer",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  terminal: {
    title: "Terminal",
    icon: "/icons/terminal.svg",
    width: 600,
    height: 350,
    type: "terminal",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  properties: {
    title: "Properties",
    icon: "/icons/info.svg",
    width: 350,
    height: 450,
    type: "properties",
    category: "system",
    desktop: false,
    startMenu: false,
    pinned: false
  },

  notepad: {
    title: "Notepad",
    icon: "/icons/notepad.svg",
    width: 600,
    height: 450,
    type: "notepad",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  settings: {
    title: "Settings",
    icon: "/icons/settings.svg",
    width: 700,
    height: 500,
    type: "settings",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  // --- Games ---
  game_snake: {
    title: "Snake",
    icon: "/icons/snake.svg",
    width: 600,
    height: 500,
    type: "game_snake",
    category: "games",
    desktop: false,
    startMenu: true,
    pinned: true
  },
  game_2048: {
    title: "2048",
    icon: "/icons/g2048.svg",
    width: 500,
    height: 600,
    type: "game_2048",
    category: "games",
    desktop: false,
    startMenu: true,
    pinned: true
  },
  game_tictactoe: {
    title: "Tic Tac Toe",
    icon: "/icons/tictactoe.svg",
    width: 400,
    height: 500,
    type: "game_tictactoe",
    category: "games",
    desktop: false,
    startMenu: true,
    pinned: true
  },
  game_maze: {
    title: "Maze Runner",
    icon: "/icons/maze.svg",
    width: 600,
    height: 500,
    type: "game_maze",
    category: "games",
    desktop: false,
    startMenu: true,
    pinned: true
  },
  game_tetris: {
    title: "Tetris",
    icon: "/icons/tetris.svg",
    width: 500,
    height: 650,
    type: "game_tetris",
    category: "games",
    desktop: false,
    startMenu: true,
    pinned: true
  },

  // --- Projects ---
  proj_helmet: {
    title: "Smart Helmet",
    icon: "/icons/helmet.svg",
    width: 540,
    height: 620,
    category: "projects",
    desktop: false,
    startMenu: true,
    pinned: false,
    content: <HelmetApp />
  },

  proj_apt: {
    title: "APT Detection Research",
    icon: "/icons/shield.svg",
    width: 620,
    height: 650,
    category: "research",
    desktop: false,
    startMenu: true,
    pinned: true,
    content: <APTApp />
  },

  proj_capstone: {
    title: "DiscountMate",
    icon: "/icons/chart.svg",
    width: 600,
    height: 660,
    category: "projects",
    desktop: false,
    startMenu: true,
    pinned: false,
    content: <CapstoneApp />
  },
  proj_robot: {
    title: "Patrolling Robot",
    icon: "/icons/robot.svg",
    width: 480,
    height: 580,
    category: "projects",
    desktop: false,
    startMenu: true,
    pinned: false,
    content: <RobotApp />
  },
  proj_dev: {
    title: "DevDeakin",
    icon: "/icons/code.svg",
    width: 480,
    height: 580,
    category: "projects",
    desktop: false,
    startMenu: true,
    pinned: false,
    content: <DevDeakinApp />
  }
};