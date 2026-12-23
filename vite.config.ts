import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Só entra na versão publicada: em desenvolvimento o Vite precisa de script solto na página.
const politica = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

const seguranca = (): Plugin => ({
  name: 'politica-de-conteudo',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: politica }, injectTo: 'head-prepend' },
    { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
  ],
});

export default defineConfig({ plugins: [react(), seguranca()], base: './' });
