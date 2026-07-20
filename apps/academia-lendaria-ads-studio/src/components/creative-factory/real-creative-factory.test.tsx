import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RealCreativeFactory } from './real-creative-factory';
import type { CampaignPlanRevision, ProjectArtifact } from '@/lib/project-domain';
import { startSkillRun } from '@/lib/skill-runtime';
import {
  previewBrandPack,
  readCreativeCatalog,
  readCreativeFactoryDoctor,
  saveBrandPack,
} from '@/lib/creative-factory-runtime';

vi.mock('@/lib/skill-runtime', () => ({
  startSkillRun: vi.fn(async () => ({ jobId: 'job-1', status: 'queued' })),
  observeSkillRun: vi.fn(() => () => undefined),
  cancelSkillRun: vi.fn(),
  retrySkillRun: vi.fn(),
}));

const readyDoctorResult = {
  schemaVersion: '1.0.0' as const,
  status: 'ready' as const,
  checks: [
    { id: 'python', label: 'Python', required: true, status: 'ready', detail: '3.12', action: null },
    { id: 'imagemagick', label: 'ImageMagick', required: true, status: 'ready', detail: 'magick', action: null },
    { id: 'codex', label: 'Codex CLI local', required: true, status: 'ready', detail: 'codex', action: null },
  ],
  requiredBlockers: 0,
  instructions: 'Ambiente pronto.',
  packOnly: false,
  apiKeyRequired: false,
};

const blockedDoctorResult = {
  schemaVersion: '1.0.0' as const,
  status: 'blocked' as const,
  checks: [{
    id: 'imagemagick',
    label: 'ImageMagick',
    required: true,
    status: 'blocked',
    detail: 'magick não encontrado no PATH',
    action: 'Instale ImageMagick e confirme que magick está no PATH.',
  }],
  requiredBlockers: 1,
  instructions: 'Corrija os checks blocked antes de gerar o lote.',
  packOnly: false,
  apiKeyRequired: false,
};

