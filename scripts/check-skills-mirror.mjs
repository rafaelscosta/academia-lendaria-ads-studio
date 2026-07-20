#!/usr/bin/env node
/**
 * INTERNAL — preflight de higiene (23.W6.5 / finding 7.2 residual).
 * Garante que `.agents/skills` é espelho de `.claude/skills` (sem 4 cópias).
 *
 * Uso: node scripts/check-skills-mirror.mjs
 * Exit 0 = idêntico; exit 1 = divergência.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { createHash } from 'crypto';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CLAUDE = join(ROOT, '.claude/skills');
const AGENTS = join(ROOT, '.agents/skills');

function walk(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.DS_Store') continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

function hashFile(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

if (!existsSync(CLAUDE) || !existsSync(AGENTS)) {
  console.error('✗ Árvores .claude/skills ou .agents/skills ausentes');
  process.exit(1);
}

const claudeFiles = walk(CLAUDE).map((p) => relative(CLAUDE, p)).sort();
const agentsFiles = walk(AGENTS).map((p) => relative(AGENTS, p)).sort();

const onlyClaude = claudeFiles.filter((f) => !agentsFiles.includes(f));
const onlyAgents = agentsFiles.filter((f) => !claudeFiles.includes(f));
const mismatched = [];

for (const rel of claudeFiles) {
  if (!agentsFiles.includes(rel)) continue;
  const a = hashFile(join(CLAUDE, rel));
  const b = hashFile(join(AGENTS, rel));
  if (a !== b) mismatched.push(rel);
}

const ok = onlyClaude.length === 0 && onlyAgents.length === 0 && mismatched.length === 0;
if (ok) {
  console.log(`✓ Espelho OK — ${claudeFiles.length} arquivos idênticos (.claude/skills ↔ .agents/skills)`);
  process.exit(0);
}

console.error('✗ Espelho divergente:');
if (onlyClaude.length) console.error('  só em .claude:', onlyClaude.slice(0, 20).join(', '));
if (onlyAgents.length) console.error('  só em .agents:', onlyAgents.slice(0, 20).join(', '));
if (mismatched.length) console.error('  conteúdo difere:', mismatched.slice(0, 20).join(', '));
process.exit(1);
