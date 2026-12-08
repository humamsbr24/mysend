import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function githubPagesRootSync(): Plugin {
  return {
    name: 'github-pages-root-sync',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (cleanUrl === '/' || cleanUrl === '/index.html') {
          req.url = '/entry.html';
        }
        next();
      });
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const builtHtml = path.join(distDir, 'entry.html');
      if (!fs.existsSync(builtHtml)) return;

      const html = fs
        .readFileSync(builtHtml, 'utf8')
        .replace('href="./assets/manifest.json"', 'href="./manifest.json"')
        .replace('href="./assets/icon-192.png"', 'href="./icon-192.png"');

      // Ensure dist/index.html and dist/entry.html point to root PWA assets
      fs.writeFileSync(builtHtml, html);
      fs.writeFileSync(path.join(distDir, 'index.html'), html);

      // Sync compiled index.html and assets/ to repository root for GitHub Pages (main / root)
      fs.writeFileSync(path.resolve(__dirname, 'index.html'), html);

      const distAssets = path.join(distDir, 'assets');
      const rootAssets = path.resolve(__dirname, 'assets');
      if (fs.existsSync(rootAssets)) {
        fs.rmSync(rootAssets, { recursive: true, force: true });
      }
      if (fs.existsSync(distAssets)) {
        fs.mkdirSync(rootAssets, { recursive: true });
        for (const item of fs.readdirSync(distAssets)) {
          if (item === 'aistudio' || item === 'manifest.json' || item === 'icon-192.png') continue;
          fs.cpSync(path.join(distAssets, item), path.join(rootAssets, item), { recursive: true });
        }
      }

      // Keep root PWA assets synced from public/
      const publicDir = path.resolve(__dirname, 'public');
      for (const file of ['manifest.json', 'sw.js', 'icon-192.png', 'icon-512.png']) {
        const src = path.join(publicDir, file);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.resolve(__dirname, file));
        }
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), githubPagesRootSync()],
  build: {
    rollupOptions: {
      input: path.resolve(__dirname, 'entry.html'),
      output: {
        entryFileNames: 'assets/app.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: (assetInfo) => {
          const name = assetInfo.names?.[0] || assetInfo.name || '';
          if (name.endsWith('.css')) return 'assets/app.css';
          return 'assets/[name][extname]';
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
