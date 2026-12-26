import { defineConfig } from 'vite';
import { API } from './src/api.ts';

// What the page may load and talk to: itself, and the Worker. Colours and sizes are written as styles on elements, so those are allowed.
const POLICY = `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: ${API}; font-src 'self'; connect-src 'self' ${API}; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'`;

export default defineConfig({
  base: '/ebert/',
  // Only in the built app: while it is worked on, Vite adds scripts of its own to the page.
  plugins: [{ name: 'policy', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }] }],
});
