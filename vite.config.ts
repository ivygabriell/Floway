// O `vite preview` serve os mesmos cabeçalhos que a Vercel, lidos do vercel.json: os testes no navegador
// e o Lighthouse rodam sobre ele (SPEC.md, "Segurança").
// Fontes: https://vite.dev/config/preview-options#preview-headers e
// https://vercel.com/docs/project-configuration/vercel-json#headers
import { defineConfig } from 'vite';
import vercel from './vercel.json' with { type: 'json' };

const cabecalhos = Object.fromEntries(
  vercel.headers.filter((h) => h.source === '/(.*)').flatMap((h) => h.headers.map((c) => [c.key, c.value])),
);

export default defineConfig({
  preview: { headers: cabecalhos },
});
