import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  PUBLIC_PROJECT_JOURNEY_CONTRACT,
  PUBLIC_SKILL_CONTRACT,
} from './public-skill-contract.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

function sha256(relativePath: string): string {
  return createHash('sha256').update(readFileSync(join(root, relativePath))).digest('hex');
}

describe('public skill contract lock (23.W1.1)', () => {
  it('exposes a single frozen contract for server and shared consumers', () => {
    expect(PUBLIC_PROJECT_JOURNEY_CONTRACT).toBe(PUBLIC_SKILL_CONTRACT);
    expect(Object.isFrozen(PUBLIC_SKILL_CONTRACT)).toBe(true);
    expect(PUBLIC_SKILL_CONTRACT).toMatchObject({
      publicRelease: 'cohort-de-marketing@ff1e014',
      catalogVersion: '1.0.0',
      rulesVersion: '0.1.0',
    });
  });

  it('matches data/contracts/public-skill-contract.lock.json and live catalog/rules hashes', () => {
    const lock = JSON.parse(
      readFileSync(join(root, 'data/contracts/public-skill-contract.lock.json'), 'utf8'),
    ) as {
      publicRelease: string;
      catalogVersion: string;
      catalogSha256: string;
      rulesVersion: string;
      rulesSha256: string;
      catalogPath: string;
      rulesPath: string;
    };

    expect(PUBLIC_SKILL_CONTRACT.publicRelease).toBe(lock.publicRelease);
    expect(PUBLIC_SKILL_CONTRACT.catalogVersion).toBe(lock.catalogVersion);
    expect(PUBLIC_SKILL_CONTRACT.catalogSha256).toBe(lock.catalogSha256);
    expect(PUBLIC_SKILL_CONTRACT.rulesVersion).toBe(lock.rulesVersion);
    expect(PUBLIC_SKILL_CONTRACT.rulesSha256).toBe(lock.rulesSha256);
    expect(sha256(lock.catalogPath)).toBe(lock.catalogSha256);
    expect(sha256(lock.rulesPath)).toBe(lock.rulesSha256);
  });
});
