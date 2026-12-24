#!/usr/bin/env node
// Política de integração do projeto (decisão 027 do método).
// Lê processo/aprovacoes.json e decide se um PR segue a regra e se precisa da aprovação da pessoa.
// Decisão 033: lê também o papel e os cenários do PR e diz quais skills e personas o registro precisa mostrar.
// Decisão 034: só as áreas de "pedem_aprovacao", o merge que publica e a declaração da Lead pedem a pessoa;
// o PR diz isso na linha "Sua aprovação:" e na etiqueta (precisa-da-sua-aprovacao ou lead-integra).
//
// Uso:
//   node processo/scripts/politica-de-integracao.mjs --pr <N> [--resumo]
//   node processo/scripts/politica-de-integracao.mjs --arquivos a,b --trilha Padrão [--papel builder] [--cenarios "A, B"] [--linhas N] [--resumo]
//
// Saída: JSON (ou markdown com --resumo). Código 0: classificação coerente.
// Código 1: o PR não segue a política. Código 2: uso errado ou falha ao ler o PR.
// O CI roda este arquivo a partir da base do PR, para que um PR não afrouxe a própria checagem.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function sair(codigo, mensagem) {
  if (mensagem) process.stderr.write(`${mensagem}\n`);
  process.exit(codigo);
}