vi.mock('@/lib/creative-factory-runtime', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/creative-factory-runtime')>();
  return {
    ...original,
    previewBrandPack: vi.fn(async () => ({
      summary: {
        schemaVersion: '1.0.0', status: 'valid', id: 'marca-piloto', displayName: 'Marca Piloto',
        description: 'Marca clara e direta.',
        palette: { primary: '#D84C3F', secondary: '#2D6D68', background: '#FAFAF7', foreground: '#171719', accent: '#E9B33F' },
        typography: { heading: 'Instrument Serif', body: 'Inter Tight' }, assetCount: 1,
        redistributable: false, rightsNotice: 'Uso autorizado no projeto.',
      },
      previewHtml: '<html></html>',
    })),
    saveBrandPack: vi.fn(async () => ({
      summary: {
        schemaVersion: '1.0.0', status: 'valid', id: 'marca-piloto', displayName: 'Marca Piloto',
        description: 'Marca clara e direta.',
        palette: { primary: '#D84C3F', secondary: '#2D6D68', background: '#FAFAF7', foreground: '#171719', accent: '#E9B33F' },
        typography: { heading: 'Instrument Serif', body: 'Inter Tight' }, assetCount: 1,
        redistributable: false, rightsNotice: 'Uso autorizado no projeto.', projectPath: 'projetos/marca-piloto/brand-pack',
      },
      previewHtml: '<html></html>',
    })),
    listCreativePacks: vi.fn(async (type: 'brand' | 'persona') => type === 'brand'
      ? [{ id: 'academia-lendaria', label: 'Pack externo', type, source: 'external' }]
      : [{ id: 'academia-lendaria', label: 'Personas externas', type, source: 'external' }]),
    readCreativeCatalog: vi.fn(async () => ({
      schemaVersion: '1.0.0', factoryVersion: '2.2.0', catalogHash: 'c'.repeat(64), packs: [],
      entities: [
        { id: 'dark_editorial', entityType: 'archetypes', label: 'Editorial escuro', origin: 'builtin', packId: 'builtin', packVersion: '2.2.0', rendererMode: 'hybrid', theme: 'dark', formats: ['feed', 'story', 'square'], requiredFields: ['headline'], compatibleMechanisms: ['*'], compatibleArchetypes: [], internalVariants: ['material'], gateProfile: 'builtin.default-dark', needsPersona: false, availability: 'available' },
        { id: 'didactic_compare', entityType: 'archetypes', label: 'Comparativo', origin: 'builtin', packId: 'builtin', packVersion: '2.2.0', rendererMode: 'didactic', theme: 'dark', formats: ['feed', 'story', 'square'], requiredFields: ['compare'], compatibleMechanisms: ['*'], compatibleArchetypes: [], internalVariants: ['didactic_style'], gateProfile: 'builtin.default-dark', needsPersona: false, availability: 'available' },
        { id: 'ugc_native', entityType: 'archetypes', label: 'UGC nativo', origin: 'builtin', packId: 'builtin', packVersion: '2.2.0', rendererMode: 'ugc', theme: 'native', formats: ['story'], requiredFields: ['native_text'], compatibleMechanisms: ['*'], compatibleArchetypes: [], internalVariants: ['ugc_scene'], gateProfile: 'builtin.default-native', needsPersona: false, availability: 'available' },
        { id: 'benchmark_proof', entityType: 'mechanisms', label: 'Prova / benchmark', origin: 'builtin', packId: 'builtin', packVersion: '2.2.0', formats: ['feed', 'story', 'square'], requiredFields: [], compatibleMechanisms: [], compatibleArchetypes: ['*'], internalVariants: [], needsPersona: false, availability: 'available' },
        { id: 'before_after', entityType: 'mechanisms', label: 'Antes / depois', origin: 'builtin', packId: 'builtin', packVersion: '2.2.0', formats: ['feed', 'story', 'square'], requiredFields: [], compatibleMechanisms: [], compatibleArchetypes: ['*'], internalVariants: [], needsPersona: false, availability: 'available' },
      ],
    })),
    readCreativeFactoryDoctor: vi.fn(async () => readyDoctorResult),
  };
});

const plan = {
  schemaVersion: '1.0.0', id: 'plan-1', projectId: 'project-1', campaignId: 'campaign-1', revision: 1,
  sourceBrief: { id: 'brief-1', revision: 1 }, platform: 'meta', objective: 'sales',
  budget: { daily: 30, periodDays: 7, currency: 'BRL' }, angles: [],
  finalists: [
    { id: 'f1', angleId: 'a1', hook: 'Hook 1', copy: 'Copy 1', format: 'feed', selectedByHuman: true },
    { id: 'f2', angleId: 'a1', hook: 'Hook 2', copy: 'Copy 2', format: 'feed', selectedByHuman: true },
  ],
  tracking: { status: 'OK', criticalItemsConfirmed: true, checks: {} }, structure: null,
  manualSubmission: { status: 'not_ready' }, overrides: {}, updatedAt: '2026-07-11T12:00:00.000Z',
} as CampaignPlanRevision;

function artifact(overrides: Partial<ProjectArtifact>): ProjectArtifact {
  return {
    id: 'artifact-1', workspaceId: 'workspace-1', projectId: 'project-1', artifactType: 'design',
    title: 'Design', path: 'DESIGN.md', format: 'markdown', state: 'confirmed', verification: 'confirmed',
    source: 'skill_run', content: '# Design', createdAt: '2026-07-11T12:00:00.000Z', updatedAt: '2026-07-11T12:00:00.000Z',
    ...overrides,
  };
}

