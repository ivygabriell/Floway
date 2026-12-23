// O `vite preview` serve os mesmos cabeçalhos que a Vercel, lidos do vercel.json: os testes no navegador
// e o Lighthouse rodam sobre ele (SPEC.md, "Segurança").
// Com appType 'mpa', o preview não devolve a página inicial no lugar do que não existe: responde 404,
// como a Vercel.
// Fontes: https://vite.dev/config/shared-options#apptype, https://vite.dev/config/preview-options#preview-headers e
// https://vercel.com/docs/project-configuration/vercel-json#headers
import { defineConfig, loadEnv } from 'vite';
import { lerWhatsapp, WHATSAPP_DE_TESTE } from './src/config.ts';
import vercel from './vercel.json' with { type: 'json' };

const cabecalhos = Object.fromEntries(
  vercel.headers.filter((h) => h.source === '/(.*)').flatMap((h) => h.headers.map((c) => [c.key, c.value])),
);

export default defineConfig(({ command, mode }) => {
  // O index.html usa %VITE_WHATSAPP%. O número é conferido aqui: ausente, vale o de teste, com aviso;
  // malformado, a construção para. O .env.local é o da pasta deste arquivo, chamem a construção de onde for.
  // Fonte: https://vite.dev/guide/env-and-mode#html-constant-replacement
  const whatsapp = lerWhatsapp(loadEnv(mode, import.meta.dirname).VITE_WHATSAPP);
  if (command === 'build' && whatsapp === WHATSAPP_DE_TESTE)
    console.warn('VITE_WHATSAPP: construção com o número de teste, que não existe. Não serve para o site final.');

  return {
    appType: 'mpa',
    define: { 'import.meta.env.VITE_WHATSAPP': JSON.stringify(whatsapp) },
    preview: { headers: cabecalhos },
  };
});