// Issue #27, revisão do PR #29: a comparação ignora maiúsculas (no macOS, processo/Hooks é a mesma pasta),
// o ** casa nome com quebra de linha (flag s), a caixa segue o Unicode (flag u: o s longo, U+017F, é um s) e
// "X/**" casa também o próprio X (um symlink ou submódulo). Os escapes abaixo só tocam caracteres de sintaxe, válidos com a flag u.
// Issue #32: quem compara dobra os dois lados, porque o macOS abre o mesmo arquivo com uma ligadura ou com o U+00DF no
// lugar de "ss". É a mesma conta do dobrar dos hooks; a política não importa nada para rodar sozinha.
const dobrar = (texto) => String(texto).normalize('NFD').toLowerCase().toUpperCase().toLowerCase();
function globParaRegex(glob) {
  if (glob.endsWith('/**')) return new RegExp(`${globParaRegex(glob.slice(0, -3)).source.slice(0, -1)}(?:/.*)?$`, 'isu');
  let r = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        i++;
        if (glob[i + 1] === '/') { i++; r += '(?:.*/)?'; } else r += '.*';
      } else r += '[^/]*';
    } else if (c === '?') r += '[^/]';
    else r += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${r}$`, 'isu');
}

function normalizarTrilha(t) {
  const s = String(t || '').trim().toLowerCase();
  if (s.startsWith('b')) return 'Básico';
  if (s.startsWith('pa')) return 'Padrão';
  if (s.startsWith('pr')) return 'Profundo';
  return null;
}

function trilhaDoCorpo(corpo) {
  const limpo = String(corpo || '').replace(/<!--[\s\S]*?-->/g, '');
  const m = limpo.match(/Impacto e motivo:\s*\**\s*(B[áa]sico|Padr[ãa]o|Profundo)\b/i);
  return m ? normalizarTrilha(m[1]) : null;
}

// Decisão 033: o papel e os cenários que o PR declara ("Papel:" e "Cenários:")
function campoDoCorpo(corpo, nome) {
  const limpo = String(corpo || '').replace(/<!--[\s\S]*?-->/g, '');
  const m = limpo.match(new RegExp(`${nome}:\\**\\s*([^\\n·]*)`, 'i'));
  const valor = m ? m[1].replace(/\*/g, '').trim() : '';
  return valor || null;
}

// Decisão 034: "Sua aprovação: precisa | não precisa", no topo do PR
const ETIQUETA_PESSOA = 'precisa-da-sua-aprovacao';
const ETIQUETA_LEAD = 'lead-integra';
function aprovacaoDoCorpo(corpo) {
  const valor = campoDoCorpo(corpo, 'Sua aprova[çc][ãa]o') || '';
  if (/^n[ãa]o\b/i.test(valor)) return false;
  if (/^precisa\b/i.test(valor)) return true;
  return null;
}

const comPrefixo = (s) => (/^(agent-skills|security-audit):/.test(s) ? s : `agent-skills:${s}`);
const semAcento = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const DIR_AGENTES = join(RAIZ, 'processo', 'agentes');

function papeisDoProjeto() {
  if (!existsSync(DIR_AGENTES)) return [];
  return readdirSync(DIR_AGENTES).filter((a) => a.endsWith('.md') && !a.startsWith('_')).map((a) => a.slice(0, -3));
}

function lerHarness(papel) {
  try { return readFileSync(join(DIR_AGENTES, `${papel}.md`), 'utf8'); } catch { return ''; }
}

// A linha "**Carregue sempre:**" do harness do papel
function skillsDoPapel(papel) {
  const linha = lerHarness(papel).split('\n').find((l) => l.includes('**Carregue sempre:**')) || '';
  return [...linha.matchAll(/`((?:agent-skills|security-audit):[a-z0-9-]+)`/g)].map((m) => m[1]);
}

// O mapa de cenários do harness da Builder: o nome em negrito e as skills da segunda coluna
function mapaDeCenarios() {
  const secao = (lerHarness('builder').split('## Mapa de cenários')[1] || '').split('\n## ')[0];
  const mapa = [];
  for (const linha of secao.split('\n')) {
    const m = linha.match(/^\| \*\*([^*]+)\*\*[^|]*\|([^|]*)\|/);
    if (!m) continue;
    const skills = [...m[2].matchAll(/`([a-z0-9-]+)`/g)].map((x) => comPrefixo(x[1]));
    mapa.push({ nome: m[1].trim(), skills: [...new Set(skills)] });
  }
  return mapa;
}

// As personas da tabela "Quanto verificar" do núcleo 01
// A quantidade é a dos itens da API: um arquivo renomeado conta como um, e não como os dois caminhos.
function personasDaTrilha(trilha, quantidade, linhas) {
  if (trilha === 'Profundo') return ['code-reviewer', 'test-engineer', 'security-auditor'];
  if (trilha !== 'Padrão') return [];
  const pequeno = quantidade <= 2 && linhas !== null && linhas < 50;
  return pequeno ? ['code-reviewer'] : ['code-reviewer', 'test-engineer'];
}

function exigencias({ papel, cenarios, trilha, quantidade, linhas, exigirPapel = true }) {
  const erros = [];
  const papeis = papeisDoProjeto();
  const skills = [];
  const somar = (skill, origem) => { if (!skills.some((s) => s.skill === skill)) skills.push({ skill, origem }); };
  if (!papel && exigirPapel) erros.push(`O PR não declara o papel. Preencha "Papel:" com o harness de quem fez o trabalho: ${papeis.join(', ')}.`);
  else if (papel && !papeis.includes(papel)) erros.push(`O papel "${papel}" não tem harness em processo/agentes/. Use: ${papeis.join(', ')}.`);
  else if (papel) for (const s of skillsDoPapel(papel)) somar(s, `papel ${papel}`);
  const mapa = mapaDeCenarios();
  const nomes = mapa.map((c) => c.nome).join(', ');
  const declarados = String(cenarios || '').split(/[,;]/).map((c) => c.trim()).filter(Boolean);
  if (['builder', 'lead'].includes(papel) && !declarados.length)
    erros.push(`O PR não declara o cenário. Preencha "Cenários:" com os nomes do mapa de processo/agentes/builder.md: ${nomes}.`);
  const validos = [];
  for (const c of declarados) {
    const achado = mapa.find((x) => semAcento(x.nome) === semAcento(c));
    if (!achado) { erros.push(`O cenário "${c}" não está no mapa de processo/agentes/builder.md. Use: ${nomes}.`); continue; }
    validos.push(achado.nome);
    for (const s of achado.skills) somar(s, `cenário ${achado.nome}`);
  }
  const personas = personasDaTrilha(trilha, quantidade, linhas).map((p) => ({ skill: `agent-skills:${p}`, origem: `trilha ${trilha}` }));
  const lead = skillsDoPapel('lead').map((skill) => ({ skill, origem: 'a Lead, na sessão que integra' }));
  return { papel: papel || null, cenarios: validos, skills_exigidas: skills, personas_exigidas: personas, skills_da_lead: lead, erros };
}

function avaliar({ arquivos, quantidade = arquivos.length, trilha, papel, cenarios, linhas = null, exigirPapel = true, aprovacao = null, etiquetas = null, errosDeLeitura = [] }, politica) {
  const areas = [];
  for (const [area, globs] of Object.entries(politica.areas_sensiveis || {})) {
    const padroes = globs.map((g) => globParaRegex(dobrar(g)));
    const tocados = arquivos.filter((a) => padroes.some((p) => p.test(dobrar(a))));
    if (tocados.length) areas.push({ area, arquivos: tocados });
  }
  const erros = [...errosDeLeitura];
  if (!trilha) erros.push('O PR não declara a trilha. Preencha "Impacto e motivo:" com Básico, Padrão ou Profundo.');
  else if (areas.length && trilha !== 'Profundo')
    erros.push(`O PR toca ${areas.map((a) => a.area).join(', ')} e declara ${trilha}. Área sensível pede Profundo.`);
  // Decisão 034: a trilha diz quanto verificar; só esta lista pede a pessoa. Sem "pedem_aprovacao", vale toda área sensível.
  const pedem = new Set(politica.pedem_aprovacao ?? Object.keys(politica.areas_sensiveis || {}));
  const daPessoa = areas.filter((a) => pedem.has(a.area)).map((a) => a.area);
  const motivos = [];
  if (daPessoa.length) motivos.push(`área que pede a pessoa (${daPessoa.join(', ')})`);
  if (politica.merge_publica === true) motivos.push('o merge publica');
  const pelosArquivos = [...motivos];
  if (aprovacao === true) motivos.push('a Lead declara no PR que precisa');
  const requer = motivos.length > 0;
  if (etiquetas) {
    if (aprovacao === null)
      erros.push('O PR não diz se precisa da sua aprovação. Comece a descrição com "**Sua aprovação:** precisa" ou "**Sua aprovação:** não precisa", com o motivo.');
    else if (aprovacao === false && pelosArquivos.length)
      erros.push(`O PR diz "Sua aprovação: não precisa", mas ${pelosArquivos.join(' e ')}. Corrija para "precisa".`);
    const esperada = requer ? ETIQUETA_PESSOA : ETIQUETA_LEAD;
    const outra = requer ? ETIQUETA_LEAD : ETIQUETA_PESSOA;
    if (!etiquetas.includes(esperada) || etiquetas.includes(outra))
      erros.push(`A etiqueta do PR precisa ser "${esperada}"${etiquetas.includes(outra) ? `, sem "${outra}"` : ''}: gh pr edit <N> --add-label ${esperada}${etiquetas.includes(outra) ? ` --remove-label ${outra}` : ''}`);
  }
  const ex = exigencias({ papel, cenarios, trilha, quantidade, linhas, exigirPapel });
  erros.push(...ex.erros);
  return { trilha, areas, requer_aprovacao: requer, motivos, aprovacao_declarada: aprovacao, etiquetas, ...ex, erros };
}

// Issue #24: a lista vem da API REST, que traz o caminho anterior do arquivo renomeado (previous_filename)
// e o apagado (status removed), e é lida em todas as páginas. A API devolve no máximo 3.000 arquivos:
// se a lista tiver menos itens do que o total do PR (changedFiles), o PR não passa sem ser conferido.
// Fontes: https://docs.github.com/en/rest/pulls/pulls#list-pull-requests-files e https://cli.github.com/manual/gh_api
// Uma falha nesta leitura vira erro do resultado, e não saída sem resposta: o PR não passa, e o commit segue na resposta.
function lerArquivos(gh, numero, total) {
  const r = spawnSync(gh, ['api', `repos/{owner}/{repo}/pulls/${numero}/files`, '--paginate', '--slurp'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) return { arquivos: [], erros: [`Não consegui ler a lista de arquivos do PR #${numero}: ${(r.stderr || '').trim()}`] };
  let paginas;
  try { paginas = JSON.parse(r.stdout); } catch { paginas = null; }
  if (!Array.isArray(paginas) || !paginas.every(Array.isArray))
    return { arquivos: [], erros: [`A lista de arquivos do PR #${numero} veio num formato que não conheço.`] };
  const itens = paginas.flat();
  const erros = [];
  // Cada item precisa do nome. A conta é dos nomes únicos (um item repetido entre páginas não conta duas
  // vezes), e precisa bater com o total do PR, para mais ou para menos.
  if (!itens.every((f) => f && typeof f.filename === 'string' && f.filename))
    erros.push(`A lista de arquivos do PR #${numero} tem item sem o nome do arquivo.`);
  const nomes = new Set(itens.map((f) => f?.filename).filter((c) => typeof c === 'string' && c));
  const arquivos = [...new Set([...nomes, ...itens.map((f) => f?.previous_filename).filter((c) => typeof c === 'string' && c)])];
  if (!Number.isInteger(total)) erros.push(`Não consegui ler o total de arquivos do PR #${numero} para conferir a lista.`);
  else if (nomes.size !== total)
    erros.push(`O PR #${numero} tem ${total} arquivos, e a consulta devolveu ${nomes.size}. A API lista no máximo 3.000: divida o PR.`);
  return { arquivos, quantidade: nomes.size, erros };
}

