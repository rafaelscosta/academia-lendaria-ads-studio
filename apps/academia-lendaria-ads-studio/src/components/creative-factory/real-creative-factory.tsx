import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Icon } from '@/lib/lendaria-ds';
import type { CampaignPlanRevision, ProjectArtifact } from '@/lib/project-domain';
import {
  creativeAssetUrl,
  listCreativePacks,
  logoFilePayload,
  makeCreativeFactoryContract,
  manifestFromProposal,
  previewBrandPack,
  promoteCreativeBatch,
  readCreativeCatalog,
  readCreativeFactoryDoctor,
  saveBrandPack,
  type BrandPackBuildInput,
  type BrandPackPreviewResponse,
  type CreativePromotionResponse,
  type CreativePackOption,
  type CreativeCatalogEntity,
  type CreativeCatalogSnapshot,
  type CreativeFactoryDoctorResult,
} from '@/lib/creative-factory-runtime';
import {
  cancelSkillRun,
  observeSkillRun,
  retrySkillRun,
  startSkillRun,
  type SkillRunStepView,
} from '@/lib/skill-runtime';

type CreativeFormat = 'feed' | 'story' | 'square';
/** STORY-23.W5.5 — piece output mode (single-image default; carousel 3–10 slides). */
type CreativeOutputMode = 'single' | 'carousel';
const CAROUSEL_SLIDE_MIN = 3;
const CAROUSEL_SLIDE_MAX = 10;
const CAROUSEL_SLIDE_DEFAULT = 5;

function clampSlideCount(value: number): number {
  if (!Number.isFinite(value)) return CAROUSEL_SLIDE_DEFAULT;
  return Math.min(CAROUSEL_SLIDE_MAX, Math.max(CAROUSEL_SLIDE_MIN, Math.trunc(value)));
}

type PersistedFactorySelection = {
  brandPackId?: string;
  brandPackPath?: string;
  personaPackId?: string;
  outputRoot?: string;
  archetypeIds?: string[];
  /** STORY-23.W5.4 — selected catalog mechanism IDs (empty = full catalog pool). */
  mechanismIds?: string[];
  /** STORY-23.W5.5 — single (default) or carousel. */
  outputMode?: CreativeOutputMode;
  /** STORY-23.W5.5 — slide count when outputMode=carousel (3–10). */
  slideCount?: number;
  catalogHash?: string;
  extensionPacks?: Array<{ id: string; version: string; path?: string }>;
};
type SavedFactorySelection = PersistedFactorySelection & { brandPackId: string; outputRoot: string };

/** Per-finalist optional species fields collected in CF UI (STORY-23.W5.4 MVP). */
type FinalistSpeciesFields = {
  native_text?: string;
  compare_title_left?: string;
  compare_title_right?: string;
  compare_left?: string;
  compare_right?: string;
  chat_handle?: string;
  chat_text?: string;
  tweet_handle?: string;
  tweet_text?: string;
  visual_mechanism_id?: string;
};

const PHOTO_SHA256_RE = /^[a-f0-9]{64}$/;

/** SHA-256 hex da foto de likeness (apenas hash — nunca envia/versiona a imagem). */
async function hashLikenessPhoto(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Use uma foto PNG, JPEG ou WebP para o hash de likeness.');
  }
  if (file.size > 8_000_000) throw new Error('A foto de likeness deve ter no máximo 8 MB.');
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function isLikenessConsentComplete(photoSha256: string, consentReference: string): boolean {
  return PHOTO_SHA256_RE.test(photoSha256.trim().toLowerCase())
    && consentReference.trim().length >= 8;
}

