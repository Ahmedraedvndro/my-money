import { defineConfig } from 'vite';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

// Writes sw.js at build time with the list of the app's files to keep offline.
// (A tiny home-made version of vite-plugin-pwa, so no extra download is needed.)
function serviceWorker() {
  return {
    name: 'my-money-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = [
        '/index.html',
        ...Object.keys(bundle).map(f => '/' + f),
        ...readdirSync('public').map(f => '/' + f),
      ]
        .filter(f => !f.endsWith('.map'))
        .sort();
      const version = createHash('sha256').update(files.join('\n')).digest('hex').slice(0, 12);
      const code = readFileSync('src/sw-template.js', 'utf8')
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(files, null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: code });
    },
  };
}

export default defineConfig({
  plugins: [serviceWorker()],
  build: { target: 'es2020' },
});