function lerPr(numero) {
  const gh = process.env.POLITICA_GH || 'gh';
  const r = spawnSync(gh, ['pr', 'view', String(numero), '--json', 'number,headRefOid,headRefName,body,changedFiles,additions,deletions,labels'], { encoding: 'utf8' });
  if (r.status !== 0) sair(2, `Não consegui ler o PR #${numero}: ${(r.stderr || '').trim()}`);
  const dados = JSON.parse(r.stdout);
  const linhas = Number.isFinite(dados.additions) ? dados.additions + (dados.deletions || 0) : null;
  const { arquivos, quantidade, erros } = lerArquivos(gh, numero, dados.changedFiles);
  // Se o PR recebeu um commit enquanto a lista era lida, a lista pode ser de outro commit.
  const depois = spawnSync(gh, ['pr', 'view', String(numero), '--json', 'headRefOid'], { encoding: 'utf8' });
  let shaDepois = null;
  try { shaDepois = JSON.parse(depois.stdout).headRefOid; } catch { shaDepois = null; }
  if (depois.status !== 0 || shaDepois !== dados.headRefOid)
    erros.push(`O PR #${numero} mudou durante a leitura (${String(dados.headRefOid).slice(0, 7)} e depois ${String(shaDepois).slice(0, 7)}). Rode de novo.`);
  return {
    pr: dados.number, sha: dados.headRefOid, branch: dados.headRefName || null, trilha: trilhaDoCorpo(dados.body),
    papel: (campoDoCorpo(dados.body, 'Papel') || '').toLowerCase() || null, cenarios: campoDoCorpo(dados.body, 'Cen[áa]rios'),
    arquivos, quantidade, linhas, errosDeLeitura: erros,
    aprovacao: aprovacaoDoCorpo(dados.body), etiquetas: (dados.labels || []).map((l) => l.name),
  };
}

