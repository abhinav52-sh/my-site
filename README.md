# abhinavsharma.cc

The portfolio of **Abhinav Sharma**, Software Engineering graduate from Deakin University.

- **The site** is static HTML. Everything is drawn with 3,999 dots, one for each device in my dataset, by a small WebGL engine written for this site. Each project has a working recreation to try.
- **`/os/`** is a desktop in a browser tab: a terminal, network and encoding tools, five small games.
- **`/game/`** is a three.js driving game where each stop on the map is a project.

## Development

```bash
npm install
npm run dev
npm run build     # writes dist/
npm run preview
npm run lint
```

## Deploying

Cloudflare Pages builds it (build command `npm run build`, output directory `dist`). The build writes `_headers` and `_redirects`, which Cloudflare Pages applies.

## Where things are

| Path | What |
|------|------|
| `src/site/content.js` | The words on the main site |
| `src/site/` | Pages, styles, the 3,999 dots (`field.js`, `shapes.js`) and the live training demo (`fed.js`), a working copy of each project (`demos/`) and the VR rooms (`vr.js`, `vr/`, fetched only on a headset) |
| `src/components/`, `src/context/`, `src/data/apps.js` | The desktop |
| `src/game/` | The game |
| `scripts/site-pages.js` | Turns `src/site` into static HTML at build time |
| `public/resume.pdf` | The resume |

How the game is built: `docs/GAME.md`.

The typeface is a subset of [Mona Sans](https://github.com/github/mona-sans), SIL Open Font License.