export function RealCreativeFactory(props: {
  projectId: string;
  workspaceId: string;
  campaignId: string;
  brief: Record<string, unknown>;
  artifacts: ProjectArtifact[];
  plan: CampaignPlanRevision;
  onSave: (patch: Partial<CampaignPlanRevision>, immediate?: boolean) => void;
  onPromoted: (response: CreativePromotionResponse) => string;
}) {
  const persistedSelection = (props.plan.creativeFactorySelection ?? props.plan.creativeFactory ?? {}) as PersistedFactorySelection;
  const [formats, setFormats] = useState<CreativeFormat[]>(['feed', 'story']);
  const [archetypes, setArchetypes] = useState<string[]>(persistedSelection.archetypeIds ?? []);
  const [mechanisms, setMechanisms] = useState<string[]>(persistedSelection.mechanismIds ?? []);
  // STORY-23.W5.5 — carousel mode + slide count (single-image is the default).
  const [outputMode, setOutputMode] = useState<CreativeOutputMode>(persistedSelection.outputMode ?? 'single');
  const [slideCount, setSlideCount] = useState(
    clampSlideCount(persistedSelection.slideCount ?? CAROUSEL_SLIDE_DEFAULT),
  );
  const [variants, setVariants] = useState(1);
  const [brandPackId, setBrandPackId] = useState(persistedSelection.brandPackId ?? '');
  const [brandPackPath, setBrandPackPath] = useState(persistedSelection.brandPackPath ?? '');
  const [personaPackId, setPersonaPackId] = useState(persistedSelection.personaPackId ?? '');
  const [photoSha256, setPhotoSha256] = useState('');
  const [consentReference, setConsentReference] = useState('');
  const [likenessHashBusy, setLikenessHashBusy] = useState(false);
  const [brandPacks, setBrandPacks] = useState<CreativePackOption[]>([]);
  const [personaPacks, setPersonaPacks] = useState<CreativePackOption[]>([]);
  const [catalog, setCatalog] = useState<CreativeCatalogSnapshot | null>(null);
  const [catalogBusy, setCatalogBusy] = useState(true);
  const [catalogRevision, setCatalogRevision] = useState(0);
  /** STORY-23.W5.6 — persisted selection catalogHash diverges from live catalog. */
  const [catalogDiverged, setCatalogDiverged] = useState(false);
  const [doctor, setDoctor] = useState<CreativeFactoryDoctorResult | null>(null);
  const [doctorBusy, setDoctorBusy] = useState(true);
  const [doctorRevision, setDoctorRevision] = useState(0);
  const [outputRoot] = useState(persistedSelection.outputRoot ?? 'criativos/factory');
  const [cta, setCta] = useState('Saiba mais');
  const [linkDescription, setLinkDescription] = useState('');
  /** STORY-23.W5.4 — MVP species fields keyed by finalist id. */
  const [speciesByFinalist, setSpeciesByFinalist] = useState<Record<string, FinalistSpeciesFields>>({});
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderBusy, setBuilderBusy] = useState(false);
  const [brandName, setBrandName] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [rightsAccepted, setRightsAccepted] = useState(false);
  const [brandPreview, setBrandPreview] = useState<BrandPackPreviewResponse | null>(null);
  const [steps, setSteps] = useState<SkillRunStepView[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(props.plan.creativeFactory?.error ?? null);
  const factory = props.plan.creativeFactory;
  const factoryRef = useRef(factory);
  const onSaveRef = useRef(props.onSave);
  const jobId = factory?.jobId;
  const factoryStatus = factory?.status;
  const archetypeOptions = useMemo(
    () => catalog?.entities.filter((entity): entity is CreativeCatalogEntity => entity.entityType === 'archetypes') ?? [],
    [catalog],
  );
  const mechanismOptions = useMemo(
    () => catalog?.entities.filter((entity): entity is CreativeCatalogEntity => entity.entityType === 'mechanisms') ?? [],
    [catalog],
  );
  const selectedArchetypes = useMemo(
    () => archetypeOptions.filter((entity) => archetypes.includes(entity.id)),
    [archetypeOptions, archetypes],
  );
  const requiresPersonaConsent = useMemo(
    () => selectedArchetypes.some((archetype) => archetype.needsPersona),
    [selectedArchetypes],
  );
  const selectedRendererModes = useMemo(
    () => new Set(selectedArchetypes.map((archetype) => archetype.rendererMode).filter(Boolean)),
    [selectedArchetypes],
  );
  const needsUgcFields = selectedRendererModes.has('ugc');
  const needsDidacticFields = selectedRendererModes.has('didactic');
  const likenessConsentReady = isLikenessConsentComplete(photoSha256, consentReference);

  useEffect(() => {
    factoryRef.current = factory;
    onSaveRef.current = props.onSave;
  }, [factory, props.onSave]);

  useEffect(() => {
    setBrandPackId(persistedSelection.brandPackId ?? '');
    setBrandPackPath(persistedSelection.brandPackPath ?? '');
    setPersonaPackId(persistedSelection.personaPackId ?? '');
    if (persistedSelection.archetypeIds) setArchetypes(persistedSelection.archetypeIds);
    if (persistedSelection.mechanismIds) setMechanisms(persistedSelection.mechanismIds);
    if (persistedSelection.outputMode) setOutputMode(persistedSelection.outputMode);
    if (persistedSelection.slideCount != null) setSlideCount(clampSlideCount(persistedSelection.slideCount));
  }, [
    persistedSelection.brandPackId,
    persistedSelection.brandPackPath,
    persistedSelection.personaPackId,
    persistedSelection.archetypeIds,
    persistedSelection.mechanismIds,
    persistedSelection.outputMode,
    persistedSelection.slideCount,
  ]);

  useEffect(() => {
    let active = true;
    setCatalogBusy(true);
    Promise.all([
      listCreativePacks('brand', props.projectId),
      listCreativePacks('persona', props.projectId),
      readCreativeCatalog(props.projectId),
    ])
      .then(([brands, personas, nextCatalog]) => {
        if (!active) return;
        setBrandPacks(brands);
        setPersonaPacks(personas);
        setCatalog(nextCatalog);
        const available = nextCatalog.entities.filter((entity) =>
          entity.entityType === 'archetypes' && entity.availability === 'available');
        setArchetypes((current) => {
          const retained = current.filter((id) => nextCatalog.entities.some((entity) => entity.entityType === 'archetypes' && entity.id === id));
          return retained.length > 0 ? retained : available.slice(0, 2).map((entity) => entity.id);
        });
        // STORY-23.W5.4 — retain selected mechanisms that still exist in the catalog.
        setMechanisms((current) => current.filter((id) =>
          nextCatalog.entities.some((entity) => entity.entityType === 'mechanisms' && entity.id === id)));
        const persisted = brands.find((pack) => pack.id === persistedSelection.brandPackId);
        if (persisted?.path) setBrandPackPath(persisted.path);
        // STORY-23.W5.6 AC3 — catálogo divergente: feedback + bloqueia gerar com razão.
        const diverged = Boolean(
          persistedSelection.catalogHash
          && persistedSelection.catalogHash !== nextCatalog.catalogHash,
        );
        setCatalogDiverged(diverged);
        if (diverged) {
          setError('O catálogo mudou desde a última seleção. Revise os arquétipos e gere uma nova versão do lote.');
        }
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : 'Não foi possível carregar o catálogo criativo.');
      })
      .finally(() => { if (active) setCatalogBusy(false); });
    return () => { active = false; };
  }, [props.projectId, persistedSelection.brandPackId, persistedSelection.catalogHash, catalogRevision]);

  // STORY-23.W5.2 — session-cached full doctor (Python/Pillow/ImageMagick/Codex).
  useEffect(() => {
    let active = true;
    setDoctorBusy(true);
    readCreativeFactoryDoctor()
      .then((result) => {
        if (!active) return;
        setDoctor(result);
      })
      .catch((caught) => {
        if (!active) return;
        setDoctor({
          schemaVersion: '1.0.0',
          status: 'blocked',
          checks: [{
            id: 'doctor-unavailable',
            label: 'Doctor da Creative Factory',
            required: true,
            status: 'blocked',
            detail: caught instanceof Error ? caught.message : 'Diagnóstico indisponível.',
            action: 'Verifique o BFF local e as dependências (Python, ImageMagick, Codex CLI).',
          }],
          requiredBlockers: 1,
          instructions: 'Não foi possível executar o doctor completo. Gerar lote permanece bloqueado.',
          packOnly: false,
          apiKeyRequired: false,
        });
      })
      .finally(() => { if (active) setDoctorBusy(false); });
    return () => { active = false; };
  }, [doctorRevision]);

  const doctorBlockers = useMemo(
    () => doctor?.checks.filter((check) => check.required && check.status !== 'ready') ?? [],
    [doctor],
  );
  const doctorBlocksGenerate = doctorBusy || !doctor || doctor.status === 'blocked' || doctorBlockers.length > 0;

  useEffect(() => {
    if (!jobId || !factoryStatus || !['queued', 'running'].includes(factoryStatus)) return;
    setBusy(true);
    return observeSkillRun(jobId, {
      onSnapshot: (view) => {
        setSteps(view.steps);
        const current = factoryRef.current;
        if (current && view.status === 'running' && current.status !== 'running') {
          onSaveRef.current({ creativeFactory: { ...current, status: 'running' } });
        }
      },
      onProgress: (progress) => {
        if (progress.step) setSteps((current) => [...current.filter((step) => step.id !== progress.step!.id), progress.step!]);
      },
      onDone: (done) => {
        try {
          const manifest = manifestFromProposal(done.proposal);
          const current = factoryRef.current;
          if (!current) throw new Error('Estado persistido da Creative Factory não foi encontrado.');
          onSaveRef.current({
            creativeFactory: {
              ...current,
              jobId: done.jobId,
              batchId: manifest.batchId,
              status: 'review',
              manifest,
              selectedItemIds: [],
            },
          });
          setError(null);
        } catch (caught) {
          const message = caught instanceof Error ? caught.message : 'Manifesto criativo inválido.';
          const current = factoryRef.current;
          if (current) onSaveRef.current({ creativeFactory: { ...current, status: 'failed', error: message } });
          setError(message);
        } finally {
          setBusy(false);
        }
      },
      onError: (failure) => {
        const current = factoryRef.current;
        if (current) onSaveRef.current({ creativeFactory: { ...current, status: 'failed', error: failure.reason } });
        setError(failure.reason);
        setBusy(false);
      },
    });
  }, [jobId, factoryStatus]);

  const selected = useMemo(() => new Set(factory?.selectedItemIds ?? []), [factory?.selectedItemIds]);
  const designArtifact = useMemo(() => props.artifacts.find((artifact) =>
    artifact.state === 'confirmed'
    && artifact.verification === 'confirmed'
    && Boolean(artifact.content)
    && (artifact.artifactType === 'design' || /(?:^|\/)DESIGN\.md$/i.test(artifact.path))), [props.artifacts]);

  function selectionPatch(overrides: Partial<PersistedFactorySelection> = {}): SavedFactorySelection {
    const has = (key: keyof PersistedFactorySelection) => Object.prototype.hasOwnProperty.call(overrides, key);
    const nextMode = has('outputMode') ? (overrides.outputMode ?? 'single') : outputMode;
    const nextSlideCount = has('slideCount')
      ? clampSlideCount(overrides.slideCount ?? CAROUSEL_SLIDE_DEFAULT)
      : slideCount;
    return {
      brandPackId: overrides.brandPackId ?? brandPackId,
      brandPackPath: has('brandPackPath') ? overrides.brandPackPath : brandPackPath || undefined,
      personaPackId: has('personaPackId') ? overrides.personaPackId : personaPackId || undefined,
      outputRoot,
      archetypeIds: overrides.archetypeIds ?? archetypes,
      mechanismIds: has('mechanismIds') ? overrides.mechanismIds : (mechanisms.length > 0 ? mechanisms : undefined),
      // STORY-23.W5.5 — only persist carousel fields when mode is carousel (single remains implicit default).
      ...(nextMode === 'carousel'
        ? { outputMode: 'carousel' as const, slideCount: nextSlideCount }
        : { outputMode: 'single' as const }),
      catalogHash: catalog?.catalogHash,
      extensionPacks: catalog?.packs,
    };
  }

  // STORY-23.W5.5 AC1 — UI toggle carrossel 3–10 slides (onSave fora do updater).
  function selectOutputMode(mode: CreativeOutputMode) {
    setOutputMode(mode);
    props.onSave({
      creativeFactorySelection: selectionPatch({
        outputMode: mode,
        slideCount: mode === 'carousel' ? slideCount : undefined,
      }),
    });
  }

  function changeSlideCount(raw: number) {
    const next = clampSlideCount(raw);
    setSlideCount(next);
    if (outputMode === 'carousel') {
      props.onSave({ creativeFactorySelection: selectionPatch({ slideCount: next }) });
    }
  }

  function selectBrandPack(id: string) {
    const selectedPack = brandPacks.find((pack) => pack.id === id);
    setBrandPackId(id);
    setBrandPackPath(selectedPack?.path ?? '');
    if (id) props.onSave({ creativeFactorySelection: selectionPatch({
      brandPackId: id, brandPackPath: selectedPack?.path,
    }) });
  }

  function selectPersonaPack(id: string) {
    setPersonaPackId(id);
    if (!id) {
      setPhotoSha256('');
      setConsentReference('');
    }
    props.onSave({ creativeFactorySelection: selectionPatch({ personaPackId: id || undefined }) });
  }

  async function onLikenessPhotoSelected(file: File | null) {
    if (!file) return;
    setLikenessHashBusy(true);
    setError(null);
    try {
      const hash = await hashLikenessPhoto(file);
      setPhotoSha256(hash);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível calcular o hash da foto.');
    } finally {
      setLikenessHashBusy(false);
    }
  }

  async function brandPackInput(): Promise<BrandPackBuildInput> {
    if (!designArtifact?.content) throw new Error('Confirme um DESIGN.md antes de criar o pack.');
    if (!rightsAccepted) throw new Error('Confirme o direito de uso dos ativos antes de continuar.');
    return {
      projectId: props.projectId,
      designMarkdown: designArtifact.content,
      ...(brandName.trim() ? { displayName: brandName.trim() } : {}),
      rightsNotice: 'O operador declarou possuir direito de uso dos ativos neste projeto; redistribuição não autorizada.',
      ...(logoFile ? { logo: await logoFilePayload(logoFile) } : {}),
    };
  }

  async function previewProjectBrandPack() {
    setBuilderBusy(true);
    setError(null);
    try {
      setBrandPreview(await previewBrandPack(await brandPackInput()));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível validar a identidade.');
    } finally {
      setBuilderBusy(false);
    }
  }

  async function saveProjectBrandPack() {
    setBuilderBusy(true);
    setError(null);
    try {
      const saved = await saveBrandPack(await brandPackInput());
      const option: CreativePackOption = {
        id: saved.summary.id,
        label: saved.summary.displayName,
        type: 'brand',
        source: 'project',
        path: saved.summary.projectPath,
      };
      setBrandPacks((current) => [...current.filter((pack) => pack.id !== option.id), option]);
      setBrandPackId(option.id);
      setBrandPackPath(option.path ?? '');
      setBrandPreview(saved);
      setBuilderOpen(false);
      props.onSave({ creativeFactorySelection: {
        ...selectionPatch({ brandPackId: option.id, brandPackPath: option.path }),
      } }, true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível salvar o Brand Pack.');
    } finally {
      setBuilderBusy(false);
    }
  }

  function toggleFormat(format: CreativeFormat) {
    setFormats((current) => current.includes(format) ? current.filter((item) => item !== format) : [...current, format]);
  }

  // STORY-23.W5.6 AC1 — onSave fora do updater setState (updater puro).
  function toggleArchetype(archetype: CreativeCatalogEntity) {
    if (archetype.availability !== 'available' && !personaPackId) return;
    const next = archetypes.includes(archetype.id)
      ? archetypes.filter((item) => item !== archetype.id)
      : [...archetypes, archetype.id];
    setArchetypes(next);
    // Revisão de arquétipos após divergência: re-persiste hash do catálogo vivo.
    if (catalogDiverged && catalog) setCatalogDiverged(false);
    props.onSave({ creativeFactorySelection: selectionPatch({ archetypeIds: next }) });
  }

  // STORY-23.W5.4 AC2 — mecanismos selecionáveis do catálogo (não só index%6).
  function toggleMechanism(mechanism: CreativeCatalogEntity) {
    const next = mechanisms.includes(mechanism.id)
      ? mechanisms.filter((item) => item !== mechanism.id)
      : [...mechanisms, mechanism.id];
    setMechanisms(next);
    props.onSave({ creativeFactorySelection: selectionPatch({ mechanismIds: next }) });
  }

  function patchSpecies(finalistId: string, patch: Partial<FinalistSpeciesFields>) {
    setSpeciesByFinalist((current) => ({
      ...current,
      [finalistId]: { ...current[finalistId], ...patch },
    }));
  }

  /** Merge plan finalists with optional CF species fields for the runner contract. */
  function buildRichFinalists() {
    return props.plan.finalists.map((finalist) => {
      const species = speciesByFinalist[finalist.id] ?? {};
      const rich: Record<string, unknown> = {
        id: finalist.id,
        hook: finalist.hook,
        copy: finalist.copy,
        format: finalist.format,
      };
      if (species.visual_mechanism_id) rich.visual_mechanism_id = species.visual_mechanism_id;
      if (species.native_text?.trim()) rich.native_text = species.native_text.trim();
      const hasCompare = Boolean(
        species.compare_title_left?.trim()
        || species.compare_title_right?.trim()
        || species.compare_left?.trim()
        || species.compare_right?.trim(),
      );
      if (hasCompare) {
        rich.compare = {
          ...(species.compare_title_left?.trim() ? { title_left: species.compare_title_left.trim() } : {}),
          ...(species.compare_title_right?.trim() ? { title_right: species.compare_title_right.trim() } : { title_right: finalist.hook }),
          ...(species.compare_left?.trim()
            ? { left: species.compare_left.split('\n').map((line) => line.trim()).filter(Boolean) }
            : {}),
          ...(species.compare_right?.trim()
            ? { right: species.compare_right.split('\n').map((line) => line.trim()).filter(Boolean) }
            : {}),
        };
      }
      if (species.chat_text?.trim()) {
        rich.chat = {
          ...(species.chat_handle?.trim() ? { handle: species.chat_handle.trim() } : {}),
          messages: [{ role: 'peer', text: species.chat_text.trim() }],
        };
      }
      if (species.tweet_text?.trim()) {
        rich.tweet = {
          ...(species.tweet_handle?.trim() ? { handle: species.tweet_handle.trim() } : {}),
          text: species.tweet_text.trim(),
        };
      }
      return rich;
    });
  }

  /** STORY-23.W5.6 — razão única para desabilitar / feedback de no-ops do gerar. */
  const generateBlockReason = useMemo((): string | null => {
    if (catalogBusy) return 'Aguarde o carregamento do catálogo criativo.';
    if (!catalog) return 'Catálogo criativo indisponível. Tente carregar novamente.';
    if (catalogDiverged) {
      return 'O catálogo mudou desde a última seleção. Revise os arquétipos antes de gerar.';
    }
    if (doctorBlocksGenerate) {
      // Manter a palavra "doctor" no title (regressão W5.2).
      return doctor?.instructions
        ? `Corrija os blockers do doctor da Creative Factory: ${doctor.instructions}`
        : 'Corrija os blockers do doctor da Creative Factory antes de gerar o lote.';
    }
    if (!brandPackId) return 'Selecione um brand pack externo.';
    if (requiresPersonaConsent && !personaPackId) {
      return 'Arquétipo com pessoa exige um Persona pack selecionado.';
    }
    if (requiresPersonaConsent && !likenessConsentReady) {
      return 'Informe photoSha256 e consentReference para arquétipos com pessoa.';
    }
    if (formats.length === 0) return 'Selecione ao menos um formato.';
    if (archetypes.length === 0) return 'Selecione ao menos um arquétipo do catálogo.';
    if (props.plan.finalists.length < 2) {
      return 'Selecione ao menos dois finalistas na curadoria antes de gerar o lote.';
    }
    if (!cta.trim()) return 'Informe o CTA do lote.';
    return null;
  }, [
    catalogBusy,
    catalog,
    catalogDiverged,
    doctorBlocksGenerate,
    doctor?.instructions,
    brandPackId,
    requiresPersonaConsent,
    personaPackId,
    likenessConsentReady,
    formats.length,
    archetypes.length,
    props.plan.finalists.length,
    cta,
  ]);
  const generateDisabled = busy || Boolean(generateBlockReason);

  async function generate() {
    const requiresPersonaPack = selectedArchetypes.some((archetype) => archetype.needsPersona);
    // STORY-23.W5.6 AC2/AC3 — no-ops deixam de ser silêncio: feedback explícito.
    if (generateBlockReason) {
      setError(generateBlockReason);
      return;
    }
    if (!catalog || !brandPackId) return;
    // STORY-23.W5.3 — fail-closed no cliente: sem consentimento real não envia arrays vazios.
    if (requiresPersonaPack) {
      if (!personaPackId) {
        setError('Arquétipo com pessoa exige um Persona pack selecionado.');
        return;
      }
      if (!likenessConsentReady) {
        setError(
          'Sem consentimento de likeness: informe o SHA-256 da foto autorizada (photoSha256) e a referência de consentimento (mín. 8 caracteres). A geração permanece bloqueada.',
        );
        return;
      }
    }
    const normalizedPhotoSha = photoSha256.trim().toLowerCase();
    const normalizedConsent = consentReference.trim();
    const personas = requiresPersonaPack && personaPackId ? [personaPackId] : [];
    const likeness_authorizations = requiresPersonaPack && personaPackId && likenessConsentReady
      ? [{
          persona: personaPackId,
          photoSha256: normalizedPhotoSha,
          consentReference: normalizedConsent,
        }]
      : [];
    setBusy(true);
    setError(null);
    try {
      const contract = makeCreativeFactoryContract({
        schema_version: '1.0.0',
        brand_pack: { id: brandPackId, ...(brandPackPath ? { path: brandPackPath } : {}) },
        ...(personaPackId ? { persona_pack: { id: personaPackId } } : {}),
        extension_packs: catalog.packs.map(({ id, version, path }) => ({ id, version, ...(path ? { path } : {}) })),
        catalog_hash: catalog.catalogHash,
        output_root: outputRoot,
      });
      const started = await startSkillRun('ads-creative-factory', {
        workspaceId: props.workspaceId,
        projectId: props.projectId,
        brief: props.brief,
        context: {
          artifacts: props.artifacts
            .filter((artifact) => artifact.state === 'confirmed' && artifact.verification === 'confirmed' && artifact.content)
            .map(({ artifactType, title, path, format, content }) => ({ artifactType, title, path, format, content })),
          creativeFactory: {
            ...contract,
            campaign_id: props.campaignId,
            production_skill_id: 'ads-creative-factory',
            formats,
            archetypes,
            variants,
            personas,
            likeness_authorizations,
            // STORY-23.W5.4 AC2 — explicit catalog mechanisms (empty = server uses full catalog pool).
            mechanisms,
            // STORY-23.W5.5 — mode carousel + slide_count (single-image default omits carousel keys on hooks).
            mode: outputMode,
            ...(outputMode === 'carousel' ? { slide_count: clampSlideCount(slideCount) } : {}),
            cta: cta.trim(),
            ...(linkDescription.trim() ? { link_description: linkDescription.trim() } : {}),
            // STORY-23.W5.4 AC1 — finalists with optional species-rich fields.
            finalists: buildRichFinalists(),
          },
        },
        operatorInput: 'Gere as peças visuais e legendas dos finalistas curados. Não publique na Meta.',
      });
      props.onSave({ creativeFactory: {
        jobId: started.jobId, status: 'queued', selectedItemIds: [], brandPackId,
        brandPackPath: brandPackPath || undefined, personaPackId: personaPackId || undefined, outputRoot,
        archetypeIds: archetypes, catalogHash: catalog.catalogHash, extensionPacks: catalog.packs,
      }, creativeFactorySelection: selectionPatch() });
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Não foi possível iniciar a geração.';
      setBusy(false);
      setError(message);
    }
  }

  async function cancel() {
    if (!factory?.jobId) return;
    await cancelSkillRun(factory.jobId);
  }

  async function retry() {
    if (!factory?.jobId) return;
    setBusy(true);
    setError(null);
    await retrySkillRun(factory.jobId);
    props.onSave({ creativeFactory: { ...factory, status: 'queued', error: undefined } });
  }

  function toggleItem(itemId: string) {
    if (!factory) return;
    const next = new Set(factory.selectedItemIds);
    if (next.has(itemId)) next.delete(itemId);
    else next.add(itemId);
    props.onSave({ creativeFactory: { ...factory, selectedItemIds: [...next] } });
  }

  async function promote() {
    if (!factory?.batchId || factory.selectedItemIds.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const response = await promoteCreativeBatch({
        batchId: factory.batchId,
        projectId: props.projectId,
        selectedItemIds: factory.selectedItemIds,
      });
      const artifactId = props.onPromoted(response);
      props.onSave({
        creativeFactory: { ...factory, status: 'approved', artifactId },
        manualSubmission: { status: 'ready' },
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível promover os criativos.');
    } finally {
      setBusy(false);
    }
  }

  if (!factory?.manifest) {
    return (
      <section className="cms-campaign-stage">
        <div className="cms-stage-intro"><span className="cms-kicker">Creative Factory real</span><h2>Gerar imagens e legendas</h2><p>Escolha a cobertura do lote. Cada peça passa pelo gate automático e depois pela sua revisão.</p></div>
        <div className="cms-factory-controls">
          <fieldset>
            <legend>Identidade (obrigatória)</legend>
            <label><span>Brand pack</span><select className="al-input" aria-label="Brand pack" value={brandPackId} onChange={(event) => selectBrandPack(event.target.value)}><option value="">Selecione um pack</option>{brandPacks.map((pack) => <option key={pack.id} value={pack.id}>{pack.label}{pack.source === 'fixture' ? ' (fixture)' : pack.source === 'project' ? ' (projeto)' : ''}</option>)}</select></label>
            <Button type="button" variant="outline" onClick={() => setBuilderOpen((current) => !current)}><Icon name={builderOpen ? 'xmark' : 'plus'} size={13} /> {builderOpen ? 'Fechar' : 'Criar pack'}</Button>
          </fieldset>
          <fieldset>
            <legend>Persona (opcional)</legend>
            <label>
              <span>Persona pack</span>
              <select className="al-input" aria-label="Persona pack" value={personaPackId} onChange={(event) => selectPersonaPack(event.target.value)}>
                <option value="">Nenhum — sem likeness</option>
                {personaPacks.map((pack) => (
                  <option key={pack.id} value={pack.id}>
                    {pack.label}{pack.source === 'fixture' ? ' (fixture)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <small>Arquétipos com pessoa exigem pack, foto (hash) e autorização explícita — fail-closed sem consentimento.</small>
          </fieldset>
          {personaPackId ? (
            <fieldset data-testid="likeness-consent-form" className="cms-likeness-consent">
              <legend>Consentimento de likeness</legend>
              <p className="cms-visual-consent-note">
                <Icon name="lock" size={12} /> Apenas o SHA-256 da foto e a referência de consentimento são enviados. A imagem não é versionada nem reenviada.
              </p>
              <label>
                <span>Foto autorizada (calcula photoSha256)</span>
                <input
                  aria-label="Foto autorizada para likeness"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={likenessHashBusy}
                  onChange={(event) => {
                    void onLikenessPhotoSelected(event.target.files?.[0] ?? null);
                    event.target.value = '';
                  }}
                />
              </label>
              <label>
                <span>photoSha256</span>
                <input
                  className="al-input"
                  aria-label="photoSha256"
                  value={photoSha256}
                  maxLength={64}
                  spellCheck={false}
                  placeholder="64 caracteres hex (SHA-256 da foto)"
                  onChange={(event) => setPhotoSha256(event.target.value.trim().toLowerCase())}
                />
              </label>
              <label>
                <span>consentReference</span>
                <input
                  className="al-input"
                  aria-label="consentReference"
                  value={consentReference}
                  maxLength={500}
                  placeholder="Referência do termo/autorização (mín. 8 caracteres)"
                  onChange={(event) => setConsentReference(event.target.value)}
                />
              </label>
              <small>
                {requiresPersonaConsent
                  ? (likenessConsentReady
                    ? 'Consentimento completo — personas e likeness_authorizations serão enviados ao runner.'
                    : 'Obrigatório para arquétipos com pessoa (ex.: person_authority). Sem estes campos a geração fica bloqueada.')
                  : 'Preencha se for usar arquétipos com pessoa. Sem consentimento o servidor recusa com fail-closed.'}
                {likenessHashBusy ? ' Calculando hash…' : ''}
              </small>
            </fieldset>
          ) : null}
          <label><span>Raiz de saída</span><input className="al-input" value={outputRoot} readOnly aria-label="Raiz de saída" /></label>
          <div role="status" aria-live="polite" className="cms-catalog-status">
            {catalogBusy ? 'Carregando catálogo criativo...' : catalog
              ? `Catálogo ${catalog.catalogHash.slice(0, 12)} · factory ${catalog.factoryVersion} · ${catalog.packs.length} extensão(ões)`
              : 'Catálogo criativo indisponível.'}
            {!catalogBusy && !catalog ? <Button type="button" variant="outline" onClick={() => setCatalogRevision((value) => value + 1)}>Tentar novamente</Button> : null}
          </div>
          <div
            role="status"
            aria-live="polite"
            className={`cms-doctor-status ${doctorBlocksGenerate ? 'is-blocked' : 'is-ready'}`}
            data-testid="creative-factory-doctor"
          >
            {doctorBusy ? 'Diagnosticando dependências (doctor completo)...' : doctor
              ? doctorBlocksGenerate
                ? `Doctor bloqueado (${doctorBlockers.length} item(ns)). Corrija antes de gerar.`
                : 'Doctor completo: ambiente pronto (Python, ImageMagick, Codex).'
              : 'Doctor da Creative Factory indisponível.'}
            {!doctorBusy ? (
              <Button type="button" variant="outline" onClick={() => setDoctorRevision((value) => value + 1)}>
                Reverificar doctor
              </Button>
            ) : null}
            {!doctorBusy && doctorBlockers.length > 0 ? (
              <ul className="cms-doctor-blockers" data-testid="creative-factory-doctor-blockers">
                {doctorBlockers.map((check) => (
                  <li key={check.id}>
                    <strong>{check.label}</strong>
                    <span>{check.detail}</span>
                    {check.action ? <em>{check.action}</em> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <fieldset><legend>Formatos</legend><div>{(['feed', 'story', 'square'] as const).map((format) => <label key={format}><input type="checkbox" checked={formats.includes(format)} onChange={() => toggleFormat(format)} /> <span>{format}</span></label>)}</div></fieldset>
          <fieldset data-testid="creative-factory-output-mode">
            <legend>Modo de peça</legend>
            <p className="cms-field-hint">
              Imagem única é o padrão. Carrossel emite mode:carousel + slides[] (3–10) no campaign.yaml consumível pelo motor.
            </p>
            <div>
              <label>
                <input
                  type="radio"
                  name="creative-factory-output-mode"
                  checked={outputMode === 'single'}
                  onChange={() => selectOutputMode('single')}
                  data-testid="creative-factory-mode-single"
                />
                {' '}
                <span>Imagem única (default)</span>
              </label>
              <label>
                <input
                  type="radio"
                  name="creative-factory-output-mode"
                  checked={outputMode === 'carousel'}
                  onChange={() => selectOutputMode('carousel')}
                  data-testid="creative-factory-mode-carousel"
                />
                {' '}
                <span>Carrossel (3–10 slides)</span>
              </label>
            </div>
            {outputMode === 'carousel' ? (
              <>
                <label>
                  <span>Quantidade de slides</span>
                  <input
                    className="al-input"
                    type="number"
                    min={CAROUSEL_SLIDE_MIN}
                    max={CAROUSEL_SLIDE_MAX}
                    step={1}
                    value={slideCount}
                    aria-label="Quantidade de slides do carrossel"
                    data-testid="creative-factory-slide-count"
                    onChange={(event) => changeSlideCount(Number(event.target.value))}
                  />
                </label>
                <small>
                  O motor de carrossel usa formatos feed/square (story é filtrado no adapter).
                  Primeiro slide = hook, último = CTA.
                </small>
              </>
            ) : null}
          </fieldset>
          <fieldset><legend>Arquétipos do catálogo</legend><div>{archetypeOptions.map((archetype) => {
            const blocked = archetype.needsPersona && !personaPackId;
            return <label key={archetype.id} title={blocked ? archetype.blockedReason : `${archetype.packId}@${archetype.packVersion}`}><input type="checkbox" disabled={blocked} checked={archetypes.includes(archetype.id)} onChange={() => toggleArchetype(archetype)} /> <span>{archetype.label} <small>{archetype.packId}@{archetype.packVersion}{blocked ? ' · requer autorização' : ''}</small></span></label>;
          })}{!catalogBusy && archetypeOptions.length === 0 ? <p>Nenhum arquétipo disponível. Valide os packs pelo CLI e recarregue.</p> : null}</div></fieldset>
          <fieldset data-testid="creative-factory-mechanisms">
            <legend>Mecanismos do catálogo</legend>
            <p className="cms-field-hint">
              Selecione mecanismos para rotacionar nos finalistas. Sem seleção, o servidor usa o pool completo do catálogo (não o index%6 legado).
            </p>
            <div>
              {mechanismOptions.map((mechanism) => (
                <label key={mechanism.id} title={`${mechanism.packId}@${mechanism.packVersion}`}>
                  <input
                    type="checkbox"
                    checked={mechanisms.includes(mechanism.id)}
                    onChange={() => toggleMechanism(mechanism)}
                    data-testid={`creative-factory-mechanism-${mechanism.id}`}
                  />
                  {' '}
                  <span>
                    {mechanism.label}
                    {' '}
                    <small>{mechanism.id}</small>
                  </span>
                </label>
              ))}
              {!catalogBusy && mechanismOptions.length === 0 ? (
                <p>Nenhum mecanismo no catálogo. O servidor usará o pool legado de fallback.</p>
              ) : null}
            </div>
          </fieldset>
          {(needsUgcFields || needsDidacticFields || props.plan.finalists.length > 0) ? (
            <fieldset data-testid="creative-factory-species-fields">
              <legend>Campos ricos por espécie (opcional)</legend>
              <p className="cms-field-hint">
                Preencha só o que a espécie exige (UGC → native_text; Didático → compare; chat/tweet quando aplicável). Vazio = defaults seguros no adapter.
              </p>
              {props.plan.finalists.map((finalist) => {
                const species = speciesByFinalist[finalist.id] ?? {};
                return (
                  <div key={finalist.id} className="cms-species-finalist" data-testid={`creative-factory-species-${finalist.id}`}>
                    <strong>{finalist.hook}</strong>
                    <label>
                      <span>Mecanismo deste finalista (opcional)</span>
                      <select
                        className="al-input"
                        aria-label={`Mecanismo de ${finalist.hook}`}
                        value={species.visual_mechanism_id ?? ''}
                        onChange={(event) => patchSpecies(finalist.id, {
                          visual_mechanism_id: event.target.value || undefined,
                        })}
                      >
                        <option value="">Rotacionar do pool selecionado</option>
                        {mechanismOptions.map((mechanism) => (
                          <option key={mechanism.id} value={mechanism.id}>{mechanism.label}</option>
                        ))}
                      </select>
                    </label>
                    {needsUgcFields ? (
                      <label>
                        <span>native_text (UGC)</span>
                        <input
                          className="al-input"
                          aria-label={`native_text de ${finalist.hook}`}
                          value={species.native_text ?? ''}
                          maxLength={500}
                          placeholder="Texto nativo do story"
                          onChange={(event) => patchSpecies(finalist.id, { native_text: event.target.value })}
                        />
                      </label>
                    ) : null}
                    {needsDidacticFields ? (
                      <>
                        <label>
                          <span>compare title_left</span>
                          <input
                            className="al-input"
                            aria-label={`compare title_left de ${finalist.hook}`}
                            value={species.compare_title_left ?? ''}
                            maxLength={120}
                            onChange={(event) => patchSpecies(finalist.id, { compare_title_left: event.target.value })}
                          />
                        </label>
                        <label>
                          <span>compare title_right</span>
                          <input
                            className="al-input"
                            aria-label={`compare title_right de ${finalist.hook}`}
                            value={species.compare_title_right ?? ''}
                            maxLength={120}
                            onChange={(event) => patchSpecies(finalist.id, { compare_title_right: event.target.value })}
                          />
                        </label>
                        <label>
                          <span>compare left (1 linha por item)</span>
                          <textarea
                            className="al-input"
                            aria-label={`compare left de ${finalist.hook}`}
                            value={species.compare_left ?? ''}
                            rows={2}
                            onChange={(event) => patchSpecies(finalist.id, { compare_left: event.target.value })}
                          />
                        </label>
                        <label>
                          <span>compare right (1 linha por item)</span>
                          <textarea
                            className="al-input"
                            aria-label={`compare right de ${finalist.hook}`}
                            value={species.compare_right ?? ''}
                            rows={2}
                            onChange={(event) => patchSpecies(finalist.id, { compare_right: event.target.value })}
                          />
                        </label>
                      </>
                    ) : null}
                    <label>
                      <span>chat (opcional)</span>
                      <input
                        className="al-input"
                        aria-label={`chat de ${finalist.hook}`}
                        value={species.chat_text ?? ''}
                        maxLength={500}
                        placeholder="Mensagem de chat"
                        onChange={(event) => patchSpecies(finalist.id, { chat_text: event.target.value })}
                      />
                    </label>
                    <label>
                      <span>tweet (opcional)</span>
                      <input
                        className="al-input"
                        aria-label={`tweet de ${finalist.hook}`}
                        value={species.tweet_text ?? ''}
                        maxLength={280}
                        placeholder="Texto do tweet"
                        onChange={(event) => patchSpecies(finalist.id, { tweet_text: event.target.value })}
                      />
                    </label>
                  </div>
                );
              })}
            </fieldset>
          ) : null}
          <label><span>Variações por arquétipo</span><select className="al-input" value={variants} onChange={(event) => setVariants(Number(event.target.value))}><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option></select></label>
          <label><span>CTA</span><input className="al-input" value={cta} maxLength={80} onChange={(event) => setCta(event.target.value)} /></label>
          <label><span>Descrição do link</span><input className="al-input" value={linkDescription} maxLength={180} onChange={(event) => setLinkDescription(event.target.value)} placeholder="Opcional" /></label>
        </div>
        {builderOpen ? (
          <section className="cms-brand-pack-builder" aria-label="Criar Brand Pack">
            <div className="cms-brand-pack-builder__heading">
              <div><span className="cms-kicker">Identidade do projeto</span><h3>Criar Brand Pack</h3></div>
              <span className={`cms-verification is-${designArtifact ? 'confirmed' : 'missing'}`}>{designArtifact ? 'DESIGN.md confirmado' : 'DESIGN.md ausente'}</span>
            </div>
            <div className="cms-brand-pack-builder__fields">
              <label><span>Nome da marca</span><input className="al-input" value={brandName} onChange={(event) => { setBrandName(event.target.value); setBrandPreview(null); }} placeholder="Usar nome do DESIGN.md" /></label>
              <label><span>Logo (opcional)</span><input aria-label="Logo da marca" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { setLogoFile(event.target.files?.[0] ?? null); setBrandPreview(null); }} /></label>
            </div>
            <label className="cms-brand-pack-rights"><input type="checkbox" checked={rightsAccepted} onChange={(event) => { setRightsAccepted(event.target.checked); setBrandPreview(null); }} /><span>Confirmo que tenho direito de usar estes ativos neste projeto. O pack não será redistribuível.</span></label>
            {brandPreview ? (
              <div className="cms-brand-pack-preview" aria-label="Prévia do Brand Pack">
                <div><strong>{brandPreview.summary.displayName}</strong><small>{brandPreview.summary.assetCount} fonte(s) e ativo(s) · não redistribuível</small></div>
                <div className="cms-brand-pack-swatches">{Object.entries(brandPreview.summary.palette).map(([role, color]) => <span key={role} title={`${role}: ${color}`} style={{ backgroundColor: color }}><span className="sr-only">{role}: {color}</span></span>)}</div>
                <dl><div><dt>Títulos</dt><dd>{brandPreview.summary.typography.heading}</dd></div><div><dt>Corpo</dt><dd>{brandPreview.summary.typography.body}</dd></div></dl>
              </div>
            ) : null}
            <div className="cms-factory-actions">
              <Button type="button" variant="outline" onClick={() => void previewProjectBrandPack()} disabled={builderBusy || !designArtifact || !rightsAccepted}><Icon name="eye" size={13} /> {builderBusy ? 'Validando...' : 'Revisar identidade'}</Button>
              {brandPreview ? <Button type="button" onClick={() => void saveProjectBrandPack()} disabled={builderBusy}><Icon name="check" size={13} /> Salvar e ativar</Button> : null}
            </div>
          </section>
        ) : null}
        {steps.length > 0 ? <div className="cms-factory-progress">{steps.map((step) => <span key={step.id} className={`is-${step.status}`}><Icon name={step.status === 'done' ? 'check' : 'refresh'} size={13} /> {step.label}</span>)}</div> : null}
        {error ? <div className="cms-inline-error">{error}</div> : null}
        <div className="cms-factory-actions">
          {factory?.status === 'failed' ? (
            <Button onClick={() => void retry()} disabled={busy || doctorBlocksGenerate}>
              <Icon name="refresh" size={13} /> Tentar novamente
            </Button>
          ) : (
            <Button
              onClick={() => void generate()}
              disabled={generateDisabled}
              title={generateBlockReason ?? undefined}
              data-testid="creative-factory-generate"
              aria-describedby={generateBlockReason ? 'creative-factory-generate-reason' : undefined}
            >
              <Icon name="spark" size={13} /> {busy ? 'Gerando...' : 'Gerar lote real'}
            </Button>
          )}
          {busy && factory?.jobId ? <Button variant="outline" onClick={() => void cancel()}>Cancelar</Button> : null}
        </div>
        {generateBlockReason && !busy ? (
          <p
            id="creative-factory-generate-reason"
            role="status"
            className="cms-factory-gate-reason"
            data-testid="creative-factory-generate-reason"
          >
            {generateBlockReason}
          </p>
        ) : null}
      </section>
    );
  }

  return (
    <section className="cms-campaign-stage">
      <div className="cms-stage-intro"><span className="cms-kicker">Revisão humana</span><h2>{factory.manifest.items.length} criativos gerados</h2><p>Pack: <strong>{factory.brandPackId}</strong>. Itens sinalizados pelo gate ficam bloqueados; selecione apenas o que deve entrar no pacote final.</p></div>
      <div className="cms-factory-grid">
        {factory.manifest.items.map((item) => {
          const ready = item.status === 'ready';
          const primary = item.assets[0]!;
          return <article key={item.id} className={`cms-factory-card ${ready ? '' : 'is-flagged'} ${selected.has(item.id) ? 'is-selected' : ''}`}>
            <div className="cms-factory-media" style={{ aspectRatio: `${primary.width}/${primary.height}` }}><img src={creativeAssetUrl(factory.manifest!.batchId, primary.id)} alt={item.headline} /></div>
            <div className="cms-factory-card-body"><div><span>{item.archetype.replaceAll('_', ' ')}</span><strong>{ready ? 'Gate aprovado' : 'Revisão necessária'}</strong></div><h3>{item.headline}</h3><p>{item.caption}</p><dl><div><dt>CTA</dt><dd>{item.cta}</dd></div><div><dt>Link</dt><dd>{item.linkDescription}</dd></div></dl><small>{item.assets.map((asset) => `${asset.format} ${asset.width}×${asset.height}`).join(' · ')}</small><label className="cms-factory-select"><input type="checkbox" disabled={!ready || factory.status === 'approved'} checked={selected.has(item.id)} onChange={() => toggleItem(item.id)} /><span>{selected.has(item.id) ? 'Selecionado' : 'Aprovar para o pacote'}</span></label></div>
          </article>;
        })}
      </div>
      {error ? <div className="cms-inline-error">{error}</div> : null}
      <div className="cms-factory-actions"><Button onClick={() => void promote()} disabled={busy || selected.size === 0 || factory.status === 'approved'}><Icon name="check" size={13} /> {factory.status === 'approved' ? 'Pacote aprovado' : `Promover ${selected.size} selecionado(s)`}</Button>{factory.status === 'review' ? <Button variant="outline" onClick={() => void generate()} disabled={busy}><Icon name="refresh" size={13} /> Gerar nova versão</Button> : null}</div>
    </section>
  );
}
