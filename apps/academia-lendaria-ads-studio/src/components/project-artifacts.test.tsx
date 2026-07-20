import { describe, expect, it } from 'vitest';
import {
  selectAutoHashConfirmIds,
  selectPendingArtifactIds,
  verificationLabel,
} from '@/components/project-artifacts';
import type { ProjectArtifact } from '@/lib/project-domain';

function artifact(partial: Partial<ProjectArtifact> & Pick<ProjectArtifact, 'id' | 'verification'>): ProjectArtifact {
  return {
    workspaceId: 'ws',
    projectId: 'project-1',
    artifactType: 'offerbook',
    title: partial.title ?? partial.id,
    path: `${partial.id}.md`,
    format: 'markdown',
    state: 'proposal',
    source: 'filesystem',
    createdAt: '2026-07-09T00:00:00.000Z',
    updatedAt: '2026-07-09T00:00:00.000Z',
    ...partial,
  };
}

describe('batch confirm helpers (23.W4.1 / audit 3.4)', () => {
  const fixtures = [
    artifact({ id: 'a1', projectId: 'project-1', verification: 'pending' }),
    artifact({ id: 'a2', projectId: 'project-1', verification: 'confirmed', state: 'confirmed' }),
    artifact({ id: 'a3', projectId: 'project-1', verification: 'pending', hash: 'abc123' }),
    artifact({ id: 'a4', projectId: 'project-2', verification: 'pending' }),
    artifact({ id: 'a5', projectId: 'project-1', verification: 'missing' }),
  ];

  it('selects only pending artifacts for the project', () => {
    expect(selectPendingArtifactIds(fixtures, 'project-1')).toEqual(['a1', 'a3']);
  });

  it('selects only pending artifacts with stable hash for auto-hash confirm', () => {
    expect(selectAutoHashConfirmIds(fixtures, 'project-1')).toEqual(['a3']);
  });

  it('labels pending as on-disk and distinct from missing', () => {
    expect(verificationLabel('pending')).toBe('Pendente (no disco)');
    expect(verificationLabel('missing')).toBe('Ausente');
    expect(verificationLabel('confirmed')).toBe('Verificado');
  });
});
