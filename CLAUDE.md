# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start dev server (Vite HMR)
npm run build     # Production build
npm run preview   # Preview production build locally
npm run lint      # ESLint check
```

No test suite exists in this project.

## Architecture

This is a React 19 + Vite portfolio website styled as a desktop OS ("AbhinavOS v6.0 Aurora"). The UI simulates a full windowed desktop environment: draggable/resizable windows, a taskbar, start menu, right-click context menus, snap previews, a command palette (Ctrl+K), and a virtual terminal. There are no other runtime dependencies — no router, no CSS framework, no state library.

### Design assets (all original, generated — never hand-edit outputs)

- `public/icons/*.svg` — the "Aurora" icon set. Regenerate via `python3 scripts/generate-icons.py`; edit glyphs/palette in that script, not the SVG files. Gradients use `userSpaceOnUse` because objectBoundingBox gradients silently vanish on straight horizontal/vertical strokes
- `public/wallpaper.png` + `public/wallpapers/*.png` — generated via `python3 scripts/generate-wallpapers.py` (JPEG data despite `.png` names, keep them small)
- No external icon/image CDNs anywhere — everything is self-hosted and offline-capable

### Core state: `OSContext`

`src/context/OSContext.jsx` is the single global store. It manages:
- **Window lifecycle**: `openApp`, `closeApp`, `minimizeApp`, `maximizeApp`, `restoreApp`, `focusApp`, `centerApp` — all keyed by app ID. `openApp(appId, params)` merges `params` into the window object (e.g., `initialInput` for the terminal, `initialTab` for settings)
- **Desktop icon positions**: drag-and-snap grid stored in state, reset via `resetIcons()`
- **Theming**: two layers — `osTheme` (selects from `THEMES`) and `themeConfig` (accent color, opacity, font size, retro mode). Both are persisted to `localStorage` and applied as CSS variables (`--os-theme-*`, `--accent`, etc.) on `document.documentElement`
- **Layout mode**: `layoutMode` (`default` / `win11` / `macos`) changes taskbar/window chrome styling, persisted to `localStorage`
- **Mobile**: `isMobile` (viewport < 768px) is set on resize; windows auto-maximize and are forced fullscreen on mobile
- **Sound, particles, taskbar config, command palette**: all togglable; most persisted to `localStorage`
- **Toast notifications**: `notify(message, icon)` queues an auto-dismissing toast (max 3), rendered by `src/components/Notifications.jsx` bottom-right above the taskbar

Consume via the `useOS()` hook.

### App registry: `src/data/filesystem.jsx`

Every openable window (portfolio sections, games, system apps, project detail pages) is registered here as a key → config object. The key is the `appId` used everywhere (e.g., `openApp('about')`). Each entry declares `title`, `icon`, `width`, `height`, and flags like `desktop` (show on desktop), `startMenu`, `pinned`.

Entries render in one of two ways in `Window.jsx`:
- A `type` field (`profile`, `terminal`, `explorer`, `monitor`, `contact`, `settings`, `notepad`, `properties`, `game_*`) maps to a component in `src/components/apps/` or `src/components/games/` via a switch
- No `type`: the entry's inline `content` JSX is rendered directly — this is how project detail pages (`proj_*`) work. `src/components/ProjectPages.jsx` is now just a barrel re-exporting one file per project from `src/components/projects/`. Each project app has a layout shaped to its core idea, NOT a shared template — APT is a research/results dashboard (interactive PR-curve, SHAP bars, ablation), Helmet is a live telemetry HMI (animated gauges + trippable hazard), Robot is an ops console (patrol map + camera feed + event log), DiscountMate is a product case study (price chart + org tree), DevDeakin is the app shown inside browser chrome. Pure geometry helpers live in `src/utils/viz.js` so the component files stay fast-refresh clean

`npm run lint` is fully clean (0 errors, 0 warnings) — keep it that way. The few `eslint-disable-next-line` comments in the codebase document intentional patterns (game-loop closures, DOM-measurement effects); don't add new ones without a stated reason.

### Window rendering: `src/components/Window.jsx`

Receives a `win` object from context and handles drag, resize (8 handles), edge-snap (left/right/top/corners via global `snapState`), and maximize/restore animation logic.

### Boot and deep linking: `App.jsx` + `OSContext.jsx`

`App.jsx` shows a boot overlay (duration in `src/data/config.js`), preloads the wallpaper and avatar, then auto-opens and maximizes the `about` app (or the `?open=` target).

Deep-link query params (full reference with examples in README.md):
- `?theme=` / `?layout=` — consumed by `OSContext` state *initializers* via the module-level `BOOT_PARAMS`; validated against `THEMES` / known layouts. Deliberately session-only: they're never written to `localStorage`, so shared links don't clobber a visitor's saved preferences
- `?open=<appId>` — handled in `App.jsx`'s boot effect; validated against `fileSystem`; takes precedence over `?term=`
- `/search`/`/q` + `?term=` — legacy keyword matching (terminal-like terms open the terminal with the term as `initialInput`)
- After applying, `App.jsx` strips handled params with `history.replaceState` — don't add params that must survive refresh
- The command palette's "Copy Link to This Setup" action generates these URLs; if you add a new deep-link param, update `copySetupLink` and README.md

### PWA: `vite.config.js`

`vite-plugin-pwa` generates the manifest + auto-updating service worker. Whole app is precached (~630 KB, fully offline since all assets are self-hosted); alternate wallpapers in `public/wallpapers/` are excluded from precache and runtime-cached on first use. Manifest `shortcuts` reuse `?open=` deep links. PWA icons are `public/pwa-*.png`. `OSContext` captures `beforeinstallprompt` and exposes `canInstall`/`promptInstall` (used by the palette's Install action). Note: `personal_image.png` and `wallpaper.png` are JPEG-encoded despite the `.png` names — keep them small, the avatar was once 4.9 MB.

### Content data files (edit these to update portfolio content)

| File | What it controls |
|------|-----------------|
| `src/data/userProfile.js` | Name, bio, skills, timeline, experience, `RESEARCH_DATA` (profile's Research Spotlight metrics) and `FEATURED_PROJECTS` (profile's Featured Work strip) |
| `src/data/filesystem.jsx` | Project detail pages (inline `ProjectLayout` components), app registry |
| `src/data/themes.js` | Available OS themes (bg, accent, card colors) |
| `src/data/config.js` | Boot timing, default window dimensions, taskbar height |
| `src/data/systemData.js` | Data shown in SystemMonitor / skills app |

### Utilities

- `src/utils/layout.js` — `getLayoutMetrics(layoutMode)` returns the menu-bar/taskbar pixel space each layout occupies; Window maximize/snap/drag bounds, SnapPreview, and Desktop sizing all derive from it. Change taskbar dimensions here, not inline
- `src/utils/analytics.js` — GA4 event wrappers (`trackAppOpen`, `trackThemeChange`, etc.); all no-op if `window.gtag` is absent
- `src/utils/sounds.js` — Web Audio system sounds, gated by the context's `soundEnabled` flag

### Styling gotcha

Accent tints must use `color-mix(in srgb, var(--os-theme-accent, #3daee9) N%, transparent)`. The codebase previously used `'var(--os-theme-accent)25'`-style hex-alpha suffixes, which are invalid CSS and silently render nothing — don't reintroduce that pattern.

### Public assets

`/public/resume.pdf`, `/public/personal_image.png`, `/public/wallpaper.png` are served statically and referenced by path (e.g., `/wallpaper.png`). `/public/ga.js` is the analytics bootstrap and `/public/_headers` sets hosting response headers.
