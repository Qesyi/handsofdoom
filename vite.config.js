import { defineConfig } from 'vite';

// Two pages: the landing page (index.html) and the game itself (play.html).
export default defineConfig({
  base: './', // relative paths, so the build works at a domain root or in a sub-folder (GitHub Pages)
  build: { rollupOptions: { input: { main: 'index.html', play: 'play.html' } } },
});
