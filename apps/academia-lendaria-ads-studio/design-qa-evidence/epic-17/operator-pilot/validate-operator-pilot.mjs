import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const READY_FOR_HUMAN_PILOT = 'READY_FOR_HUMAN_PILOT';

const CURRENT_PACKAGE_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = resolve(CURRENT_PACKAGE_DIR, '../../../../..');
const SHA256 = /^[a-f0-9]{64}$/;
const EXPECTED_MATERIALS = [
  'README.md',
  'consent-script.md',
  'observer-checklist.md',
  'operator-pilot.json',
  'operator-pilot.schema.json',
  'po-decision.json',
  'po-decision.schema.json',
  'session-runbook.md',
  'validate-operator-pilot.mjs',
  'validate-operator-pilot.test.mjs',
].sort();
const EXPECTED_STEP_IDS = [
  'project-brief',
  'skill-run',
  'human-review',
  'campaign',
  'weekly-panel',
  'diagnosis',
  'human-decision',
].sort();
const PACKAGE_FILES_SCANNED_FOR_PRIVACY = [
  ...EXPECTED_MATERIALS,
  'evidence-manifest.json',
];

function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

async function readJson(path, label) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    throw new Error(`${label} ilegível: ${error instanceof Error ? error.message : 'JSON inválido'}`);
  }
}

function formatAjvErrors(errors = []) {
  return errors
    .map((error) => `${error.instancePath || '/'} ${error.message ?? 'inválido'}`)
    .join('; ');
}

function compileSchema(schema) {
  const ajv = new Ajv2020({ allErrors: true, strict: true, validateFormats: true });
  addFormats(ajv);
  return ajv.compile(schema);
}

function pathInside(base, candidate) {
  const rel = relative(base, candidate);
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
}

function decodeJavaScriptString(content, quoteIndex) {
  const quote = content[quoteIndex];
  const simpleEscapes = new Map([
    ['b', '\b'], ['f', '\f'], ['n', '\n'], ['r', '\r'], ['t', '\t'],
    ['v', '\v'], ['0', '\0'], ['\\', '\\'], ['/', '/'], ["'", "'"],
    ['"', '"'], ['`', '`'],
  ]);
  let index = quoteIndex + 1;
  let value = '';
  let invalidEscape = false;

  while (index < content.length) {
    const character = content[index];
    if (character === quote) {
      return { end: index + 1, value, invalidEscape };
    }
    if ((character === '\n' || character === '\r') && quote !== '`') {
      return { end: index, value, invalidEscape: true };
    }
    if (character !== '\\') {
      value += character;
      index += 1;
      continue;
    }

    const escaped = content[index + 1];
    if (escaped === undefined) return { end: content.length, value, invalidEscape: true };
    if (escaped === '\n') {
      index += 2;
      continue;
    }
    if (escaped === '\r') {
      index += content[index + 2] === '\n' ? 3 : 2;
      continue;
    }
    if (escaped === 'x') {
      const digits = content.slice(index + 2, index + 4);
      if (!/^[A-Fa-f0-9]{2}$/.test(digits)) {
        invalidEscape = true;
        index += 2;
        continue;
      }
      value += String.fromCodePoint(Number.parseInt(digits, 16));
      index += 4;
      continue;
    }
    if (escaped === 'u') {
      if (content[index + 2] === '{') {
        const close = content.indexOf('}', index + 3);
        const digits = close === -1 ? '' : content.slice(index + 3, close);
        const codePoint = /^[A-Fa-f0-9]{1,6}$/.test(digits)
          ? Number.parseInt(digits, 16)
          : Number.NaN;
        if (close === -1 || !Number.isInteger(codePoint) || codePoint > 0x10FFFF) {
          invalidEscape = true;
          index += 2;
          continue;
        }
        value += String.fromCodePoint(codePoint);
        index = close + 1;
        continue;
      }
      const digits = content.slice(index + 2, index + 6);
      if (!/^[A-Fa-f0-9]{4}$/.test(digits)) {
        invalidEscape = true;
        index += 2;
        continue;
      }
      value += String.fromCodePoint(Number.parseInt(digits, 16));
      index += 6;
      continue;
    }
    if (escaped === '0' && /[0-9]/.test(content[index + 2] ?? '')) {
      invalidEscape = true;
      index += 2;
      continue;
    }
    if (/[1-9]/.test(escaped)) {
      invalidEscape = true;
      index += 2;
      continue;
    }
    value += simpleEscapes.get(escaped) ?? escaped;
    index += 2;
  }

  return { end: content.length, value, invalidEscape: true };
}

