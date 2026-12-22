#!/usr/bin/env node
// Hook PostToolUse e UserPromptSubmit do Claude Code (decisão 033 do método).
// Registra cada skill carregada pela ferramenta Skill, cada persona chamada pela ferramenta Agent
// e cada comando /agent-skills:<nome> que a pessoa digita, com a branch e a sessão.
// Quem escreve é o Claude Code, não o agente; o guarda impede que uma sessão escreva no registro.
// Nunca bloqueia: sai sempre com código 0.
import { branchAtual, gravarSkill, lerEntrada } from './registro.mjs';

const entrada = lerEntrada();
const raiz = entrada.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
const ferramenta = String(entrada.tool_name || '');
const dados = entrada.tool_input || {};
let registro = null;

if (entrada.hook_event_name === 'UserPromptSubmit' || (!ferramenta && entrada.prompt !== undefined)) {
  const m = String(entrada.prompt || '').match(/^\s*\/((?:agent-skills|security-audit):[a-z0-9-]+)/);
  if (m) registro = { tipo: 'skill', skill: m[1], via: 'comando' };
} else if (ferramenta === 'Skill') {
  const skill = String(dados.skill || dados.command || '').replace(/^\//, '').trim();
  if (skill) registro = { tipo: 'skill', skill, via: 'Skill' };
} else if (ferramenta === 'Agent' || ferramenta === 'Task') {
  const skill = String(dados.subagent_type || '').trim();
  const texto = `${dados.description || ''}\n${dados.prompt || ''}`;
  if (skill) registro = { tipo: 'persona', skill, prs: [...new Set([...texto.matchAll(/#(\d+)\b/g)].map((m) => Number(m[1])))] };
}

if (registro) {
  try {
    gravarSkill(raiz, { ...registro, branch: branchAtual(raiz), sessao: entrada.session_id || null, em: new Date().toISOString() });
  } catch {
    // O registro nunca interrompe a sessão. Sem ele, o guarda aponta o que falta no merge.
  }
}
process.exit(0);
