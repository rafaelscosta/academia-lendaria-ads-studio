import React from 'react';
import { createRoot } from 'react-dom/client';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { ThemeProvider } from 'next-themes';
import { publicSkillCatalog, publicSkillContract, skillReadinessContractRefs } from '@/generated/skill-catalog';
import { routeTree } from '@/routeTree.gen';
import '@/index.css';

const projectId = 'demo-project-academia-lendaria';
const sha = 'a'.repeat(64);
const completedJourney = {
  schemaVersion: 'project-journey-v1',
  readOnly: true,
  contractRefs: JSON.parse(JSON.stringify({ ...publicSkillContract, ...skillReadinessContractRefs })),
  decision: {
    schemaVersion: 'skill-readiness-decision-v1',
    state: 'done',
    nextSkill: null,
    metRequirements: { fields: [], artifacts: [], paths: [] },
    missingRequirements: { fields: [], artifacts: [], paths: [], recommended: [] },
    evidence: {
      projectBrief: { present: true, contract: 'project-brief-v1', status: 'active' },
      artifactIndex: { present: true, contract: 'artifact-index-v1', total: 0, confirmed: 0, pendingConfirmation: 0 },
    },
    reason: 'Todas as skills públicas foram concluídas na fixture.',
  },
  skills: publicSkillCatalog.skills.map((skill) => ({ skillId: skill.id, state: 'done', requirements: [] })),
  sourceHashes: {
    projectBrief: sha,
    artifactIndex: sha,
    catalog: publicSkillContract.catalogSha256,
    rules: publicSkillContract.rulesSha256,
  },
};

function event(type: 'review.approved' | 'review.rejected' | 'review.failed', state: 'done' | 'rejected' | 'failed', revision: number, timestamp: string) {
  const skillRunId = `run-${revision}`;
  const recordId = `record-${revision}`;
  return {
    eventId: `approval:${recordId}:${state}:${revision}`,
    type,
    state,
    actor: type === 'review.failed'
      ? { kind: 'system', ref: 'approval-saga' }
      : { kind: 'human', ref: 'local-review-boundary' },
    timestamp,
    projectId,
    skillRunId,
    proposalRevision: revision,
    reference: {
      kind: 'skill_run',
      id: skillRunId,
      href: `/projects/${projectId}/journey?run=${skillRunId}`,
    },
    provenance: {
      source: 'artifact_approval_outbox',
      recordId,
      privacyPolicyVersion: 'central-evidence-redaction.v1',
    },
  };
}

const mixedEvents = [
  event('review.approved', 'done', 1, '2026-07-15T10:00:00.000Z'),
  event('review.rejected', 'rejected', 2, '2026-07-15T10:01:00.000Z'),
  event('review.failed', 'failed', 3, '2026-07-15T10:02:00.000Z'),
  event('review.failed', 'failed', 4, '2026-07-15T10:03:00.000Z'),
];

function timeline(events: typeof mixedEvents) {
  return {
    schemaVersion: 'human-review-timeline-v1',
    readOnly: true,
    journeyRef: { schemaVersion: 'project-journey-v1', publicRelease: 'cohort-de-marketing@ff1e014' },
    events,
  };
}

const originalFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (input, init) => {
  const requestUrl = String(input instanceof Request ? input.url : input);
  if (requestUrl.includes(`/api/local/projects/${projectId}/status`)) {
    return new Response(JSON.stringify(completedJourney), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (requestUrl.includes(`/api/local/projects/${projectId}/review-timeline`)) {
    const mode = new URL(window.location.href).searchParams.get('timeline') ?? 'mixed';
    if (mode === 'mixed') await new Promise((resolveWait) => window.setTimeout(resolveWait, 1_000));
    if (mode === 'error') return new Response('', { status: 503 });
    return new Response(JSON.stringify(timeline(mode === 'empty' ? [] : mixedEvents)), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }
  return originalFetch(input, init);
};

const router = createRouter({ routeTree });

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <RouterProvider router={router} />
    </ThemeProvider>
  </React.StrictMode>,
);
