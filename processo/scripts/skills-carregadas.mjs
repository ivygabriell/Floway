#!/usr/bin/env node
// O que o registro de skills mostra (decisão 033 do método).
//
// Uso:
//   node processo/scripts/skills-carregadas.mjs --pr <N>       a seção "Skills usadas" do PR: cada skill e persona exigida, e se foi carregada
//   node processo/scripts/skills-carregadas.mjs [--branch <b>] o que foi carregado na branch (a atual, por padrão)
//
// Código 0: tudo o que o PR exige está no registro. Código 1: falta alguma. Código 2: uso errado ou falha ao ler o PR.
// O guarda exige as skills da Lead na sessão que integra; aqui elas contam em qualquer sessão.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { avaliarPr, branchAtual, conferirSkills, lerSkills } from '../hooks/registro.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const valor = (nome) => { const i = args.indexOf(nome); return i >= 0 ? args[i + 1] : undefined; };
const quando = (e) => (e?.em ? e.em.slice(0, 16).replace('T', ' ') : '');

if (valor('--pr')) {
  const pr = Number(valor('--pr'));
  const r = avaliarPr(RAIZ, pr);
  if (r.falha) { process.stderr.write(`Não consegui avaliar o PR #${pr}: ${r.falha}\n`); process.exit(2); }
  const registro = lerSkills(RAIZ);
  const { linhas } = conferirSkills(RAIZ, r, '*');
  const ultima = (l) => registro.filter((e) => (e.skill === l.skill || `agent-skills:${e.skill}` === l.skill) && (l.tipo !== 'persona' || (e.prs || []).includes(pr))).at(-1);
  const saida = [
    '## Skills usadas',
    '',
    `Registro do hook \`registrar-skill.mjs\` para o PR #${pr} (branch \`${r.branch || '?'}\`, papel ${r.papel || 'não declarado'}, trilha ${r.trilha || 'não declarada'}).`,
    '',
    '| Exigida | Por quê | Carregada | Quando |',
    '|---|---|---|---|',
    ...linhas.map((l) => `| \`${l.skill}\` | ${l.origem} | ${l.carregada ? 'sim' : 'não'} | ${l.carregada ? quando(ultima(l)) : ''} |`),
  ];
  const extras = registro.filter((e) => e.tipo === 'skill' && e.branch === r.branch && !linhas.some((l) => l.skill === e.skill || l.skill === `agent-skills:${e.skill}`));
  const nomesExtras = [...new Set(extras.map((e) => e.skill))];
  if (nomesExtras.length) saida.push('', `Também carregadas na branch: ${nomesExtras.map((s) => `\`${s}\``).join(', ')}.`);
  if (r.erros?.length) saida.push('', ...r.erros.map((e) => `- **Erro da política:** ${e}`));
  process.stdout.write(`${saida.join('\n')}\n`);
  process.exit(linhas.some((l) => !l.carregada) || r.erros?.length ? 1 : 0);
}

const branch = valor('--branch') || branchAtual(RAIZ);
const daBranch = lerSkills(RAIZ).filter((e) => e.branch === branch);
const saida = [`## Skills carregadas na branch \`${branch || '?'}\``, ''];
if (!daBranch.length) saida.push('Nenhuma carga registrada. Carregue cada skill pela ferramenta Skill, com o nome completo (`agent-skills:<nome>`).');
for (const e of daBranch) saida.push(`- \`${e.skill}\` · ${e.tipo === 'persona' ? `persona, PR ${(e.prs || []).map((n) => `#${n}`).join(', ') || 'sem #N'}` : e.via} · ${quando(e)}`);
process.stdout.write(`${saida.join('\n')}\n`);
process.exit(0);
