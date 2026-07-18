import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertOutputsGlobsConsistency } from './lib/outputs-globs-gate.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repin = process.argv.includes('--repin') || process.env.CONTRACTS_REPIN === '1';

const LOCK_RELATIVE = 'data/contracts/public-skill-contract.lock.json';
const CATALOG_RELATIVE = 'data/contracts/public-skill-catalog.1.0.0.json';
const RULES_RELATIVE = 'data/contracts/public-skill-unlock-rules.0.1.0.json';
const SHARED_CONTRACT_RELATIVE = 'apps/academia-lendaria-ads-studio/shared/public-skill-contract.ts';

const catalogSource = readFileSync(join(root, 'data/skill-catalog.json'));
const rulesSource = readFileSync(join(root, 'data/skill-unlock-rules.json'));
const catalog = JSON.parse(catalogSource.toString('utf8'));
const rules = JSON.parse(rulesSource.toString('utf8'));
const publicCatalogSource = readFileSync(join(root, CATALOG_RELATIVE));
const publicRulesSource = readFileSync(join(root, RULES_RELATIVE));
const publicCatalog = JSON.parse(publicCatalogSource.toString('utf8'));
const publicRules = JSON.parse(publicRulesSource.toString('utf8'));
const catalogSha256 = createHash('sha256').update(publicCatalogSource).digest('hex');
const rulesSha256 = createHash('sha256').update(publicRulesSource).digest('hex');

function loadLock() {
  return JSON.parse(readFileSync(join(root, LOCK_RELATIVE), 'utf8'));
}

function contractFields(lock) {
  return Object.freeze({
    publicRelease: lock.publicRelease,
    catalogVersion: lock.catalogVersion,
    catalogSha256: lock.catalogSha256,
    rulesVersion: lock.rulesVersion,
    rulesSha256: lock.rulesSha256,
  });
}

function writeAtomic(relativePath, contents) {
  const absolute = join(root, relativePath);
  mkdirSync(dirname(absolute), { recursive: true });
  const temp = `${absolute}.tmp`;
  writeFileSync(temp, contents);
  renameSync(temp, absolute);
}

let lock = loadLock();
if (lock.schemaVersion !== 'public-skill-contract-lock-v1') {
  throw new Error(`Lock de contratos públicos com schema desconhecido: ${lock.schemaVersion}`);
}

if (repin) {
  const nextLock = {
    schemaVersion: 'public-skill-contract-lock-v1',
    publicRelease: lock.publicRelease,
    catalogVersion: publicCatalog.schemaVersion,
    catalogSha256,
    rulesVersion: publicRules.schemaVersion,
    rulesSha256,
    catalogPath: CATALOG_RELATIVE,
    rulesPath: RULES_RELATIVE,
  };
  writeAtomic(LOCK_RELATIVE, `${JSON.stringify(nextLock, null, 2)}\n`);
  lock = nextLock;
  console.log(`Re-pined ${LOCK_RELATIVE} → ${lock.publicRelease}`);
}

const PUBLIC_SKILL_CONTRACT = contractFields(lock);

if (publicCatalog.schemaVersion !== PUBLIC_SKILL_CONTRACT.catalogVersion
  || publicRules.schemaVersion !== PUBLIC_SKILL_CONTRACT.rulesVersion
  || catalogSha256 !== PUBLIC_SKILL_CONTRACT.catalogSha256
  || rulesSha256 !== PUBLIC_SKILL_CONTRACT.rulesSha256) {
  throw new Error(
    `Catálogo ou unlock rules divergem do lock público (${PUBLIC_SKILL_CONTRACT.publicRelease}). `
    + 'Atualize data/contracts e rode `npm run contracts:release` (ou `node scripts/generate-skill-catalog.mjs --repin`).',
  );
}

assertOutputsGlobsConsistency('private', catalog, rules);
assertOutputsGlobsConsistency('public', publicCatalog, publicRules);

