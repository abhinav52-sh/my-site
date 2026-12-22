// Vite plugin: renders the static site (src/site) to plain HTML.
//
// Every page is an HTML stub on disk holding `<!--page:NAME-->`. The body is
// React markup rendered here, at build time (or per request in dev); no React
// is sent to the visitor. In a build it also inlines the page's stylesheet and
// writes the inline scripts' hashes into the Content-Security-Policy.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const ENTRY = '/src/site/render.jsx';
const MARK = /<!--page:([\w/-]+)-->/;

export function sitePages() {
  let root;
  let renderer; // a private Vite server, only used while building
  let building = false;

  const render = async (server, name) => {
    const mod = await server.ssrLoadModule(ENTRY);
    return mod.renderPage(name);
  };

  return {
    name: 'site-pages',
    configResolved(config) { root = config.root; building = config.command === 'build'; },

    async buildStart() {
      if (!building) return;
      renderer = await createServer({
        root, configFile: false, appType: 'custom', logLevel: 'error', plugins: [react()],
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true, include: [] },
      });
    },
    async closeBundle() { await renderer?.close(); renderer = null; },

    transformIndexHtml: {
      order: 'pre',
      async handler(html, ctx) {
        const match = html.match(MARK);
        if (!match) return html;
        const page = await render(ctx.server || renderer, match[1]);
        return html.replace('<!--head-->', () => page.head).replace(MARK, () => page.body);
      },
    },

    // Dev only: a full reload when any part of the static site changes.
    handleHotUpdate({ file, server }) {
      if (file.includes('/src/site/') && file.endsWith('.jsx')) server.ws.send({ type: 'full-reload' });
    },

    generateBundle: {
      order: 'post',
      async handler(_, bundle) {
        const hashes = new Set();
        for (const item of Object.values(bundle)) {
          if (!item.fileName.endsWith('.html')) continue;
          let html = String(item.source);
          if (html.includes('data-site')) {
            html = html.replace(/<link rel="stylesheet"[^>]*href="\/([^"]+\.css)"[^>]*>/g, (tag, file) => (
              bundle[file] ? `<style>${bundle[file].source}</style>` : tag
            ));
          }
          for (const m of html.matchAll(/<script(?: type="speculationrules")?>([\s\S]*?)<\/script>/g)) {
            hashes.add(`'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
          }
          // The home page's portrait should not wait for main.js to ask for it.
          if (html.includes('data-dots')) {
            const field = Object.values(bundle).find((c) => c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/site/field.js'));
            const need = field ? [field.fileName, ...field.imports] : [];
            html = html.replace('</head>', () => `${need.map((f) => `<link rel="modulepreload" crossorigin href="/${f}">`).join('')}</head>`);
          }
          item.source = html;
        }
        const headers = await readFile(resolve(root, 'src/site/_headers'), 'utf8');
        this.emitFile({ type: 'asset', fileName: '_headers', source: headers.replace('__INLINE_HASHES__', [...hashes].join(' ')) });
      },
    },
  };
}
