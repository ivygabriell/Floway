// Onde ficam as aprovações que a pessoa escreveu (decisão 027 do método).
// O arquivo mora no diretório comum do Git (fora do que é versionado) e é o mesmo para todas as worktrees.
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const NOME_REGISTRO = 'aprovacoes-registradas.json';

// Issue #32: o macOS abre o mesmo arquivo com outra caixa e com caracteres equivalentes: a ligadura U+FB06 é "st",
// o U+00DF e o U+1E9E são "ss", o U+212A é "k". A ida e volta da caixa desfaz as ligaduras, que as flags i e u não
// desfazem. A política tem a mesma conta, porque roda sozinha.
export const dobrar = (texto) => String(texto).normalize('NFD').toLowerCase().toUpperCase().toLowerCase();

export function caminhoRegistro(raiz) {
  const r = spawnSync('git', ['rev-parse', '--git-common-dir'], { cwd: raiz, encoding: 'utf8' });
  if (r.status !== 0) return null;
  return join(resolve(raiz, r.stdout.trim()), NOME_REGISTRO);
}

// Sem o arquivo, o registro está vazio. Com o arquivo, ele precisa ser uma lista JSON em que cada item tem
// o número do PR (inteiro) e o commit (texto): se não der para ler, devolve null, e quem chama avisa em vez
// de tratar como vazio (issue #27).
const aprovacaoValida = (a) => a !== null && typeof a === 'object' && Number.isInteger(a.pr) && typeof a.sha === 'string';
export function lerRegistro(raiz) {
  const caminho = caminhoRegistro(raiz);
  if (!caminho || !existsSync(caminho)) return [];
  try {
    const lido = JSON.parse(readFileSync(caminho, 'utf8'));
    return Array.isArray(lido) && lido.every(aprovacaoValida) ? lido : null;
  } catch {
    return null;
  }
}

export const REGISTRO_ILEGIVEL = `o registro de aprovações (${NOME_REGISTRO}, no diretório comum do Git) não dá para ler. Ninguém grava por cima dele: a pessoa confere o arquivo.`;

// Nunca grava por cima de um registro que não dá para ler: as aprovações anteriores sumiriam.
export function gravarRegistro(raiz, aprovacoes) {
  const caminho = caminhoRegistro(raiz);
  if (!caminho || lerRegistro(raiz) === null) return false;
  writeFileSync(caminho, `${JSON.stringify(aprovacoes, null, 2)}\n`);
  return true;
}

// Os prazos somados ficam bem abaixo dos 600 s do hook, porque um hook que estoura o prazo deixa a ação seguir sem
// conferência (https://code.claude.com/docs/en/hooks#timeouts). A variável só encurta, e é para os testes.
export const prazo = (ms) => Math.min(ms, Number(process.env.GUARDA_PRAZO_MS) || ms);
const passouDoPrazo = (r) => r.error?.code === 'ETIMEDOUT';