const readinessContractRefs = {
  schemaVersion: 'skill-readiness-contract-refs-v1',
  rulesSchemaVersion: publicRules.schemaVersion,
  projectBriefSchemaVersion: '1.0.0',
  artifactIndexSchemaVersion: 'artifact-index-v1',
  artifactTypes: Object.keys(publicRules.artifactGlobs).sort(),
  skills: Object.fromEntries(Object.entries(publicRules.skills).map(([skillId, rule]) => [skillId, {
    requiredFields: [...(rule.requiredFields ?? [])].sort(),
    requiredArtifacts: [...(rule.requiredArtifacts ?? [])].sort(),
    anyOfLabels: (rule.anyOf ?? []).map((group) => group.label).sort(),
    recommended: [...(rule.recommendedFields ?? []), ...(rule.recommendedArtifacts ?? [])].sort(),
  }])),
};
const executionMatrix = JSON.parse(readFileSync(join(root, 'data/skill-execution-matrix.json'), 'utf8'));
const documentPackContracts = JSON.parse(readFileSync(join(root, 'data/document-pack-contracts.json'), 'utf8'));
const outputPath = join(root, 'apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts');
const briefSchema = JSON.parse(readFileSync(join(root, 'data/project-brief.schema.json'), 'utf8'));
const briefV1SchemaSource = readFileSync(join(root, 'data/contracts/project-brief.v1.schema.json'));
const briefV1Schema = JSON.parse(briefV1SchemaSource.toString('utf8'));
const briefV1SchemaSha256 = createHash('sha256').update(briefV1SchemaSource).digest('hex');
const briefSchemaOutputPath = join(root, 'apps/academia-lendaria-ads-studio/src/generated/project-brief-schema.ts');

writeAtomic(
  SHARED_CONTRACT_RELATIVE,
  [
    '// Generated by scripts/generate-skill-catalog.mjs from data/contracts/public-skill-contract.lock.json.',
    '// Do not edit manually — re-pin with: node scripts/generate-skill-catalog.mjs --repin',
    '',
    'const publicSkillContract = {',
    `  publicRelease: ${JSON.stringify(PUBLIC_SKILL_CONTRACT.publicRelease)},`,
    `  catalogVersion: ${JSON.stringify(PUBLIC_SKILL_CONTRACT.catalogVersion)},`,
    `  catalogSha256: ${JSON.stringify(PUBLIC_SKILL_CONTRACT.catalogSha256)},`,
    `  rulesVersion: ${JSON.stringify(PUBLIC_SKILL_CONTRACT.rulesVersion)},`,
    `  rulesSha256: ${JSON.stringify(PUBLIC_SKILL_CONTRACT.rulesSha256)},`,
    '} as const;',
    '',
    'export const PUBLIC_SKILL_CONTRACT = Object.freeze(publicSkillContract);',
    '',
    'export type PublicSkillContract = typeof PUBLIC_SKILL_CONTRACT;',
    '',
    '/** Alias canônico usado pelo servidor de jornada (status/service). */',
    'export const PUBLIC_PROJECT_JOURNEY_CONTRACT = PUBLIC_SKILL_CONTRACT;',
    '',
  ].join('\n'),
);

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(
  outputPath,
  [
    '// Generated by scripts/generate-skill-catalog.mjs. Do not edit manually.',
    `export const skillCatalog = ${JSON.stringify(catalog, null, 2)} as const;`,
    `export const skillUnlockRules = ${JSON.stringify(rules, null, 2)} as const;`,
    `export const publicSkillCatalog = ${JSON.stringify(publicCatalog, null, 2)} as const;`,
    `export const publicSkillUnlockRules = ${JSON.stringify(publicRules, null, 2)} as const;`,
    `export const publicSkillContract = ${JSON.stringify(PUBLIC_SKILL_CONTRACT, null, 2)} as const;`,
    `export const skillReadinessContractRefs = ${JSON.stringify(readinessContractRefs, null, 2)} as const;`,
    `export const skillExecutionMatrix = ${JSON.stringify(executionMatrix, null, 2)} as const;`,
    `export const documentPackContracts = ${JSON.stringify(documentPackContracts, null, 2)} as const;`,
    '',
  ].join('\n'),
);

console.log(`Generated ${outputPath} with ${catalog.skills.length} skills.`);
console.log(`Generated ${join(root, SHARED_CONTRACT_RELATIVE)} from ${LOCK_RELATIVE}.`);

writeFileSync(
  briefSchemaOutputPath,
  [
    '// Generated by scripts/generate-skill-catalog.mjs. Do not edit manually.',
    `export const projectBriefSchema = ${JSON.stringify(briefSchema, null, 2)} as const;`,
    `export const projectBriefV1Schema = ${JSON.stringify(briefV1Schema, null, 2)} as const;`,
    `export const PROJECT_BRIEF_V1_SCHEMA_VERSION = ${JSON.stringify(briefV1Schema.properties.schemaVersion.const)} as const;`,
    `export const PROJECT_BRIEF_V1_SCHEMA_SHA256 = ${JSON.stringify(briefV1SchemaSha256)} as const;`,
    "export const PROJECT_BRIEF_V1_PUBLIC_REF = 'cohort-de-marketing@f989ce6' as const;",
    '',
  ].join('\n'),
);

console.log(`Generated ${briefSchemaOutputPath}.`);
