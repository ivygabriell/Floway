// Testes de lógica e de scripts. As metas de cobertura são as do CONSTRAINTS.md.
// Fonte: https://vitest.dev/config/coverage
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,js,mts,mjs}', 'scripts/**/*.test.ts'],
    // Os testes de scripts/ abrem processos (git, node, gh falso) e passavam dos 5 s padrão com a máquina carregada.
    // Fonte: https://vitest.dev/config/testtimeout
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,js,mts,mjs}'],
      // Só ligam ou desenham; quem os prova é o Playwright (CONSTRAINTS.md, "Fora da cobertura").
      exclude: [
        'src/**/*.test.{ts,js,mts,mjs}',
        'src/principal.ts',
        'src/conversa/vista.ts',
        'src/movimento/rolagem.ts',
        'src/movimento/anel.ts',
        'src/movimento/rede.ts',
        'src/movimento/bot.ts',
      ],
      thresholds: {
        lines: 80,
        branches: 80,
        'src/conversa/**': { lines: 95, branches: 95 },
      },
    },
  },
});
