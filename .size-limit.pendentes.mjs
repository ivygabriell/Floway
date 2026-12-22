// Peso do CSS e das fontes (CONSTRAINTS.md), rodado com --ignore-missing porque esses arquivos só nascem
// na issue #6. Uma entrada sem arquivo é pulada pelo size-limit, e esta configuração diz qual, para o
// portão nunca passar calado. O JavaScript fica na .size-limit.json, que não aceita arquivo ausente.
// Os caminhos pegam todo o dist/, inclusive o que vem copiado de public/, e não só o que o Vite gera.
// Fonte: https://github.com/ai/size-limit
import { globSync } from 'node:fs';

const entradas = [
  { name: 'CSS', path: 'dist/**/*.css', limit: '12 kB', gzip: true },
  { name: 'Fontes', path: 'dist/**/*.woff2', limit: '80 kB', brotli: false },
];

for (const e of entradas)
  if (globSync(e.path).length === 0)
    console.warn(`size-limit: entrada "${e.name}" PULADA, nenhum arquivo em ${e.path}. Ela ainda não prova nada.`);

export default entradas;
