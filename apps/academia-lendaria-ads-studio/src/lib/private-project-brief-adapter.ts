import type { ProjectBriefImport } from '@/lib/project-domain';

export const PRIVATE_PROJECT_BRIEF_ADAPTER_VERSION = 'studio-legacy-extension/1.0.0' as const;

export interface AdaptedPrivateProjectBriefInput {
  document: ProjectBriefImport;
  declaredArtifactTypes: string[];
  adapterVersion: typeof PRIVATE_PROJECT_BRIEF_ADAPTER_VERSION | null;
}

export class PrivateProjectBriefAdapterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PrivateProjectBriefAdapterError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Adapter one-way para extensões históricas do Studio 0.1.0.
 *
 * Ele roda ANTES da fronteira canônica e só conhece duas extensões privadas:
 * declarações `artifacts` e IDs de proveniência `fact:`/`gap:`. O resultado é
 * um documento público 0.1.0 que ainda precisa passar pelo AJV canônico.
 */
export function adaptPrivateProjectBriefInput(input: unknown): AdaptedPrivateProjectBriefInput {
  const document = structuredClone(input);
  if (!isRecord(document) || document.schemaVersion !== '0.1.0') {
    return { document: document as ProjectBriefImport, declaredArtifactTypes: [], adapterVersion: null };
  }

  const declaredArtifactTypes: string[] = [];
  if (document.artifacts !== undefined) {
    if (!isRecord(document.artifacts)) {
      throw new PrivateProjectBriefAdapterError('Extensão privada artifacts deve ser um objeto de flags booleanas.');
    }
    for (const [artifactType, declared] of Object.entries(document.artifacts)) {
      if (typeof declared !== 'boolean') {
        throw new PrivateProjectBriefAdapterError(`Extensão privada artifacts.${artifactType} deve ser booleana.`);
      }
      if (declared) declaredArtifactTypes.push(artifactType);
    }
    delete document.artifacts;
  }

  if (isRecord(document.fieldMeta)) {
    for (const meta of Object.values(document.fieldMeta)) {
      if (!isRecord(meta) || typeof meta.sourcePath !== 'string') continue;
      const match = /^(fact|gap):([A-Za-z0-9][A-Za-z0-9._-]*)$/.exec(meta.sourcePath);
      if (match) meta.sourcePath = `${match[1]}/${match[2]}`;
    }
  }

  return {
    document: document as unknown as ProjectBriefImport,
    declaredArtifactTypes: declaredArtifactTypes.sort(),
    adapterVersion: PRIVATE_PROJECT_BRIEF_ADAPTER_VERSION,
  };
}
