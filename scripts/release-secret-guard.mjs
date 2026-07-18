#!/usr/bin/env node

/**
 * CLI — release secret guard (Story 23.W2.5 / finding 9.1).
 *
 * Usage:
 *   node scripts/release-secret-guard.mjs --artifact <dir>
 *   node scripts/release-secret-guard.mjs --head
 *   node scripts/release-secret-guard.mjs --print-env-example
 *
 * Exit 0 = clean; exit 1 = secrets/env leak detected (fail-closed).
 */

import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import {
  formatReport,
  scanArtifactRoot,
  scanTrackedTree,
  STUDENT_ENV_EXAMPLE_SNIPPET,
} from './lib/release-secret-guard.mjs';

const execFileAsync = promisify(execFile);
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

function parseArgs(argv) {
  const args = { mode: null, artifact: null, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--artifact') {
      args.mode = 'artifact';
      args.artifact = argv[++i];
    } else if (token === '--head') {
      args.mode = 'head';
    } else if (token === '--print-env-example') {
      args.mode = 'env-example';
    } else if (token === '--json') {
      args.json = true;
    } else if (token === '--help' || token === '-h') {
      args.mode = 'help';
    }
  }
  return args;
}

async function listTrackedFiles(repoRoot) {
  const { stdout } = await execFileAsync('git', ['-C', repoRoot, 'ls-files', '-z'], {
    maxBuffer: 32 * 1024 * 1024,
  });
  return stdout.split('\0').filter(Boolean);
}

function printHelp() {
  console.log(`release-secret-guard — Story 23.W2.5

Usage:
  node scripts/release-secret-guard.mjs --artifact <dir>   Scan pack/tarball extract
  node scripts/release-secret-guard.mjs --head             Scan tracked tree at HEAD
  node scripts/release-secret-guard.mjs --print-env-example  Print student .env.example snippet
  node scripts/release-secret-guard.mjs --json ...         Machine-readable result

Exit codes: 0 clean | 1 leak | 2 usage error
`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (!args.mode || args.mode === 'help') {
    printHelp();
    process.exitCode = args.mode === 'help' ? 0 : 2;
    return;
  }

  if (args.mode === 'env-example') {
    process.stdout.write(STUDENT_ENV_EXAMPLE_SNIPPET);
    return;
  }

  let result;
  if (args.mode === 'artifact') {
    if (!args.artifact) {
      console.error('Missing path after --artifact');
      process.exitCode = 2;
      return;
    }
    const artifactRoot = path.resolve(process.cwd(), args.artifact);
    try {
      await fs.access(artifactRoot);
    } catch {
      console.error(`Artifact path not found: ${artifactRoot}`);
      process.exitCode = 2;
      return;
    }
    result = await scanArtifactRoot(artifactRoot);
  } else if (args.mode === 'head') {
    result = await scanTrackedTree(REPO_ROOT, listTrackedFiles);
  } else {
    printHelp();
    process.exitCode = 2;
    return;
  }

  if (args.json) {
    console.log(JSON.stringify({ story_id: '23.W2.5', ...result }, null, 2));
  } else {
    console.log(formatReport(result, args.mode === 'head' ? 'head-scan' : 'artifact-scan'));
  }

  process.exitCode = result.ok ? 0 : 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