function javascriptPrivacyText(content) {
  const semanticParts = [];
  const regexPrefixKeywords = new Set([
    'await', 'case', 'delete', 'else', 'in', 'instanceof', 'new', 'return',
    'throw', 'typeof', 'void', 'yield',
  ]);
  let index = 0;
  let canStartRegex = true;

  let invalidEscape = false;

  while (index < content.length) {
    const character = content[index];
    const next = content[index + 1];

    if (/\s/.test(character)) {
      index += 1;
      continue;
    }

    if (character === "'" || character === '"' || character === '`') {
      const decoded = decodeJavaScriptString(content, index);
      semanticParts.push(decoded.value);
      invalidEscape ||= decoded.invalidEscape;
      index = decoded.end;
      canStartRegex = false;
      continue;
    }

    if (character === '/' && next === '/') {
      const start = index;
      index += 2;
      while (index < content.length && content[index] !== '\n' && content[index] !== '\r') index += 1;
      semanticParts.push(content.slice(start, index));
      continue;
    }

    if (character === '/' && next === '*') {
      const start = index;
      index += 2;
      while (index < content.length && !(content[index] === '*' && content[index + 1] === '/')) index += 1;
      if (index < content.length) index += 2;
      semanticParts.push(content.slice(start, index));
      continue;
    }

    if (character === '/' && canStartRegex) {
      index += 1;
      let inCharacterClass = false;
      while (index < content.length) {
        if (content[index] === '\\') {
          index += Math.min(2, content.length - index);
          continue;
        }
        if (content[index] === '[') inCharacterClass = true;
        if (content[index] === ']') inCharacterClass = false;
        if (content[index] === '/' && !inCharacterClass) {
          index += 1;
          while (/[A-Za-z]/.test(content[index] ?? '')) index += 1;
          break;
        }
        if (content[index] === '\n' || content[index] === '\r') break;
        index += 1;
      }
      canStartRegex = false;
      continue;
    }

    if (/[A-Za-z_$]/.test(character)) {
      const start = index;
      index += 1;
      while (/[A-Za-z0-9_$]/.test(content[index] ?? '')) index += 1;
      canStartRegex = regexPrefixKeywords.has(content.slice(start, index));
      continue;
    }

    if (/[0-9]/.test(character)) {
      index += 1;
      while (/[A-Za-z0-9_.]/.test(content[index] ?? '')) index += 1;
      canStartRegex = false;
      continue;
    }

    if (character === '/' && !canStartRegex) {
      index += 1;
      canStartRegex = true;
      continue;
    }

    canStartRegex = !')]}'.includes(character) && character !== '.';
    index += 1;
  }

  return { text: semanticParts.join('\nJS_TOKEN_BOUNDARY\n'), invalidEscape };
}