// Issue #32: na hora de integrar, a política, a lista protegida e o mapa de skills vêm da origin/main, como no check do
// GitHub, e não da pasta, que pode estar atrasada ou mudada. O fetch só atualiza a origin/main: não toca na branch, no
// índice nem nos arquivos. Sem ele, nada é integrado. Os registros continuam lidos da pasta de sempre.
export function avaliarPrPelaMain(raiz, numero) {
  const opcoes = { cwd: raiz, encoding: 'utf8', timeout: prazo(20_000), env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } };
  const busca = spawnSync('git', ['fetch', '--quiet', '--no-tags', '--no-recurse-submodules', '--no-auto-maintenance', '--no-write-fetch-head',
    'origin', '+refs/heads/main:refs/remotes/origin/main'], opcoes);
  if (busca.status !== 0) {
    const causa = passouDoPrazo(busca) ? 'o git fetch passou do prazo' : (busca.stderr || busca.error?.message || 'sem resposta').trim();
    return { falha: `não consegui trazer a origin/main, de onde vem a política (${causa}). Confira a internet e o endereço da origin (git remote -v), rode git fetch origin main e tente de novo.` };
  }
  const dir = mkdtempSync(join(tmpdir(), 'politica-da-main-'));
  try {
    const pacote = join(dir, 'processo.tar');
    const caminhos = ['processo/aprovacoes.json', 'processo/agentes', 'processo/scripts/politica-de-integracao.mjs'];
    const extraiu = [['git', 'archive', '--format=tar', `--output=${pacote}`, 'refs/remotes/origin/main', ...caminhos], ['tar', '-xf', pacote, '-C', dir]]
      .every(([programa, ...args]) => spawnSync(programa, args, opcoes).status === 0);
    if (!extraiu) return { falha: `a origin/main não tem a política, ou não consegui extraí-la. Ela precisa de ${caminhos.join(', ')}. Avise a Lead.` };
    return avaliarPr(raiz, numero, { politicaEm: dir, limite: prazo(60_000) });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function avaliarPr(raiz, numero, { politicaEm = raiz, limite } = {}) {
  const r = spawnSync(process.execPath, [join(politicaEm, 'processo', 'scripts', 'politica-de-integracao.mjs'), '--pr', String(numero)], { cwd: raiz, encoding: 'utf8', env: process.env, timeout: limite });
  if (passouDoPrazo(r)) return { falha: 'a consulta do PR ao GitHub passou do prazo. Confira a internet e tente de novo.' };
  if (!r.stdout) return { falha: (r.stderr || 'sem resposta').trim() };
  try { return JSON.parse(r.stdout); } catch { return { falha: r.stdout.trim() }; }
}

// Para o guarda (issue #32): devolve null quando a entrada vem cortada, vazia ou sem o nome da ferramenta, e ele recusa.
// Os hooks que só registram usam a lerEntrada, abaixo: sem entrada, não há o que registrar, e eles saem quietos.
export function lerFerramenta() {
  try {
    const lida = JSON.parse(readFileSync(0, 'utf8'));
    return typeof lida?.tool_name === 'string' && lida.tool_name ? lida : null;
  } catch {
    return null;
  }
}

export function lerEntrada() {
  try { return JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

// Decisão 033: o registro das skills carregadas e das personas chamadas.
// Uma linha JSON por carga, acrescentada pelo hook registrar-skill.mjs. Mora no diretório comum do Git, como o das aprovações.
export const NOME_SKILLS = 'registro-de-skills.jsonl';

export function caminhoSkills(raiz) {
  const r = spawnSync('git', ['rev-parse', '--git-common-dir'], { cwd: raiz, encoding: 'utf8' });
  if (r.status !== 0) return null;
  return join(resolve(raiz, r.stdout.trim()), NOME_SKILLS);
}

export function branchAtual(raiz) {
  const r = spawnSync('git', ['symbolic-ref', '--short', '-q', 'HEAD'], { cwd: raiz, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}

export function lerSkills(raiz) {
  const caminho = caminhoSkills(raiz);
  if (!caminho || !existsSync(caminho)) return [];
  return readFileSync(caminho, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}

export function gravarSkill(raiz, registro) {
  const caminho = caminhoSkills(raiz);
  if (!caminho) return false;
  appendFileSync(caminho, `${JSON.stringify(registro)}\n`);
  return true;
}

const mesmaSkill = (carregada, exigida) => carregada === exigida || `agent-skills:${carregada}` === exigida;

// Compara o que a política exige (resultado de avaliarPr) com o registro.
// Skills do papel e dos cenários: na branch do PR. No trabalho da própria Lead (lead, product, architect), também na sessão que integra.
// Skills da Lead: na sessão que integra (sessao '*' aceita qualquer sessão, para o relatório). Personas: chamadas com o número do PR (#N) no pedido.
export function conferirSkills(raiz, resultado, sessao) {
  const registro = lerSkills(raiz);
  const daLead = ['lead', 'product', 'architect'].includes(resultado.papel);
  const carregou = (skill, { naBranch, naSessao }) => registro.some((e) => e.tipo === 'skill' && mesmaSkill(e.skill, skill)
    && ((naBranch && resultado.branch && e.branch === resultado.branch) || (naSessao && sessao && (sessao === '*' || e.sessao === sessao))));
  const linhas = [];
  const somar = (item, tipo, ok) => linhas.push({ ...item, tipo, carregada: ok });
  const doPapel = new Set((resultado.skills_exigidas || []).map((s) => s.skill));
  for (const s of resultado.skills_exigidas || []) somar(s, 'skill', carregou(s.skill, { naBranch: true, naSessao: daLead }));
  // No PR da própria Lead, a skill que já é do papel não se repete
  for (const s of resultado.skills_da_lead || [])
    if (!(daLead && doPapel.has(s.skill))) somar(s, 'skill', carregou(s.skill, { naBranch: daLead, naSessao: true }));
  for (const p of resultado.personas_exigidas || [])
    somar(p, 'persona', registro.some((e) => e.tipo === 'persona' && e.skill === p.skill && (e.prs || []).includes(Number(resultado.pr))));
  return { linhas, faltando: linhas.filter((l) => !l.carregada) };
}
