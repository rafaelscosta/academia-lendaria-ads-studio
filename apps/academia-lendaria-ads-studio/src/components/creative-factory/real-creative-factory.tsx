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
  saveBrandPack,
  type BrandPackBuildInput,
  type BrandPackPreviewResponse,
  type CreativePromotionResponse,
  type CreativePackOption,
} from '@/lib/creative-factory-runtime';
import {
  cancelSkillRun,
  observeSkillRun,
  retrySkillRun,
  startSkillRun,
  type SkillRunStepView,
} from '@/lib/skill-runtime';

const ARCHETYPES = [
  ['dark_editorial', 'Editorial escuro'],
  ['light_clean', 'Clean claro'],
  ['person_authority', 'Autoridade'],
  ['mockup_product', 'Mockup'],
  ['ugc_native', 'UGC nativo'],
  ['didactic_compare', 'Comparativo'],
] as const;

type CreativeArchetype = (typeof ARCHETYPES)[number][0];
type CreativeFormat = 'feed' | 'story' | 'square';
type PersistedFactorySelection = { brandPackId?: string; brandPackPath?: string; personaPackId?: string; outputRoot?: string };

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
  const [formats, setFormats] = useState<CreativeFormat[]>(['feed', 'story']);
  const [archetypes, setArchetypes] = useState<CreativeArchetype[]>(['dark_editorial', 'didactic_compare']);
  const [variants, setVariants] = useState(1);
  const persistedSelection = (props.plan.creativeFactorySelection ?? props.plan.creativeFactory ?? {}) as PersistedFactorySelection;
  const [brandPackId, setBrandPackId] = useState(persistedSelection.brandPackId ?? '');
  const [brandPackPath, setBrandPackPath] = useState(persistedSelection.brandPackPath ?? '');
  const [personaPackId, setPersonaPackId] = useState(persistedSelection.personaPackId ?? '');
  const [brandPacks, setBrandPacks] = useState<CreativePackOption[]>([]);
  const [personaPacks, setPersonaPacks] = useState<CreativePackOption[]>([]);
  const [outputRoot] = useState(persistedSelection.outputRoot ?? 'criativos/factory');
  const [cta, setCta] = useState('Saiba mais');
  const [linkDescription, setLinkDescription] = useState('');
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

  useEffect(() => {
    factoryRef.current = factory;
    onSaveRef.current = props.onSave;
  }, [factory, props.onSave]);

  useEffect(() => {
    let active = true;
    Promise.all([listCreativePacks('brand', props.projectId), listCreativePacks('persona', props.projectId)])
      .then(([brands, personas]) => {
        if (!active) return;
        setBrandPacks(brands);
        setPersonaPacks(personas);
        const persisted = brands.find((pack) => pack.id === persistedSelection.brandPackId);
        if (persisted?.path) setBrandPackPath(persisted.path);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : 'Não foi possível listar os packs.');
      });
    return () => { active = false; };
  }, [props.projectId, persistedSelection.brandPackId]);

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

  function selectBrandPack(id: string) {
    const selectedPack = brandPacks.find((pack) => pack.id === id);
    setBrandPackId(id);
    setBrandPackPath(selectedPack?.path ?? '');
    if (id) props.onSave({ creativeFactorySelection: {
      brandPackId: id,
      brandPackPath: selectedPack?.path,
      personaPackId: personaPackId || undefined,
      outputRoot,
    } });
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
        brandPackId: option.id,
        brandPackPath: option.path,
        personaPackId: personaPackId || undefined,
        outputRoot,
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

  function toggleArchetype(archetype: CreativeArchetype) {
    setArchetypes((current) => current.includes(archetype) ? current.filter((item) => item !== archetype) : [...current, archetype]);
  }

  async function generate() {
    const requiresPersonaPack = archetypes.some((archetype) => archetype === 'person_authority' || archetype === 'ugc_native');
    if (!brandPackId || (requiresPersonaPack && !personaPackId) || formats.length === 0 || archetypes.length === 0 || props.plan.finalists.length < 2 || !cta.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const contract = makeCreativeFactoryContract({
        schema_version: '1.0.0',
        brand_pack: { id: brandPackId, ...(brandPackPath ? { path: brandPackPath } : {}) },
        ...(personaPackId ? { persona_pack: { id: personaPackId } } : {}),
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
            personas: [],
            likeness_authorizations: [],
            cta: cta.trim(),
            ...(linkDescription.trim() ? { link_description: linkDescription.trim() } : {}),
            finalists: props.plan.finalists,
          },
        },
        operatorInput: 'Gere as peças visuais e legendas dos finalistas curados. Não publique na Meta.',
      });
      props.onSave({ creativeFactory: {
        jobId: started.jobId, status: 'queued', selectedItemIds: [], brandPackId,
        brandPackPath: brandPackPath || undefined, personaPackId: personaPackId || undefined, outputRoot,
      }, creativeFactorySelection: {
        brandPackId,
        brandPackPath: brandPackPath || undefined,
        personaPackId: personaPackId || undefined,
        outputRoot,
      } });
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
          <fieldset><legend>Persona (opcional)</legend><label><span>Persona pack</span><select className="al-input" aria-label="Persona pack" value={personaPackId} onChange={(event) => setPersonaPackId(event.target.value)}><option value="">Nenhum — sem likeness</option>{personaPacks.map((pack) => <option key={pack.id} value={pack.id}>{pack.label}{pack.source === 'fixture' ? ' (fixture)' : ''}</option>)}</select></label><small>Arquétipos com pessoa exigem pack, foto e autorização explícita.</small></fieldset>
          <label><span>Raiz de saída</span><input className="al-input" value={outputRoot} readOnly aria-label="Raiz de saída" /></label>
          <fieldset><legend>Formatos</legend><div>{(['feed', 'story', 'square'] as const).map((format) => <label key={format}><input type="checkbox" checked={formats.includes(format)} onChange={() => toggleFormat(format)} /> <span>{format}</span></label>)}</div></fieldset>
          <fieldset><legend>Arquétipos</legend><div>{ARCHETYPES.map(([id, label]) => {
            const requiresAuthorization = id === 'person_authority' || id === 'ugc_native';
            return <label key={id} title={requiresAuthorization ? 'Disponível via CLI com pack de persona e autorização verificável.' : undefined}><input type="checkbox" disabled={requiresAuthorization} checked={archetypes.includes(id)} onChange={() => toggleArchetype(id)} /> <span>{label}{requiresAuthorization ? ' (requer autorização)' : ''}</span></label>;
          })}</div></fieldset>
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
          {factory?.status === 'failed' ? <Button onClick={() => void retry()} disabled={busy}><Icon name="refresh" size={13} /> Tentar novamente</Button> : <Button onClick={() => void generate()} disabled={busy || !brandPackId || (archetypes.some((archetype) => archetype === 'person_authority' || archetype === 'ugc_native') && !personaPackId) || formats.length === 0 || archetypes.length === 0 || props.plan.finalists.length < 2 || !cta.trim()} title={!brandPackId ? 'Selecione um brand pack externo.' : props.plan.finalists.length < 2 ? 'Selecione ao menos dois finalistas na curadoria.' : undefined}><Icon name="spark" size={13} /> {busy ? 'Gerando...' : 'Gerar lote real'}</Button>}
          {busy && factory?.jobId ? <Button variant="outline" onClick={() => void cancel()}>Cancelar</Button> : null}
        </div>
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
