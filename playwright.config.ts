// Testes no navegador, sobre a versão construída servida pelo `vite preview`, com os cabeçalhos do vercel.json.
// Fontes: https://playwright.dev/docs/test-webserver e https://playwright.dev/docs/test-configuration
import { defineConfig, devices } from '@playwright/test';

const ENDERECO = 'http://localhost:4173';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: ENDERECO,
    locale: 'pt-BR',
    // O fuso fixo evita que o dia vire no fuso do CI (SPEC.md, "Testes").
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'celular', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } } },
    { name: 'computador', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: ENDERECO,
    // Nunca reaproveita um servidor que já esteja na porta: ele pode não ter os cabeçalhos.
    reuseExistingServer: false,
  },
});
