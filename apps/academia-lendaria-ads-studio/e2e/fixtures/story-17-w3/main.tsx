import React from 'react';
import { createRoot } from 'react-dom/client';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { ThemeProvider } from 'next-themes';
import {
  publicSkillCatalog,
  publicSkillContract,
  skillReadinessContractRefs,
} from '@/generated/skill-catalog';
import { routeTree } from '@/routeTree.gen';
import '@/index.css';

const sha = 'a'.repeat(64);

function projectStatus() {
  return {
    schemaVersion: 'project-journey-v1',
    readOnly: true,
    contractRefs: JSON.parse(JSON.stringify({
      ...publicSkillContract,
      ...skillReadinessContractRefs,
    })),
    decision: {
      schemaVersion: 'skill-readiness-decision-v1',
      state: 'available',
      nextSkill: { id: 'offerbook', command: '/offerbook', state: 'available', priority: 1 },
      metRequirements: { fields: [], artifacts: [], paths: [] },
      missingRequirements: { fields: [], artifacts: [], paths: [], recommended: [] },
      evidence: {
        projectBrief: { present: true, contract: 'project-brief-v1', status: 'active' },
        artifactIndex: {
          present: true,
          contract: 'artifact-index-v1',
          total: 0,
          confirmed: 0,
          pendingConfirmation: 0,
        },
      },
      reason: 'Offerbook é a próxima skill segundo o contrato público pinado.',
    },
    skills: publicSkillCatalog.skills.map((skill) => ({
      skillId: skill.id,
      state: skill.id === 'comecar' ? 'done' : skill.id === 'offerbook' ? 'available' : 'blocked',
      requirements: [],
    })),
    sourceHashes: {
      projectBrief: sha,
      artifactIndex: sha,
      catalog: publicSkillContract.catalogSha256,
      rules: publicSkillContract.rulesSha256,
    },
  };
}

function reviewTimeline() {
  return {
    schemaVersion: 'human-review-timeline-v1',
    readOnly: true,
    journeyRef: {
      schemaVersion: 'project-journey-v1',
      publicRelease: publicSkillContract.publicRelease,
    },
    events: [],
  };
}

const originalFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (input, init) => {
  const requestUrl = new URL(String(input instanceof Request ? input.url : input), window.location.origin);
  if (/\/api\/local\/projects\/[^/]+\/status$/.test(requestUrl.pathname)) {
    return new Response(JSON.stringify(projectStatus()), {
      status: 200,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  }
  if (/\/api\/local\/projects\/[^/]+\/review-timeline$/.test(requestUrl.pathname)) {
    return new Response(JSON.stringify(reviewTimeline()), {
      status: 200,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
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
