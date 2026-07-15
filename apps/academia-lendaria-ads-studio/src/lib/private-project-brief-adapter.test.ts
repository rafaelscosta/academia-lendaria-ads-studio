import { describe, expect, it } from 'vitest';
import { validateProjectBriefImport } from '@/lib/project-domain';
import {
  PRIVATE_PROJECT_BRIEF_ADAPTER_VERSION,
  adaptPrivateProjectBriefInput,
} from '@/lib/private-project-brief-adapter';

describe('private ProjectBrief adapter', () => {
  it('keeps the canonical boundary fail-closed for private extensions', () => {
    const input = {
      schemaVersion: '0.1.0',
      project: { slug: 'private-extension' },
      artifacts: { offerbook: true, design: false },
      fieldMeta: {
        'project.slug': { source: 'artifact', sourcePath: 'fact:fact-project-slug' },
      },
    };
    expect(validateProjectBriefImport(input)).not.toEqual([]);

    const adapted = adaptPrivateProjectBriefInput(input);
    expect(adapted).toMatchObject({
      adapterVersion: PRIVATE_PROJECT_BRIEF_ADAPTER_VERSION,
      declaredArtifactTypes: ['offerbook'],
    });
    expect(adapted.document).not.toHaveProperty('artifacts');
    expect((adapted.document as { fieldMeta: Record<string, { sourcePath: string }> }).fieldMeta['project.slug']?.sourcePath)
      .toBe('fact/fact-project-slug');
    expect(validateProjectBriefImport(adapted.document)).toEqual([]);
    expect(input.fieldMeta['project.slug'].sourcePath).toBe('fact:fact-project-slug');
  });

  it('does not adapt v1 or unknown envelopes', () => {
    const input = { schemaVersion: '1.0.0', artifacts: { offerbook: true } };
    const adapted = adaptPrivateProjectBriefInput(input);
    expect(adapted.adapterVersion).toBeNull();
    expect(adapted.document).toEqual(input);
    expect(validateProjectBriefImport(adapted.document)).not.toEqual([]);
  });

  it('rejects malformed private artifact declarations before canonical validation', () => {
    expect(() => adaptPrivateProjectBriefInput({
      schemaVersion: '0.1.0', project: { slug: 'bad-artifacts' }, artifacts: { offerbook: 'yes' },
    })).toThrow('artifacts.offerbook deve ser booleana');
  });
});
