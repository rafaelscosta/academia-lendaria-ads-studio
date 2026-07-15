import React from 'react';
import { createRoot } from 'react-dom/client';
import { ProjectActivity } from '@/components/project-activity';
import type { ProjectStatusView } from '@/lib/project-status';

const journeySnapshot = {
  schemaVersion: 'project-journey-v1',
  contractRefs: { publicRelease: 'cohort-de-marketing@ff1e014' },
} as unknown as ProjectStatusView;

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ProjectActivity projectId="browser-project" journeySnapshot={journeySnapshot} />
  </React.StrictMode>,
);
