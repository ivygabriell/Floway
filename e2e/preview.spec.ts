// O `vite preview` responde 404 ao que não existe, como a Vercel: uma fonte ou imagem com caminho errado
// não pode passar por certa só porque o servidor devolveu a página inicial.
import { expect, test } from '@playwright/test';

test('arquivo que não existe responde 404', async ({ request }) => {
  const resposta = await request.get('/fontes/nao-existe.woff2');

  expect(resposta.status()).toBe(404);
});

test('página que não existe responde 404', async ({ request }) => {
  const resposta = await request.get('/nao-existe');

  expect(resposta.status()).toBe(404);
});

test('a página inicial responde 200', async ({ request }) => {
  const resposta = await request.get('/');

  expect(resposta.status()).toBe(200);
});
