import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Writes sw.js with the list of files to keep offline, read from disk once the build is written. */
function offline(): Plugin {
  const list = (root: string, dir: string) => readdirSync(`${root}/${dir}`).map((f) => `${dir}/${f}`);
  return {
    name: 'offline',
    apply: 'build',
    closeBundle() {
      const built = list('web', 'assets');
      const inPublic = [...['data', 'fonts', 'icons'].flatMap((d) => list('public', d)), 'app.webmanifest'];
      const template = readFileSync('src/sw.js', 'utf8');
      // The version changes only when one of these files does.
      const hash = createHash('sha256').update(built.join()).update(template).update(readFileSync('web/index.html'));
      for (const f of inPublic) hash.update(readFileSync(`public/${f}`));
      const files = ['/', ...[...built, ...inPublic].map((f) => '/' + f)];
      writeFileSync(
        'web/sw.js',
        template
          .replace('__VERSION__', hash.digest('hex').slice(0, 10))
          .replace("['__FILES__']", JSON.stringify(files)),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offline()],
  // The server and the APK read public/ directly: copying 60 MB of voices at each build would be waste.
  build: {
    outDir: 'web',
    emptyOutDir: true,
    copyPublicDir: false,
    rolldownOptions: { input: ['index.html', 'install.html'] },
  },
  // The phone and desktop apps build under mobile/ and desktop/: thousands of files that are no business of the page.
  server: {
    watch: { ignored: ['**/mobile/**', '**/desktop/**', '**/data/**'] },
    proxy: { '/api': 'http://localhost:5858', '/app.apk': 'http://localhost:5858' },
  },
});