const defaultCatalog = {
  schemaVersion: '1.0.0' as const,
  factoryVersion: '2.2.0',
  catalogHash: 'c'.repeat(64),
  packs: [] as Array<{ id: string; version: string; path?: string }>,
  entities: [
    {
      id: 'dark_editorial', entityType: 'archetypes' as const, label: 'Editorial escuro',
      origin: 'builtin' as const, packId: 'builtin', packVersion: '2.2.0',
      rendererMode: 'hybrid' as const, theme: 'dark' as const, formats: ['feed', 'story', 'square'],
      requiredFields: ['headline'], compatibleMechanisms: ['*'], compatibleArchetypes: [],
      internalVariants: ['material'], gateProfile: 'builtin.default-dark',
      needsPersona: false, availability: 'available' as const,
    },
    {
      id: 'didactic_compare', entityType: 'archetypes' as const, label: 'Comparativo',
      origin: 'builtin' as const, packId: 'builtin', packVersion: '2.2.0',
      rendererMode: 'didactic' as const, theme: 'dark' as const, formats: ['feed', 'story', 'square'],
      requiredFields: ['compare'], compatibleMechanisms: ['*'], compatibleArchetypes: [],
      internalVariants: ['didactic_style'], gateProfile: 'builtin.default-dark',
      needsPersona: false, availability: 'available' as const,
    },
    {
      id: 'ugc_native', entityType: 'archetypes' as const, label: 'UGC nativo',
      origin: 'builtin' as const, packId: 'builtin', packVersion: '2.2.0',
      rendererMode: 'ugc' as const, theme: 'native' as const, formats: ['story'],
      requiredFields: ['native_text'], compatibleMechanisms: ['*'], compatibleArchetypes: [],
      internalVariants: ['ugc_scene'], gateProfile: 'builtin.default-native',
      needsPersona: false, availability: 'available' as const,
    },
    {
      id: 'benchmark_proof', entityType: 'mechanisms' as const, label: 'Prova / benchmark',
      origin: 'builtin' as const, packId: 'builtin', packVersion: '2.2.0',
      formats: ['feed', 'story', 'square'], requiredFields: [], compatibleMechanisms: [],
      compatibleArchetypes: ['*'], internalVariants: [], needsPersona: false,
      availability: 'available' as const,
    },
    {
      id: 'before_after', entityType: 'mechanisms' as const, label: 'Antes / depois',
      origin: 'builtin' as const, packId: 'builtin', packVersion: '2.2.0',
      formats: ['feed', 'story', 'square'], requiredFields: [], compatibleMechanisms: [],
      compatibleArchetypes: ['*'], internalVariants: [], needsPersona: false,
      availability: 'available' as const,
    },
  ],
};