const args = process.argv.slice(2);
const valor = (nome) => { const i = args.indexOf(nome); return i >= 0 ? args[i + 1] : undefined; };
let politica;
try {
  politica = JSON.parse(readFileSync(join(RAIZ, 'processo', 'aprovacoes.json'), 'utf8'));
} catch (e) {
  sair(2, `Não consegui ler processo/aprovacoes.json: ${e.message}`);
}
let entrada;
if (valor('--pr')) entrada = lerPr(valor('--pr'));
else if (valor('--arquivos') !== undefined)
  entrada = {
    pr: null, sha: null, branch: null, trilha: normalizarTrilha(valor('--trilha')), arquivos: valor('--arquivos').split(',').filter(Boolean),
    papel: (valor('--papel') || '').toLowerCase() || null, cenarios: valor('--cenarios') || null, linhas: valor('--linhas') === undefined ? null : Number(valor('--linhas')),
    // Sem --papel, o modo de arquivos só classifica a trilha e as áreas
    exigirPapel: valor('--papel') !== undefined,
  };
else sair(2, 'Uso: politica-de-integracao.mjs --pr <N> | --arquivos a,b --trilha <Básico|Padrão|Profundo> [--resumo]');

const resultado = { pr: entrada.pr, sha: entrada.sha, branch: entrada.branch, ...avaliar(entrada, politica) };
if (args.includes('--resumo')) {
  const linhas = [`## Política de integração${resultado.pr ? ` · PR #${resultado.pr}` : ''}`, '', `- Trilha: ${resultado.trilha || 'não declarada'}`];
  linhas.push(`- Áreas sensíveis: ${resultado.areas.length ? resultado.areas.map((a) => `${a.area} (${a.arquivos.join(', ')})`).join('; ') : 'nenhuma'}`);
  linhas.push(`- Sua aprovação: ${resultado.requer_aprovacao ? `**PRECISA** (${resultado.motivos.join(', ')})` : 'não precisa: a Lead integra'}`);
  linhas.push(`- Papel: ${resultado.papel || 'não declarado'}`);
  linhas.push(`- Cenários: ${resultado.cenarios.length ? resultado.cenarios.join(', ') : 'nenhum'}`);
  linhas.push(`- Skills exigidas: ${resultado.skills_exigidas.map((x) => x.skill).join(', ') || 'nenhuma'}`);
  linhas.push(`- Personas exigidas: ${resultado.personas_exigidas.map((x) => x.skill).join(', ') || 'nenhuma'}`);
  for (const e of resultado.erros) linhas.push(`- **Erro:** ${e}`);
  process.stdout.write(`${linhas.join('\n')}\n`);
} else process.stdout.write(`${JSON.stringify(resultado)}\n`);
process.exit(resultado.erros.length ? 1 : 0);
