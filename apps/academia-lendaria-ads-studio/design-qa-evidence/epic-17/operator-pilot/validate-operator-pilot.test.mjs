import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  READY_FOR_HUMAN_PILOT,
  validateOperatorPilotPackage,
} from './validate-operator-pilot.mjs';

const packageDir = new URL('.', import.meta.url).pathname;

async function withPackageCopy(run) {
  const root = await mkdtemp(join(tmpdir(), 'operator-pilot-'));
  const copyDir = join(root, 'operator-pilot');
  await cp(packageDir, copyDir, { recursive: true });
  try {
    return await run(copyDir);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

async function mutateJson(copyDir, name, mutate) {
  const path = join(copyDir, name);
  const value = JSON.parse(await readFile(path, 'utf8'));
  mutate(value);
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

async function appendSource(copyDir, name, source) {
  const path = join(copyDir, name);
  const current = await readFile(path, 'utf8');
  await writeFile(path, `${current}\n${source}\n`);
}

test('pacote canônico registra sessão bloqueada e decisão no-go do PO', async () => {
  const result = await validateOperatorPilotPackage({ packageDir });
  assert.equal(result.status, 'HUMAN_DECISION_RECORDED');
  assert.equal(result.operatorPilot.status, 'completed');
  assert.equal(result.operatorPilot.outcome, 'not-completed');
  assert.deepEqual(result.operatorPilot.session.environments, ['desktop']);
  assert.equal(result.poDecision.status, 'decided');
  assert.equal(result.poDecision.decision, 'no-go');
  assert.equal(result.humanSessionRun, true);
  assert.equal(result.poDecisionRun, true);
  assert.equal(result.privacyFindings.length, 0);
});

function resetOperatorToPending(value) {
  value.status = 'pending';
  value.readiness = READY_FOR_HUMAN_PILOT;
  value.participantRef = null;
  value.consent = null;
  value.session = null;
  value.steps = null;
  value.findings = null;
  value.outcome = null;
}

function resetPoToPending(value) {
  value.status = 'pending';
  value.sessionRef = null;
  value.decidedByRole = null;
  value.decision = null;
  value.rationale = null;
  value.followUps = null;
  value.decidedAt = null;
}

for (const [label, mutate] of [
  ['participante', (value) => { value.participantRef = 'synthetic-participant'; }],
  ['consentimento', (value) => { value.consent = { status: 'granted' }; }],
  ['sessão', (value) => { value.session = { sessionRef: 'synthetic-session' }; }],
  ['tempos', (value) => { value.steps = [{ stepId: 'brief', durationSeconds: 1 }]; }],
  ['achados', (value) => { value.findings = [{ findingRef: 'synthetic-finding' }]; }],
  ['resultado', (value) => { value.outcome = 'completed-without-assistance'; }],
]) {
  test(`estado pending rejeita ${label} preenchido`, async () => {
    await withPackageCopy(async (copyDir) => {
      await mutateJson(copyDir, 'po-decision.json', resetPoToPending);
      await mutateJson(copyDir, 'operator-pilot.json', (value) => {
        resetOperatorToPending(value);
        mutate(value);
      });
      await assert.rejects(
        validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true }),
        /operator-pilot\.json inválido/,
      );
    });
  });
}

test('estado completed sem prova humana integral falha fechado', async () => {
  await withPackageCopy(async (copyDir) => {
    await mutateJson(copyDir, 'po-decision.json', resetPoToPending);
    await mutateJson(copyDir, 'operator-pilot.json', (value) => {
      resetOperatorToPending(value);
      value.status = 'completed';
      value.readiness = 'HUMAN_PILOT_COMPLETED';
    });
    await assert.rejects(
      validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true }),
      /operator-pilot\.json inválido/,
    );
  });
});

test('decisão do PO não pode anteceder sessão completed', async () => {
  await withPackageCopy(async (copyDir) => {
    await mutateJson(copyDir, 'operator-pilot.json', resetOperatorToPending);
    await mutateJson(copyDir, 'po-decision.json', (value) => {
      value.status = 'decided';
      value.sessionRef = 'session-01';
      value.decidedByRole = 'human-product-owner';
      value.decision = 'no-go';
      value.rationale = 'Core flow bloqueado.';
      value.followUps = ['Corrigir o blocker antes de repetir o piloto.'];
      value.decidedAt = '2026-07-15T17:01:00Z';
    });
    await assert.rejects(
      validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true }),
      /po-decision\.json inválido/,
    );
  });
});

for (const [label, injected] of [
  ['email', ['participant', 'example.invalid'].join('@')],
  ['telefone', ['+55', '11', '99999', '9999'].join(' ')],
  ['segredo', `${['service', 'role'].join('_')}=${['synthetic', 'secret'].join('-')}`],
  ['path absoluto', ['', 'private', 'operator', 'session.json'].join('/')],
  ['POSIX etc', ['', 'etc', 'hosts'].join('/')],
  ['POSIX tmp', ['', 'tmp', 'operator-pilot.json'].join('/')],
  ['Windows drive', ['D:', 'pilot', 'session.json'].join('\\')],
  ['Windows UNC', ['', '', 'server', 'share', 'session.json'].join('\\')],
]) {
  test(`privacy gate rejeita ${label}`, async () => {
    await withPackageCopy(async (copyDir) => {
      await writeFile(join(copyDir, 'README.md'), `conteúdo proibido: ${injected}\n`);
      await assert.rejects(
        validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true }),
        /privacy gate reprovado/,
      );
    });
  });
}