describe('RealCreativeFactory', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.mocked(readCreativeFactoryDoctor).mockResolvedValue(readyDoctorResult);
    vi.mocked(readCreativeCatalog).mockResolvedValue(defaultCatalog);
  });

  it('desabilita Gerar lote e lista blockers quando doctor full falha (STORY-23.W5.2)', async () => {
    vi.mocked(readCreativeFactoryDoctor).mockResolvedValue(blockedDoctorResult);
    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={plan}
      onSave={vi.fn()}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByTestId('creative-factory-doctor-blockers')).toBeInTheDocument());
    expect(screen.getByText('ImageMagick')).toBeInTheDocument();
    expect(screen.getByText(/Instale ImageMagick/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Brand pack'), { target: { value: 'academia-lendaria' } });
    const generate = screen.getByRole('button', { name: 'Gerar lote real' });
    expect(generate).toBeDisabled();
    expect(generate).toHaveAttribute('title', expect.stringMatching(/doctor/i));
    expect(startSkillRun).not.toHaveBeenCalled();
  });

  it('bloqueia a geração enquanto a curadoria não tiver dois finalistas', async () => {
    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={{ ...plan, finalists: plan.finalists.slice(0, 1) }}
      onSave={vi.fn()}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByRole('option', { name: 'Pack externo' })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Brand pack'), { target: { value: 'academia-lendaria' } });
    expect(screen.getByRole('button', { name: 'Gerar lote real' })).toBeDisabled();
  });

  it('encaminha o DESIGN confirmado e exclui artefatos pendentes do runner', async () => {
    const onSave = vi.fn();
    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[
        artifact({ content: '# Design confirmado' }),
        artifact({ id: 'artifact-2', path: 'rascunho.md', artifactType: 'copy', state: 'proposal', verification: 'pending', content: 'não enviar' }),
      ]}
      plan={plan}
      onSave={onSave}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByRole('option', { name: 'Pack externo' })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Brand pack'), { target: { value: 'academia-lendaria' } });
    fireEvent.change(screen.getByLabelText('CTA'), { target: { value: 'Quero conhecer' } });
    fireEvent.change(screen.getByLabelText('Descrição do link'), { target: { value: 'Veja os detalhes' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gerar lote real' }));

    await waitFor(() => expect(startSkillRun).toHaveBeenCalledOnce());
    expect(vi.mocked(startSkillRun).mock.calls[0]?.[1]).toMatchObject({
      context: {
        artifacts: [{ artifactType: 'design', path: 'DESIGN.md', content: '# Design confirmado' }],
        creativeFactory: {
          schema_version: '1.0.0',
          brand_pack: { id: 'academia-lendaria' },
          extension_packs: [],
          catalog_hash: 'c'.repeat(64),
          output_root: 'criativos/factory',
          campaign_id: 'campaign-1',
          production_skill_id: 'ads-creative-factory',
          // STORY-23.W5.4 — finalists no contrato runner (sem angleId/selectedByHuman do plan).
          finalists: plan.finalists.map(({ id, hook, copy, format }) => ({ id, hook, copy, format })),
          mechanisms: [],
          cta: 'Quero conhecer',
          link_description: 'Veja os detalhes',
        },
      },
    });
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      creativeFactory: expect.objectContaining({
        jobId: 'job-1', status: 'queued', selectedItemIds: [], brandPackId: 'academia-lendaria',
        brandPackPath: undefined, personaPackId: undefined, outputRoot: 'criativos/factory',
        catalogHash: 'c'.repeat(64),
      }),
      creativeFactorySelection: expect.objectContaining({
        brandPackId: 'academia-lendaria', brandPackPath: undefined,
        personaPackId: undefined, outputRoot: 'criativos/factory',
        catalogHash: 'c'.repeat(64),
      }),
    }));
  });

  it('cria, revisa e ativa um Brand Pack do projeto sem JSON manual', async () => {
    const onSave = vi.fn();
    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-piloto' } }}
      artifacts={[artifact({ content: `---
name: Marca Piloto
description: Marca clara e direta.
colors: { primary: '#D84C3F', background: '#FAFAF7', text: '#171719' }
typography: { display: 'Instrument Serif', body: 'Inter Tight' }
---
## Overview
Marca aprovada.` })]}
      plan={plan}
      onSave={onSave}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByRole('button', { name: 'Criar pack' })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Criar pack' }));
    expect(screen.getByText('DESIGN.md confirmado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Confirmo que tenho direito/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Revisar identidade' }));

    await waitFor(() => expect(previewBrandPack).toHaveBeenCalledOnce());
    expect(screen.getByLabelText('Prévia do Brand Pack')).toHaveTextContent('Marca Piloto');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar e ativar' }));

    await waitFor(() => expect(saveBrandPack).toHaveBeenCalledOnce());
    expect(screen.getByRole('option', { name: 'Marca Piloto (projeto)' })).toBeInTheDocument();
    expect(screen.getByLabelText('Brand pack')).toHaveValue('marca-piloto');
    expect(onSave).toHaveBeenCalledWith({ creativeFactorySelection: expect.objectContaining({
      brandPackId: 'marca-piloto', brandPackPath: 'projetos/marca-piloto/brand-pack',
      personaPackId: undefined, outputRoot: 'criativos/factory', catalogHash: 'c'.repeat(64),
    }) }, true);
    expect(vi.mocked(saveBrandPack).mock.calls[0]?.[0]).toMatchObject({
      projectId: 'project-1',
      designMarkdown: expect.stringContaining('Marca Piloto'),
      rightsNotice: expect.stringContaining('direito de uso'),
    });
  });

  it('renderiza arquétipo namespaced e persiste versão e hash do catálogo no lote', async () => {
    vi.mocked(readCreativeCatalog).mockResolvedValueOnce({
      schemaVersion: '1.0.0', factoryVersion: '2.2.0', catalogHash: 'd'.repeat(64),
      packs: [{ id: 'acme-extension', version: '1.4.0', path: 'projetos/acme/creative-factory/packs/acme-extension' }],
      entities: [{
        id: 'acme.editorial', entityType: 'archetypes', label: 'Editorial Acme',
        origin: 'extension', packId: 'acme-extension', packVersion: '1.4.0',
        rendererMode: 'hybrid', theme: 'dark', formats: ['feed'], requiredFields: ['headline'],
        compatibleMechanisms: ['acme.proof'], compatibleArchetypes: [], internalVariants: ['material'],
        gateProfile: 'acme.default', needsPersona: false, availability: 'available',
      }],
    });
    render(<RealCreativeFactory
      projectId="project-1" workspaceId="workspace-1" campaignId="campaign-1"
      brief={{ project: { slug: 'acme' } }} artifacts={[]} plan={plan}
      onSave={vi.fn()} onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByText(/Editorial Acme/)).toBeInTheDocument());
    expect(screen.getByText(/acme-extension@1.4.0/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Brand pack'), { target: { value: 'academia-lendaria' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gerar lote real' }));

    await waitFor(() => expect(startSkillRun).toHaveBeenCalledOnce());
    expect(vi.mocked(startSkillRun).mock.calls[0]?.[1]).toMatchObject({
      context: { creativeFactory: {
        archetypes: ['acme.editorial'],
        catalog_hash: 'd'.repeat(64),
        extension_packs: [{
          id: 'acme-extension', version: '1.4.0',
          path: 'projetos/acme/creative-factory/packs/acme-extension',
        }],
      } },
    });
  });

  it('bloqueia person_authority sem consentimento e não envia arrays vazios (STORY-23.W5.3)', async () => {
    vi.mocked(readCreativeCatalog).mockResolvedValue({
      schemaVersion: '1.0.0', factoryVersion: '2.2.0', catalogHash: 'e'.repeat(64), packs: [],
      entities: [
        {
          id: 'person_authority', entityType: 'archetypes', label: 'Pessoa autoridade',
          origin: 'builtin', packId: 'builtin', packVersion: '2.2.0',
          rendererMode: 'person', theme: 'dark', formats: ['feed', 'story'],
          requiredFields: ['headline'], compatibleMechanisms: ['*'], compatibleArchetypes: [],
          internalVariants: ['material'], gateProfile: 'builtin.default-dark',
          needsPersona: true, availability: 'requires_authorization',
          blockedReason: 'Exige Persona Pack, foto com hash e consentimento verificável.',
        },
      ],
    });
    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={plan}
      onSave={vi.fn()}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByRole('option', { name: 'Personas externas' })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Brand pack'), { target: { value: 'academia-lendaria' } });
    fireEvent.change(screen.getByLabelText('Persona pack'), { target: { value: 'academia-lendaria' } });

    await waitFor(() => expect(screen.getByTestId('likeness-consent-form')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('checkbox', { name: /Pessoa autoridade/i }));

    const generate = screen.getByRole('button', { name: 'Gerar lote real' });
    expect(generate).toBeDisabled();
    expect(generate).toHaveAttribute('title', expect.stringMatching(/photoSha256|consentReference|pessoa/i));
    expect(startSkillRun).not.toHaveBeenCalled();
  });

  it('envia personas e likeness_authorizations reais com consentimento válido (STORY-23.W5.3)', async () => {
    vi.mocked(readCreativeCatalog).mockResolvedValue({
      schemaVersion: '1.0.0', factoryVersion: '2.2.0', catalogHash: 'f'.repeat(64), packs: [],
      entities: [
        {
          id: 'person_authority', entityType: 'archetypes', label: 'Pessoa autoridade',
          origin: 'builtin', packId: 'builtin', packVersion: '2.2.0',
          rendererMode: 'person', theme: 'dark', formats: ['feed', 'story'],
          requiredFields: ['headline'], compatibleMechanisms: ['*'], compatibleArchetypes: [],
          internalVariants: ['material'], gateProfile: 'builtin.default-dark',
          needsPersona: true, availability: 'requires_authorization',
          blockedReason: 'Exige Persona Pack, foto com hash e consentimento verificável.',
        },
      ],
    });
    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={plan}
      onSave={vi.fn()}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByRole('option', { name: 'Personas externas' })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Brand pack'), { target: { value: 'academia-lendaria' } });
    fireEvent.change(screen.getByLabelText('Persona pack'), { target: { value: 'academia-lendaria' } });
    await waitFor(() => expect(screen.getByTestId('likeness-consent-form')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('checkbox', { name: /Pessoa autoridade/i }));
    fireEvent.change(screen.getByLabelText('photoSha256'), { target: { value: 'ab'.repeat(32) } });
    fireEvent.change(screen.getByLabelText('consentReference'), {
      target: { value: 'termo-consentimento-2026-07-20' },
    });

    const generate = screen.getByRole('button', { name: 'Gerar lote real' });
    expect(generate).not.toBeDisabled();
    fireEvent.click(generate);

    await waitFor(() => expect(startSkillRun).toHaveBeenCalledOnce());
    expect(vi.mocked(startSkillRun).mock.calls[0]?.[1]).toMatchObject({
      context: {
        creativeFactory: {
          archetypes: ['person_authority'],
          persona_pack: { id: 'academia-lendaria' },
          personas: ['academia-lendaria'],
          likeness_authorizations: [{
            persona: 'academia-lendaria',
            photoSha256: 'ab'.repeat(32),
            consentReference: 'termo-consentimento-2026-07-20',
          }],
        },
      },
    });
  });

  // --- STORY-23.W5.6: onSave puro + feedback de gates ---

  it('chama onSave fora do updater ao alternar arquétipo (STORY-23.W5.6 AC1)', async () => {
    const onSave = vi.fn();
    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={plan}
      onSave={onSave}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByText(/Editorial escuro/i)).toBeInTheDocument());
    // Default auto-seleciona os 2 primeiros; desmarcar um deve persistir selection.
    onSave.mockClear();
    fireEvent.click(screen.getByRole('checkbox', { name: /Editorial escuro/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      creativeFactorySelection: expect.objectContaining({
        archetypeIds: expect.any(Array),
      }),
    }));
    const last = onSave.mock.calls.at(-1)?.[0];
    expect(last?.creativeFactorySelection?.archetypeIds).not.toContain('dark_editorial');
  });

  it('mostra mensagem e desabilita gerar com <2 finalistas (STORY-23.W5.6 AC2)', async () => {
    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={{ ...plan, finalists: plan.finalists.slice(0, 1) }}
      onSave={vi.fn()}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByRole('option', { name: 'Pack externo' })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Brand pack'), { target: { value: 'academia-lendaria' } });

    const generate = screen.getByTestId('creative-factory-generate');
    expect(generate).toBeDisabled();
    expect(generate).toHaveAttribute('title', expect.stringMatching(/dois finalistas/i));
    expect(screen.getByTestId('creative-factory-generate-reason')).toHaveTextContent(/dois finalistas/i);

    fireEvent.click(generate);
    expect(startSkillRun).not.toHaveBeenCalled();
  });

  it('desabilita gerar com razão quando catálogo divergente (STORY-23.W5.6 AC3)', async () => {
    const oldHash = 'a'.repeat(64);
    const liveHash = 'b'.repeat(64);
    vi.mocked(readCreativeCatalog).mockResolvedValue({
      schemaVersion: '1.0.0', factoryVersion: '2.2.0', catalogHash: liveHash, packs: [],
      entities: [
        {
          id: 'dark_editorial', entityType: 'archetypes', label: 'Editorial escuro',
          origin: 'builtin', packId: 'builtin', packVersion: '2.2.0',
          rendererMode: 'hybrid', theme: 'dark', formats: ['feed', 'story', 'square'],
          requiredFields: ['headline'], compatibleMechanisms: ['*'], compatibleArchetypes: [],
          internalVariants: ['material'], gateProfile: 'builtin.default-dark',
          needsPersona: false, availability: 'available',
        },
      ],
    });

    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={{
        ...plan,
        creativeFactorySelection: {
          brandPackId: 'academia-lendaria',
          outputRoot: 'criativos/factory',
          archetypeIds: ['dark_editorial'],
          catalogHash: oldHash,
        },
      }}
      onSave={vi.fn()}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByTestId('creative-factory-generate-reason')).toBeInTheDocument());
    expect(screen.getByTestId('creative-factory-generate-reason')).toHaveTextContent(/catálogo mudou/i);
    const generate = screen.getByTestId('creative-factory-generate');
    expect(generate).toBeDisabled();
    expect(generate).toHaveAttribute('title', expect.stringMatching(/catálogo mudou/i));
    // Inline error + gate reason both mention divergência — pelo menos um visível.
    expect(screen.getAllByText(/catálogo mudou/i).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(generate);
    expect(startSkillRun).not.toHaveBeenCalled();
  });

  it('exibe razão de gate no status quando finalistas vazios (STORY-23.W5.6 no-op feedback)', async () => {
    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={{ ...plan, finalists: [] }}
      onSave={vi.fn()}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByRole('option', { name: 'Pack externo' })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Brand pack'), { target: { value: 'academia-lendaria' } });

    await waitFor(() => expect(screen.getByTestId('creative-factory-generate-reason')).toBeInTheDocument());
    expect(screen.getByTestId('creative-factory-generate-reason')).toHaveTextContent(/finalistas/i);
    expect(screen.getByTestId('creative-factory-generate')).toBeDisabled();
    expect(startSkillRun).not.toHaveBeenCalled();
  });

  it('lista mecanismos do catálogo e envia selection + species fields no generate (STORY-23.W5.4)', async () => {
    const onSave = vi.fn();
    vi.mocked(startSkillRun).mockResolvedValue({
      jobId: 'job-w54',
      status: 'queued',
      skillId: 'ads-creative-factory',
    } as never);

    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={plan}
      onSave={onSave}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByTestId('creative-factory-mechanisms')).toBeInTheDocument());
    expect(screen.getByTestId('creative-factory-mechanism-benchmark_proof')).toBeInTheDocument();
    expect(screen.getByTestId('creative-factory-mechanism-before_after')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('creative-factory-mechanism-before_after'));
    expect(onSave).toHaveBeenCalledWith({
      creativeFactorySelection: expect.objectContaining({
        mechanismIds: ['before_after'],
      }),
    });

    // Ativa UGC para campos native_text
    fireEvent.click(screen.getByLabelText(/UGC nativo/i));
    await waitFor(() => expect(screen.getByLabelText(/native_text de Hook 1/i)).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/native_text de Hook 1/i), {
      target: { value: 'Texto UGC finalista 1' },
    });
    fireEvent.change(screen.getByLabelText(/tweet de Hook 1/i), {
      target: { value: 'tweet species' },
    });

    fireEvent.change(screen.getByLabelText('Brand pack'), { target: { value: 'academia-lendaria' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gerar lote real' }));

    await waitFor(() => expect(startSkillRun).toHaveBeenCalled());
    const payload = vi.mocked(startSkillRun).mock.calls.at(-1)?.[1] as unknown as {
      context: { creativeFactory: {
        mechanisms: string[];
        finalists: Array<Record<string, unknown>>;
        mode?: string;
        slide_count?: number;
      } };
    };
    expect(payload.context.creativeFactory.mechanisms).toEqual(['before_after']);
    expect(payload.context.creativeFactory.finalists[0]).toMatchObject({
      id: 'f1',
      native_text: 'Texto UGC finalista 1',
      tweet: { text: 'tweet species' },
    });
    // Single-image default — sem carousel no payload (mode single ou omitido de hooks)
    expect(JSON.stringify(payload.context.creativeFactory.finalists)).not.toMatch(/carousel|slides/i);
    expect(payload.context.creativeFactory.mode).not.toBe('carousel');
    expect(payload.context.creativeFactory).not.toHaveProperty('slide_count');
  });

  it('toggle carrossel 3–10 e envia mode+slide_count no generate (STORY-23.W5.5)', async () => {
    const onSave = vi.fn();
    vi.mocked(startSkillRun).mockResolvedValue({
      jobId: 'job-w55',
      status: 'queued',
      skillId: 'ads-creative-factory',
    } as never);

    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={plan}
      onSave={onSave}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByTestId('creative-factory-output-mode')).toBeInTheDocument());
    expect(screen.getByTestId('creative-factory-mode-single')).toBeChecked();
    expect(screen.queryByTestId('creative-factory-slide-count')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('creative-factory-mode-carousel'));
    expect(onSave).toHaveBeenCalledWith({
      creativeFactorySelection: expect.objectContaining({
        outputMode: 'carousel',
        slideCount: 5,
      }),
    });
    await waitFor(() => expect(screen.getByTestId('creative-factory-slide-count')).toBeInTheDocument());

    fireEvent.change(screen.getByTestId('creative-factory-slide-count'), { target: { value: '7' } });
    expect(onSave).toHaveBeenCalledWith({
      creativeFactorySelection: expect.objectContaining({
        outputMode: 'carousel',
        slideCount: 7,
      }),
    });

    fireEvent.change(screen.getByLabelText('Brand pack'), { target: { value: 'academia-lendaria' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gerar lote real' }));

    await waitFor(() => expect(startSkillRun).toHaveBeenCalled());
    const payload = vi.mocked(startSkillRun).mock.calls.at(-1)?.[1] as unknown as {
      context: { creativeFactory: { mode?: string; slide_count?: number } };
    };
    expect(payload.context.creativeFactory.mode).toBe('carousel');
    expect(payload.context.creativeFactory.slide_count).toBe(7);
  });

  it('single-image default no generate quando carrossel não selecionado (STORY-23.W5.5 AC3)', async () => {
    vi.mocked(startSkillRun).mockResolvedValue({
      jobId: 'job-w55-single',
      status: 'queued',
      skillId: 'ads-creative-factory',
    } as never);

    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={plan}
      onSave={vi.fn()}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByTestId('creative-factory-mode-single')).toBeChecked());
    fireEvent.change(screen.getByLabelText('Brand pack'), { target: { value: 'academia-lendaria' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gerar lote real' }));

    await waitFor(() => expect(startSkillRun).toHaveBeenCalled());
    const payload = vi.mocked(startSkillRun).mock.calls.at(-1)?.[1] as unknown as {
      context: { creativeFactory: { mode?: string; slide_count?: number } };
    };
    expect(payload.context.creativeFactory.mode).toBe('single');
    expect(payload.context.creativeFactory).not.toHaveProperty('slide_count');
  });

  it('mostra campos compare quando arquétipo didactic está selecionado (STORY-23.W5.4 MVP UI)', async () => {
    render(<RealCreativeFactory
      projectId="project-1"
      workspaceId="workspace-1"
      campaignId="campaign-1"
      brief={{ project: { slug: 'marca-fixture' } }}
      artifacts={[]}
      plan={plan}
      onSave={vi.fn()}
      onPromoted={vi.fn()}
    />);

    await waitFor(() => expect(screen.getByLabelText(/Comparativo/i)).toBeInTheDocument());
    // default catalog auto-selects first 2 available archetypes including didactic
    await waitFor(() => expect(screen.getByLabelText(/compare title_left de Hook 1/i)).toBeInTheDocument());
    expect(screen.getByTestId('creative-factory-species-fields')).toBeInTheDocument();
  });
});
