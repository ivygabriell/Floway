// O `vite preview` serve os mesmos cabeçalhos que a Vercel, lidos do vercel.json: os testes no navegador
// e o Lighthouse rodam sobre ele (SPEC.md, "Segurança").
// Com appType 'mpa', o preview não devolve a página inicial no lugar do que não existe: responde 404,
// como a Vercel.
// Fontes: https://vite.dev/config/shared-options#apptype, https://vite.dev/config/preview-options#preview-headers e
// https://vercel.com/docs/project-configuration/vercel-json#headers
import { defineConfig } from 'vite';
import vercel from './vercel.json' with { type: 'json' };

const cabecalhos = Object.fromEntries(
  vercel.headers.filter((h) => h.source === '/(.*)').flatMap((h) => h.headers.map((c) => [c.key, c.value])),
);

export default defineConfig({
  appType: 'mpa',
  preview: { headers: cabecalhos },
});