for (const [label, allowed] of [
  ['URL HTTPS', 'https://docs.example.invalid/operator/pilot'],
  ['URL local HTTP', 'http://127.0.0.1:54321/status'],
  ['texto com caminhos relativos', 'Use docs/operator-pilot e README.md como materiais relativos.'],
  ['texto comum com barra', 'A sessão cobre desktop/mobile e sete etapas.'],
]) {
  test(`privacy gate preserva ${label}`, async () => {
    await withPackageCopy(async (copyDir) => {
      await writeFile(join(copyDir, 'README.md'), `${allowed}\n`);
      const result = await validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true });
      assert.equal(result.status, 'HUMAN_DECISION_RECORDED');
    });
  });
}

for (const [name, segments] of [
  ['validate-operator-pilot.mjs', ['', 'etc', 'operator-pilot-qg2.json']],
  ['validate-operator-pilot.test.mjs', ['', 'tmp', 'operator-pilot-qg2.json']],
]) {
  test(`privacy gate rejeita path POSIX literal injetado em ${name}`, async () => {
    await withPackageCopy(async (copyDir) => {
      const literalPath = segments.join('/');
      await appendSource(copyDir, name, `const qg2LiteralProbe = ${JSON.stringify(literalPath)};`);
      await assert.rejects(
        validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true }),
        /privacy gate reprovado/,
      );
    });
  });

  test(`privacy gate preserva sintaxe legítima em ${name}`, async () => {
    await withPackageCopy(async (copyDir) => {
      const regexSource = [
        'const qg2AllowedRegex = ',
        '/',
        String.raw`https?:\/\/[^\s]+`,
        '/',
        'gi;',
      ].join('');
      const urlSource = `const qg2AllowedUrl = ${JSON.stringify(['https:', '', 'docs.example.invalid', 'operator', 'pilot'].join('/'))};`;
      const relativeSource = `const qg2AllowedRelative = ${JSON.stringify(['docs', 'operator-pilot', 'README.md'].join('/'))};`;
      await appendSource(copyDir, name, [regexSource, urlSource, relativeSource].join('\n'));
      const result = await validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true });
      assert.equal(result.status, 'HUMAN_DECISION_RECORDED');
    });
  });
}

for (const name of ['validate-operator-pilot.mjs', 'validate-operator-pilot.test.mjs']) {
  test(`privacy gate rejeita UNC serializado por JSON.stringify em ${name}`, async () => {
    await withPackageCopy(async (copyDir) => {
      const uncPath = ['', '', 'server', 'share', 'operator-pilot-qg3.json'].join('\\');
      await appendSource(copyDir, name, `const qg3SerializedUnc = ${JSON.stringify(uncPath)};`);
      await assert.rejects(
        validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true }),
        /privacy gate reprovado/,
      );
    });
  });
}

for (const [label, encodedParts] of [
  ['barra escapada', ['\\', '/', 'etc', '\\', '/', 'operator-pilot-qg3.json']],
  ['hexadecimal', ['\\', 'x2f', 'etc', '\\', 'x2f', 'operator-pilot-qg3.json']],
  ['Unicode', ['\\', 'u002f', 'tmp', '\\', 'u002f', 'operator-pilot-qg3.json']],
]) {
  test(`privacy gate decodifica escape ${label}`, async () => {
    await withPackageCopy(async (copyDir) => {
      const encodedValue = encodedParts.join('');
      await appendSource(copyDir, 'validate-operator-pilot.mjs', `const qg3EncodedPath = "${encodedValue}";`);
      await assert.rejects(
        validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true }),
        /privacy gate reprovado/,
      );
    });
  });
}

test('privacy gate falha fechado para escape JavaScript inválido', async () => {
  await withPackageCopy(async (copyDir) => {
    const malformedEscape = ['\\', 'xZZ'].join('');
    await appendSource(copyDir, 'validate-operator-pilot.test.mjs', `const qg3MalformedEscape = "${malformedEscape}";`);
    await assert.rejects(
      validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true }),
      /privacy gate reprovado/,
    );
  });
});

test('privacy gate continua inspecionando comentários JavaScript', async () => {
  await withPackageCopy(async (copyDir) => {
    const commentPath = ['', 'tmp', 'operator-pilot-qg3.json'].join('/');
    await appendSource(copyDir, 'validate-operator-pilot.mjs', `// qg3 comment probe: ${commentPath}`);
    await assert.rejects(
      validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true }),
      /privacy gate reprovado/,
    );
  });
});

test('manifesto rejeita hash divergente', async () => {
  await withPackageCopy(async (copyDir) => {
    await writeFile(join(copyDir, 'README.md'), 'conteúdo sintético alterado\n');
    await assert.rejects(validateOperatorPilotPackage({ packageDir: copyDir }), /hash divergente/);
  });
});

test('manifesto rejeita material ausente', async () => {
  await withPackageCopy(async (copyDir) => {
    await unlink(join(copyDir, 'consent-script.md'));
    await assert.rejects(validateOperatorPilotPackage({ packageDir: copyDir }), /(?:material|link) ausente/);
  });
});

test('manifesto rejeita autorreferência e path fora do pacote', async () => {
  await withPackageCopy(async (copyDir) => {
    await mutateJson(copyDir, 'evidence-manifest.json', (value) => {
      value.materials.push({ path: 'evidence-manifest.json', sha256: '0'.repeat(64) });
      value.materials.push({ path: '../outside.md', sha256: '0'.repeat(64) });
    });
    await assert.rejects(
      validateOperatorPilotPackage({ packageDir: copyDir, skipManifestHashes: true }),
      /manifesto inválido/,
    );
  });
});