function scanTextPrivacy(content, location) {
  const findings = [];
  const javascriptText = location.endsWith('.mjs')
    ? javascriptPrivacyText(content)
    : { text: content, invalidEscape: false };
  const privacyContent = javascriptText.text;
  if (javascriptText.invalidEscape) findings.push({ code: 'invalid-js-escape', location });
  const privateValuePatterns = [
    ['email', /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi],
    ['phone', /\+?\d{1,3}[\s.-]?\(?\d{2}\)?[\s.-]?\d{4,5}[\s.-]?\d{4}\b/g],
    ['secret', /\b(?:service[_-]?role|api[_-]?key|token|password)\s*[:=]\s*[^\s]+/gi],
    ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g],
  ];
  for (const [code, pattern] of privateValuePatterns) {
    if (pattern.test(privacyContent)) findings.push({ code, location });
  }

  // URLs HTTP(S) são referências públicas válidas; removê-las antes de procurar
  // paths impede interpretar o trecho após o host como path local.
  const pathScanContent = privacyContent.replace(/\bhttps?:\/\/[^\s<>"')]+/gi, '');
  const absolutePathPatterns = [
    // POSIX: exige início de token e primeiro segmento path-safe. Isso rejeita
    // qualquer raiz local sem confundir texto relativo ou regex literals.
    /(?:^|[\s("'=:{])\/(?!\/)[A-Za-z0-9._~-]+(?:\/[^\s<>"'|?*]+)*/gm,
    // Windows drive, com separador de barra ou contrabarra.
    /(?:^|[\s("'=:{])[A-Za-z]:[\\/][^\s<>"'|?*]+/gm,
    // Windows UNC: servidor e share são obrigatórios.
    /(?:^|[\s("'=:{])\\\\[^\\\s<>"'|?*]+\\[^\\\s<>"'|?*]+(?:\\[^\\\s<>"'|?*]+)*/gm,
  ];
  if (absolutePathPatterns.some((pattern) => pattern.test(pathScanContent))) {
    findings.push({ code: 'absolute-path', location });
  }
  return findings;
}

function validateManifestShape(manifest) {
  const errors = [];
  const allowedKeys = ['schemaVersion', 'kind', 'packageStatus', 'baselineRef', 'w3_1Gate', 'materials', 'sourceAnchors'];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) return ['manifesto não é objeto'];
  for (const key of Object.keys(manifest)) if (!allowedKeys.includes(key)) errors.push(`campo desconhecido ${key}`);
  if (manifest.schemaVersion !== '1.0.0') errors.push('schemaVersion deve ser 1.0.0');
  if (manifest.kind !== 'OperatorPilotEvidenceManifest') errors.push('kind inválido');
  if (manifest.packageStatus !== READY_FOR_HUMAN_PILOT) errors.push('packageStatus inválido');
  if (!/^[a-f0-9]{40}$/.test(manifest.baselineRef ?? '')) errors.push('baselineRef inválido');
  if (manifest.w3_1Gate !== 'PASS_97_CONFIDENCE_0.99') errors.push('âncora W3.1 inválida');
  if (!Array.isArray(manifest.materials)) errors.push('materials deve ser array');
  if (!Array.isArray(manifest.sourceAnchors) || manifest.sourceAnchors.length !== 1) errors.push('sourceAnchors deve conter W3.1');
  const materialPaths = Array.isArray(manifest.materials) ? manifest.materials.map((entry) => entry?.path).sort() : [];
  if (JSON.stringify(materialPaths) !== JSON.stringify(EXPECTED_MATERIALS)) errors.push('materials não corresponde à allowlist do pacote');
  for (const entry of manifest.materials ?? []) {
    if (!entry || typeof entry !== 'object' || Object.keys(entry).sort().join(',') !== 'path,sha256') {
      errors.push('entrada de material inválida');
      continue;
    }
    if (typeof entry.path !== 'string' || entry.path === 'evidence-manifest.json' || entry.path.includes('/') || entry.path.includes('..')) {
      errors.push(`path de material inválido: ${String(entry.path)}`);
    }
    if (!SHA256.test(entry.sha256 ?? '')) errors.push(`sha256 inválido: ${String(entry.path)}`);
  }
  for (const anchor of manifest.sourceAnchors ?? []) {
    if (!anchor || typeof anchor !== 'object' || Object.keys(anchor).sort().join(',') !== 'path,sha256') {
      errors.push('source anchor inválida');
      continue;
    }
    if (anchor.path !== 'docs/stories/epic-17/evidence/STORY-17.W3.1.md') errors.push('source anchor deve apontar W3.1');
    if (!SHA256.test(anchor.sha256 ?? '')) errors.push('hash da source anchor inválido');
  }
  return errors;
}

async function validateLinks(packageDir) {
  for (const name of ['README.md']) {
    const content = await readFile(resolve(packageDir, name), 'utf8');
    for (const match of content.matchAll(/\]\(([^)]+)\)/g)) {
      const target = match[1];
      if (isAbsolute(target) || target.includes('..') || target.includes('://')) {
        throw new Error(`link inválido em ${name}: ${target}`);
      }
      const targetPath = resolve(packageDir, target);
      if (!pathInside(packageDir, targetPath)) throw new Error(`link fora do pacote em ${name}: ${target}`);
      try {
        await stat(targetPath);
      } catch {
        throw new Error(`link ausente em ${name}: ${target}`);
      }
    }
  }
}

async function validateHashes({ packageDir, repoRoot, manifest }) {
  for (const entry of manifest.materials) {
    const path = resolve(packageDir, entry.path);
    if (!pathInside(packageDir, path)) throw new Error(`manifesto inválido: path fora do pacote ${entry.path}`);
    let content;
    try {
      content = await readFile(path);
    } catch {
      throw new Error(`material ausente: ${entry.path}`);
    }
    if (sha256(content) !== entry.sha256) throw new Error(`hash divergente: ${entry.path}`);
  }
  for (const anchor of manifest.sourceAnchors) {
    const path = resolve(repoRoot, anchor.path);
    if (!pathInside(repoRoot, path)) throw new Error(`manifesto inválido: source anchor fora do repo ${anchor.path}`);
    let content;
    try {
      content = await readFile(path);
    } catch {
      throw new Error(`source anchor ausente: ${anchor.path}`);
    }
    if (sha256(content) !== anchor.sha256) throw new Error(`hash divergente: ${anchor.path}`);
  }
}

async function scanPackagePrivacy(packageDir) {
  const findings = [];
  for (const name of PACKAGE_FILES_SCANNED_FOR_PRIVACY) {
    let content;
    try {
      content = await readFile(resolve(packageDir, name), 'utf8');
    } catch {
      continue;
    }
    findings.push(...scanTextPrivacy(content, name));
  }
  return findings;
}

function validateCrossDocumentInvariants(operatorPilot, poDecision) {
  if (operatorPilot.status === 'completed') {
    const stepIds = operatorPilot.steps.map((step) => step.stepId).sort();
    if (JSON.stringify(stepIds) !== JSON.stringify(EXPECTED_STEP_IDS)) {
      throw new Error('operator-pilot.json inválido: core flow deve conter sete etapas únicas');
    }
    if (Date.parse(operatorPilot.session.endedAt) <= Date.parse(operatorPilot.session.startedAt)) {
      throw new Error('operator-pilot.json inválido: intervalo de sessão não é crescente');
    }
    const assistanceProvided = operatorPilot.steps.some((step) => step.assistanceRequests.length > 0);
    if (assistanceProvided && operatorPilot.outcome === 'completed-without-assistance') {
      throw new Error('operator-pilot.json inválido: assistência não pode virar conclusão independente');
    }
    if (operatorPilot.steps.some((step) => !step.completed) && operatorPilot.outcome === 'completed-without-assistance') {
      throw new Error('operator-pilot.json inválido: etapa incompleta não pode virar conclusão independente');
    }
    if (operatorPilot.outcome === 'completed-without-assistance'
      && !operatorPilot.session.environments.includes('mobile')) {
      throw new Error('operator-pilot.json inválido: conclusão independente exige verificação mobile');
    }
  }
  if (poDecision.status === 'decided') {
    if (operatorPilot.status !== 'completed') throw new Error('po-decision.json inválido: decisão exige sessão completed');
    if (poDecision.sessionRef !== operatorPilot.session.sessionRef) throw new Error('po-decision.json inválido: sessionRef divergente');
  }
}

export async function validateOperatorPilotPackage({
  packageDir = CURRENT_PACKAGE_DIR,
  repoRoot = DEFAULT_REPO_ROOT,
  skipManifestHashes = false,
} = {}) {
  const operatorSchema = await readJson(resolve(packageDir, 'operator-pilot.schema.json'), 'operator-pilot.schema.json');
  const decisionSchema = await readJson(resolve(packageDir, 'po-decision.schema.json'), 'po-decision.schema.json');
  const operatorPilot = await readJson(resolve(packageDir, 'operator-pilot.json'), 'operator-pilot.json');
  const poDecision = await readJson(resolve(packageDir, 'po-decision.json'), 'po-decision.json');
  const manifest = await readJson(resolve(packageDir, 'evidence-manifest.json'), 'evidence-manifest.json');

  const validateOperator = compileSchema(operatorSchema);
  if (!validateOperator(operatorPilot)) throw new Error(`operator-pilot.json inválido: ${formatAjvErrors(validateOperator.errors)}`);
  const validateDecision = compileSchema(decisionSchema);
  if (!validateDecision(poDecision)) throw new Error(`po-decision.json inválido: ${formatAjvErrors(validateDecision.errors)}`);

  const manifestErrors = validateManifestShape(manifest);
  if (manifestErrors.length) throw new Error(`manifesto inválido: ${manifestErrors.join('; ')}`);
  validateCrossDocumentInvariants(operatorPilot, poDecision);
  await validateLinks(packageDir);
  const privacyFindings = await scanPackagePrivacy(packageDir);
  if (privacyFindings.length) {
    const summary = privacyFindings.map((finding) => `${finding.code}:${finding.location}`).join(', ');
    throw new Error(`privacy gate reprovado: ${summary}`);
  }
  if (!skipManifestHashes) await validateHashes({ packageDir, repoRoot, manifest });

  const status = operatorPilot.status === 'pending'
    ? READY_FOR_HUMAN_PILOT
    : poDecision.status === 'pending'
      ? 'AWAITING_HUMAN_PO_DECISION'
      : 'HUMAN_DECISION_RECORDED';
  return {
    status,
    operatorPilot,
    poDecision,
    humanSessionRun: operatorPilot.status === 'completed',
    poDecisionRun: poDecision.status === 'decided',
    privacyFindings,
    materialCount: manifest.materials.length,
    sourceAnchorCount: manifest.sourceAnchors.length,
  };
}

async function main() {
  const result = await validateOperatorPilotPackage();
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : 'Falha no pacote do piloto.'}\n`);
    process.exitCode = 1;
  });
}
