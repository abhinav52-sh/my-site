import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { speedtestPayload } from './scripts/speedtest-payload.js'
import { sitePages } from './scripts/site-pages.js'

const page = (path) => resolve(import.meta.dirname, path)

// https://vite.dev/config/
export default defineConfig({
  appType: 'mpa',
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        home: page('index.html'),
        tickets: page('work/ticket-app/index.html'),
        discountmate: page('work/discountmate/index.html'),
        thesis: page('work/thesis/index.html'),
        iot: page('work/iot-devices/index.html'),
        helmet: page('work/mining-helmet/index.html'),
        robot: page('work/patrol-robot/index.html'),
        notfound: page('404.html'),
        os: page('os/index.html'),
        play: page('game/index.html'),
      },
      output: {
        // three.js and the game stay out of everything else. Rollup moves a
        // manual chunk's unassigned dependencies INTO that chunk, so whatever
        // the game shares with the desktop gets a chunk of its own.
        // Vite's own preload helper is shared by every page: left alone, it
        // lands in `game` and the home page then loads the whole game.
        manualChunks(id) {
          if (id.includes('vite/preload-helper')) return 'preload';
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/cannon-es')) return 'physics'; // the game only
          if (id.includes('/src/game/')) return 'game';
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          if (/\/src\/utils\/(swipe|analytics|useReducedMotion)\.js$/.test(id)) return 'shared';
          return undefined;
        },
      },
    },
  },
  plugins: [
    react(),
    sitePages(),
    // The desktop's speed test: emits speedtest/payload.bin + ping.txt (never cached).
    speedtestPayload(),
  ],
})
