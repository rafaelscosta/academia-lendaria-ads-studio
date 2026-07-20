#!/usr/bin/env node
/**
 * INTERNAL — smoke de links/paths citados no README raiz (23.W6.5).
 * Exit 0 se paths críticos existem; 1 caso contrário.
 */
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REQUIRED = [
  'apps/academia-lendaria-ads-studio',
  '.claude/skills',
  '.agents/skills',
  'data',
  'scripts',
  'docs/stories',
  'briefing.html',
  'mapa-skills.html',
  'README.md',
  'data/skill-catalog.json',
  'scripts/check-skills-mirror.mjs',
  'scripts/verify-skill-contracts.mjs',
];

let failed = 0;
for (const rel of REQUIRED) {
  const ok = existsSync(join(ROOT, rel));
  console.log(`${ok ? '✓' : '✗'} ${rel}`);
  if (!ok) failed += 1;
}

// vercel.json must NOT exist (removed 23.W6.5)
const vercel = join(ROOT, 'apps/academia-lendaria-ads-studio/vercel.json');
if (existsSync(vercel)) {
  console.log('✗ apps/.../vercel.json ainda presente (deveria ter sido removido)');
  failed += 1;
} else {
  console.log('✓ apps/.../vercel.json ausente (esperado)');
}

// no hardcoded /var/folders in scripts
import { readFileSync, readdirSync, statSync } from 'fs';
function walk(dir, acc = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) {
      if (e === 'node_modules') continue;
      walk(p, acc);
    } else if (p.endsWith('.mjs') || p.endsWith('.js') || p.endsWith('.ts')) acc.push(p);
  }
  return acc;
}
// Detecta path macOS de autor: `/var/folders/<id>/...` com segmento real, não a string de detecção.
const HARDCODED_VAR_FOLDERS = /\/var\/folders\/[A-Za-z0-9._-]+\//;
const scripts = walk(join(ROOT, 'scripts'));
let hard = 0;
for (const file of scripts) {
  const text = readFileSync(file, 'utf8');
  if (HARDCODED_VAR_FOLDERS.test(text)) {
    console.log(`✗ path hardcoded /var/folders em ${file.replace(ROOT + '/', '')}`);
    failed += 1;
    hard += 1;
  }
}
if (!hard) console.log('✓ nenhum /var/folders hardcoded em scripts/');

process.exit(failed ? 1 : 0);
