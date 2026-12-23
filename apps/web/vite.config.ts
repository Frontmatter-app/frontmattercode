import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { type Plugin, defineConfig } from 'vite';

const BINARY_OR_IGNORED_EXT = new Set([
  '.mp4',
  '.webm',
  '.mov',
  '.gif',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.ico',
  '.pdf',
  '.zip',
  '.woff',
  '.woff2',
  '.ttf',
]);

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.cache',
  'media',
  'recordings',
  'screenshots',
]);

function collectExampleFiles(rootDir: string, currentDir = rootDir): Record<string, string> {
  if (!existsSync(currentDir)) return {};
  const out: Record<string, string> = {};

  for (const entry of readdirSync(currentDir)) {
    if (entry.startsWith('.')) continue;
    const full = join(currentDir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (IGNORED_DIRS.has(entry)) continue;
      Object.assign(out, collectExampleFiles(rootDir, full));
    } else if (st.isFile()) {
      const ext = extname(entry).toLowerCase();
      if (BINARY_OR_IGNORED_EXT.has(ext)) continue;
      const rel = relative(rootDir, full).replace(/\\/g, '/');
      out[rel] = readFileSync(full, 'utf8');
    }
  }
  return out;
}

function frontmattercodeExamplesPlugin(): Plugin {
  const virtualId = 'virtual:frontmattercode-examples';
  const resolvedId = `\0${virtualId}`;
  const examplesDir = resolve(
    process.env.CF_EXAMPLES_DIR || resolve(__dirname, '../../examples'),
  );
  const externalPublicRoot = process.env.CF_PUBLIC_ROOT
    ? resolve(process.env.CF_PUBLIC_ROOT)
    : null;

  return {
    name: 'frontmattercode-virtual-examples',
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return null;
    },
    load(id) {
      if (id === resolvedId) {
        const files = collectExampleFiles(examplesDir);
        return `export default ${JSON.stringify(files)};`;
      }
      return null;
    },
    configureServer(server) {
      if (existsSync(examplesDir)) {
        server.watcher.add(examplesDir);
        const reload = (file: string) => {
          if (file.startsWith(examplesDir)) {
            const mod = server.moduleGraph.getModuleById(resolvedId);
            if (mod) server.moduleGraph.invalidateModule(mod);
            server.ws.send({ type: 'full-reload' });
          }
        };
        server.watcher.on('change', reload);
        server.watcher.on('add', reload);
        server.watcher.on('unlink', reload);
      }

      if (externalPublicRoot && existsSync(externalPublicRoot)) {
        server.middlewares.use((req, res, next) => {
          if (!req.url) return next();
          const cleanPath = decodeURIComponent(req.url.split('?')[0] ?? '').replace(/^\/+/, '');
          if (!cleanPath) return next();
          const candidate = resolve(externalPublicRoot, cleanPath);
          if (
            candidate.startsWith(externalPublicRoot) &&
            existsSync(candidate) &&
            statSync(candidate).isFile()
          ) {
            const ext = extname(candidate).toLowerCase();
            const mime =
              ext === '.mp4'
                ? 'video/mp4'
                : ext === '.webm'
                  ? 'video/webm'
                  : ext === '.gif'
                    ? 'image/gif'
                    : ext === '.png'
                      ? 'image/png'
                      : ext === '.jpg' || ext === '.jpeg'
                        ? 'image/jpeg'
                        : 'application/octet-stream';
            res.setHeader('Content-Type', mime);
            res.end(readFileSync(candidate));
            return;
          }
          next();
        });
      }
    },
  };
}

export default defineConfig({
  base: process.env.GITHUB_PAGES_BASE || '/',
  plugins: [frontmattercodeExamplesPlugin(), react()],
  server: {
    fs: {
      allow: [
        resolve(__dirname, '../..'),
        ...(process.env.CF_EXAMPLES_DIR ? [resolve(process.env.CF_EXAMPLES_DIR)] : []),
        ...(process.env.CF_PUBLIC_ROOT ? [resolve(process.env.CF_PUBLIC_ROOT)] : []),
      ],
    },
  },
  resolve: {
    alias: {
      '@frontmattercode/react/styles.css': resolve(
        __dirname,
        '../../packages/react/src/styles/frontmattercode.css',
      ),
      '@frontmattercode/react': resolve(__dirname, '../../packages/react/src/index.ts'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@codemirror') || id.includes('@lezer')) {
            return 'codemirror';
          }
          if (id.includes('sucrase')) {
            return 'sucrase';
          }
        },
      },
    },
  },
});
