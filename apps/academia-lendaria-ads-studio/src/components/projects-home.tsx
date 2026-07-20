import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Button, Icon } from '@/lib/lendaria-ds';
import { useProjectStore } from '@/stores/project-store';
import { useSpokeStore } from '@/stores/spoke-store';
import {
  DEMO_AUTH_ENABLED,
  DEMO_MODE_LIMITATION,
  getDemoModeLimitationBannerText,
  signOutDemo,
} from '@/lib/demo-mode';
import { supabase } from '@/lib/supabase';
import { useProjectWorkspaceActions } from '@/components/project-hydration-boundary';
import type { MarketingProject } from '@/lib/project-domain';
import { slugifyProjectName } from '@/lib/project-domain';
import { ProjectProvisioningClientError } from '@/lib/project-provisioning';

interface IntakeSource {
  slug: string;
  root: string;
}

/** STORY-23.W3.1 — snapshot da pasta de projetos efetiva + candidatos em disco. */
interface ProjectsRootCandidate {
  slug: string;
  path: string;
  label: string;
}

interface ProjectsRootSnapshot {
  projectsRoot: string;
  absolutePath: string;
  source: 'option' | 'env' | 'preference' | 'default';
  exists: boolean;
  writable: boolean;
  candidates: ProjectsRootCandidate[];
  restartRequired?: boolean;
  savedPath?: string | null;
}

interface IntakePreviewFile {
  path: string;
  artifactType: string;
  format: string;
  hash: string;
  sizeBytes: number;
  conflict: 'new' | 'unchanged' | 'conflict';
  existingHash: string | null;
}

interface IntakeSkippedFile {
  path: string;
  reason: 'allowlist-violation' | 'symlink-rejected' | 'secret-rejected' | string;
  message: string;
}

interface IntakePreview {
  projectId: string;
  projectSlug: string;
  manifest: {
    hash: string;
    sourcePath: string;
    fileCount: number;
    allowlist: string[];
    allowlistVersion: string;
  };
  files: IntakePreviewFile[];
  conflicts: Array<{ path: string; existingHash: string; incomingHash: string }>;
  /** Soft-skipped files (docx/symlink/secret) — STORY-23.W3.2 */
  skipped?: IntakeSkippedFile[];
}

interface IntakeConfirmation {
  manifestHash: string;
  imported: number;
  unchanged: number;
  binding?: IntakeBinding;
}

/** STORY-23.W3.3 — vínculo pasta↔projeto persistido. */
interface IntakeBinding {
  projectId: string;
  projectSlug: string;
  sourceFolderSlug: string | null;
  sourcePath: string | null;
  boundAt: string | null;
}

interface IntakeRescanResult {
  projectId: string;
  projectSlug: string;
  binding: IntakeBinding;
  preview: IntakePreview;
  summary: {
    newCount: number;
    changedCount: number;
    unchangedCount: number;
    skippedCount: number;
  };
}

type IntakeRetry = 'sources' | 'preview' | 'confirm' | 'rescan';

class ProjectIntakeRequestError extends Error {
  readonly code: string | null;

  constructor(code: string | null, message: string) {
    super(message);
    this.name = 'ProjectIntakeRequestError';
    this.code = code;
  }
}

async function readProjectIntakeError(response: Response): Promise<ProjectIntakeRequestError> {
  const payload = (await response.json().catch(() => ({}))) as { code?: string; message?: string };
  return new ProjectIntakeRequestError(
    payload.code ?? null,
    payload.message ?? `Intake respondeu ${response.status}.`,
  );
}

function studentFacingImportError(message: string): string {
  if (/segredo|\.env|secret/i.test(message)) {
    return 'Essa pasta contém um arquivo privado e não pode ser importada. Remova esse arquivo da seleção e tente novamente.';
  }
  if (/conflito|conflict|hash|manifest/i.test(message)) {
    return 'Os materiais mudaram durante a revisão. Revise a pasta novamente antes de continuar.';
  }
  return 'Não foi possível ler esses materiais agora. Confira se a pasta continua disponível e tente novamente.';
}

function sourceName(source: IntakeSource): string {
  return source.slug.split('-').filter(Boolean).map((word) => `${word[0]?.toUpperCase() ?? ''}${word.slice(1)}`).join(' ');
}

async function fetchProjectIntakeSources(): Promise<IntakeSource[]> {
  const response = await fetch('/api/local/project-intake/sources');
  if (!response.ok) throw await readProjectIntakeError(response);
  return (await response.json()) as IntakeSource[];
}

async function fetchProjectsRootSnapshot(): Promise<ProjectsRootSnapshot> {
  const response = await fetch('/api/local/projects-root/candidates', { cache: 'no-store' });
  if (!response.ok) throw await readProjectIntakeError(response);
  return (await response.json()) as ProjectsRootSnapshot;
}

async function saveProjectsRootPreference(projectsRoot: string | null): Promise<ProjectsRootSnapshot> {
  const response = await fetch('/api/local/projects-root', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ projectsRoot }),
  });
  if (!response.ok) throw await readProjectIntakeError(response);
  return (await response.json()) as ProjectsRootSnapshot;
}

function sourceLabel(source: ProjectsRootSnapshot['source']): string {
  if (source === 'env') return 'variável PROJECTS_ROOT';
  if (source === 'preference') return 'preferência local';
  if (source === 'option') return 'configuração do runtime';
  return 'padrão do repositório';
}

async function fetchProjectIntakePreview(input: { projectId: string; sourceSlug: string }): Promise<IntakePreview> {
  const response = await fetch('/api/local/project-intake/preview', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await readProjectIntakeError(response);
  return (await response.json()) as IntakePreview;
}

async function confirmProjectIntake(input: {
  projectId: string;
  sourceSlug: string;
  expectedManifestHash: string;
}): Promise<IntakeConfirmation> {
  const response = await fetch('/api/local/project-intake/confirm', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await readProjectIntakeError(response);
  return (await response.json()) as IntakeConfirmation;
}

async function fetchProjectIntakeBinding(projectId: string): Promise<IntakeBinding> {
  const response = await fetch(`/api/local/project-intake/binding/${encodeURIComponent(projectId)}`, {
    cache: 'no-store',
  });
  if (!response.ok) throw await readProjectIntakeError(response);
  return (await response.json()) as IntakeBinding;
}

async function rescanProjectIntake(projectId: string): Promise<IntakeRescanResult> {
  const response = await fetch('/api/local/project-intake/rescan', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ projectId }),
  });
  if (!response.ok) throw await readProjectIntakeError(response);
  return (await response.json()) as IntakeRescanResult;
}

export function ProjectsHome() {
  const navigate = useNavigate();
  const projects = useProjectStore((state) => state.projects);
  const createDemoProject = useProjectStore((state) => state.createProject);
  const setActiveProject = useProjectStore((state) => state.setActiveProject);
  const {
    createProject: createPersistentProject,
    archiveProject: archivePersistentProject,
  } = useProjectWorkspaceActions();
  const activeSpokeId = useSpokeStore((state) => state.activeSpokeId);
  const resetSpokes = useSpokeStore((state) => state.reset);
  const [creating, setCreating] = useState(false);
  const [showingIntake, setShowingIntake] = useState(false);
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [intakeProjectId, setIntakeProjectId] = useState('');
  const [intakeSourceSlug, setIntakeSourceSlug] = useState('');
  const [intakeSources, setIntakeSources] = useState<IntakeSource[]>([]);
  const [intakePreview, setIntakePreview] = useState<IntakePreview | null>(null);
  const [intakeBinding, setIntakeBinding] = useState<IntakeBinding | null>(null);
  const [intakeRescanSummary, setIntakeRescanSummary] = useState<IntakeRescanResult['summary'] | null>(null);
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [confirmingIntake, setConfirmingIntake] = useState(false);
  const [rescanning, setRescanning] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [intakeRetry, setIntakeRetry] = useState<IntakeRetry>('sources');
  const [intakeSuccess, setIntakeSuccess] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  /** Confirmação explícita de adoção de pasta existente (23.W3.2 / audit 1.6). */
  const [pendingAdopt, setPendingAdopt] = useState<{ name: string; slug: string; path?: string } | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<MarketingProject | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [projectsRootInfo, setProjectsRootInfo] = useState<ProjectsRootSnapshot | null>(null);
  const [projectsRootDraft, setProjectsRootDraft] = useState('');
  const [projectsRootLoading, setProjectsRootLoading] = useState(false);
  const [projectsRootSaving, setProjectsRootSaving] = useState(false);
  const [projectsRootMessage, setProjectsRootMessage] = useState<string | null>(null);
  const [projectsRootError, setProjectsRootError] = useState<string | null>(null);
  const [showingRootConfig, setShowingRootConfig] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const archiveDialogRef = useRef<HTMLElement>(null);
  const archiveTriggerRef = useRef<HTMLButtonElement | null>(null);
  const pageContentRef = useRef<HTMLDivElement>(null);
  const archivingRef = useRef(archiving);
  const visibleProjects = projects.filter((project) => !activeSpokeId || project.workspaceId === activeSpokeId);
  const scannedPath = projectsRootInfo?.absolutePath ?? null;
  const diskCandidates = projectsRootInfo?.candidates ?? [];

  useEffect(() => {
    archivingRef.current = archiving;
  }, [archiving]);

  async function loadProjectsRootInfo() {
    if (DEMO_AUTH_ENABLED) return;
    setProjectsRootLoading(true);
    setProjectsRootError(null);
    try {
      const snapshot = await fetchProjectsRootSnapshot();
      setProjectsRootInfo(snapshot);
      setProjectsRootDraft(snapshot.absolutePath);
    } catch (error) {
      setProjectsRootError(error instanceof Error ? error.message : 'Não foi possível ler a pasta de projetos.');
    } finally {
      setProjectsRootLoading(false);
    }
  }

  useEffect(() => {
    if (DEMO_AUTH_ENABLED) return;
    let active = true;
    void (async () => {
      setProjectsRootLoading(true);
      try {
        const snapshot = await fetchProjectsRootSnapshot();
        if (!active) return;
        setProjectsRootInfo(snapshot);
        setProjectsRootDraft(snapshot.absolutePath);
      } catch {
        if (active) setProjectsRootInfo(null);
      } finally {
        if (active) setProjectsRootLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!visibleProjects.some((project) => project.id === intakeProjectId)) {
      setIntakeProjectId(visibleProjects[0]?.id ?? '');
    }
  }, [intakeProjectId, visibleProjects]);

  useEffect(() => {
    if (!archiveTarget) return undefined;
    const pageContent = pageContentRef.current;
    pageContent?.setAttribute('inert', '');
    const focusableSelector = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !archivingRef.current) {
        setArchiveTarget(null);
        setArchiveError(null);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(archiveDialogRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? []);
      if (focusable.length === 0) {
        event.preventDefault();
        archiveDialogRef.current?.focus();
        return;
      }
      const first = focusable[0]!;
      const last = focusable.at(-1)!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleDialogKeys);
    return () => {
      document.removeEventListener('keydown', handleDialogKeys);
      pageContent?.removeAttribute('inert');
      window.requestAnimationFrame(() => {
        const target = archiveTriggerRef.current;
        if (target?.isConnected) target.focus();
        else document.querySelector<HTMLElement>('[data-projects-focus-fallback]')?.focus();
      });
    };
  }, [archiveTarget]);

  async function loadIntakeSources() {
    if (DEMO_AUTH_ENABLED) return;
    setIntakeLoading(true);
    setIntakeError(null);
    setIntakeSuccess(null);
    try {
      const sources = await fetchProjectIntakeSources();
      setIntakeSources(sources);
      setIntakeSourceSlug((current) => (
        sources.some((source) => source.slug === current) ? current : sources[0]?.slug || ''
      ));
    } catch (error) {
      setIntakeRetry('sources');
      setIntakeError(studentFacingImportError(error instanceof Error ? error.message : ''));
    } finally {
      setIntakeLoading(false);
    }
  }

  useEffect(() => {
    if (!showingIntake || DEMO_AUTH_ENABLED) return;
    let active = true;
    void (async () => {
      setIntakeLoading(true);
      setIntakeError(null);
      setIntakeSuccess(null);
      try {
        const sources = await fetchProjectIntakeSources();
        if (!active) return;
        setIntakeSources(sources);
        setIntakeSourceSlug((current) => (
          sources.some((source) => source.slug === current) ? current : sources[0]?.slug || ''
        ));
      } catch (error) {
        if (active) {
          setIntakeRetry('sources');
          setIntakeError(studentFacingImportError(error instanceof Error ? error.message : ''));
        }
      } finally {
        if (active) setIntakeLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [showingIntake]);

  useEffect(() => {
    setIntakePreview(null);
    setIntakeSuccess(null);
    setIntakeRescanSummary(null);
  }, [intakeProjectId, intakeSourceSlug]);

  // STORY-23.W3.3 — carrega binding pasta↔projeto e pré-seleciona a pasta bound.
  useEffect(() => {
    if (!showingIntake || DEMO_AUTH_ENABLED || !intakeProjectId) {
      setIntakeBinding(null);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const binding = await fetchProjectIntakeBinding(intakeProjectId);
        if (!active) return;
        setIntakeBinding(binding);
        if (binding.sourceFolderSlug) {
          setIntakeSourceSlug((current) => current || binding.sourceFolderSlug || '');
        }
      } catch {
        if (active) setIntakeBinding(null);
      }
    })();
    return () => {
      active = false;
    };
  }, [showingIntake, intakeProjectId]);

  function openProject(projectId: string) {
    setActiveProject(projectId);
    navigate({ to: '/projects/$projectId/overview', params: { projectId } });
  }

  function matchingDiskCandidate(projectName: string) {
    const slug = slugifyProjectName(projectName);
    return diskCandidates.find((candidate) => candidate.slug === slug) ?? null;
  }

  async function createProjectWithOptionalAdopt(projectName: string, adoptExisting: boolean) {
    setSubmitting(true);
    setCreateError(null);
    try {
      const projectId = await createPersistentProject(projectName, adoptExisting ? { adoptExisting: true } : undefined);
      setPendingAdopt(null);
      setName('');
      setCreating(false);
      openProject(projectId);
    } catch (error) {
      if (
        !adoptExisting
        && error instanceof ProjectProvisioningClientError
        && error.code === 'root-adopt-available'
      ) {
        const slug = slugifyProjectName(projectName);
        const candidate = matchingDiskCandidate(projectName);
        setPendingAdopt({
          name: projectName,
          slug,
          path: candidate?.path,
        });
        setCreateError(null);
        return;
      }
      setCreateError(
        error instanceof ProjectProvisioningClientError && error.code === 'root-adopt-available'
          ? `Já existe a pasta "${slugifyProjectName(projectName)}". Confirme a adoção para reutilizar essa pasta.`
          : 'Não foi possível criar o projeto agora. Seus dados continuam aqui; tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function submitProject(event: React.FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !activeSpokeId || submitting) return;

    setCreateError(null);
    // Caminho demo: criação local e síncrona, sem repository (AC4).
    if (DEMO_AUTH_ENABLED) {
      openProject(createDemoProject(activeSpokeId, trimmedName));
      return;
    }

    // Se já há pasta no disco com o mesmo slug, peça confirmação explícita de adoção.
    const candidate = matchingDiskCandidate(trimmedName);
    if (candidate && !pendingAdopt) {
      setPendingAdopt({ name: trimmedName, slug: candidate.slug, path: candidate.path });
      return;
    }

    // Modo real: persiste no repository ANTES de navegar (AC1/AC5) — a tela
    // de destino já encontra o projeto no cache ao montar.
    await createProjectWithOptionalAdopt(trimmedName, Boolean(pendingAdopt));
  }

  async function confirmAdoptExisting() {
    if (!pendingAdopt || submitting) return;
    await createProjectWithOptionalAdopt(pendingAdopt.name, true);
  }

  function cancelAdoptExisting() {
    setPendingAdopt(null);
    setCreateError(null);
  }

  async function signOut() {
    if (DEMO_AUTH_ENABLED) signOutDemo();
    else await supabase.auth.signOut();
    resetSpokes();
    navigate({ to: '/' });
  }

  async function confirmArchive() {
    if (!archiveTarget || archiving) return;
    setArchiving(true);
    setArchiveError(null);
    try {
      await archivePersistentProject(archiveTarget.id);
      setArchiveTarget(null);
    } catch {
      setArchiveError('Não foi possível arquivar agora. O projeto continua disponível; tente novamente.');
    } finally {
      setArchiving(false);
    }
  }

  async function previewIntake() {
    if (!intakeProjectId || !intakeSourceSlug) return;
    setIntakeLoading(true);
    setIntakeError(null);
    setIntakeSuccess(null);
    try {
      setIntakePreview(await fetchProjectIntakePreview({ projectId: intakeProjectId, sourceSlug: intakeSourceSlug }));
    } catch (error) {
      setIntakePreview(null);
      setIntakeRetry('preview');
      setIntakeError(studentFacingImportError(error instanceof Error ? error.message : ''));
    } finally {
      setIntakeLoading(false);
    }
  }

  async function confirmIntake() {
    if (!intakePreview || !intakeProjectId || !intakeSourceSlug) return;
    setConfirmingIntake(true);
    setIntakeError(null);
    setIntakeSuccess(null);
    try {
      const result = await confirmProjectIntake({
        projectId: intakeProjectId,
        sourceSlug: intakeSourceSlug,
        expectedManifestHash: intakePreview.manifest.hash,
      });
      setIntakeSuccess(`${result.imported} material(is) adicionado(s) e ${result.unchanged} já estava(m) atualizado(s).`);
      setIntakePreview((current) => current ? { ...current, manifest: { ...current.manifest, hash: result.manifestHash } } : current);
      if (result.binding) {
        setIntakeBinding(result.binding);
      } else {
        setIntakeBinding({
          projectId: intakeProjectId,
          projectSlug: '',
          sourceFolderSlug: intakeSourceSlug,
          sourcePath: `projetos/${intakeSourceSlug}`,
          boundAt: new Date().toISOString(),
        });
      }
      setIntakeRescanSummary(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setIntakeRetry(error instanceof ProjectIntakeRequestError && error.code === 'manifest-stale' ? 'preview' : 'confirm');
      setIntakeError(studentFacingImportError(message));
    } finally {
      setConfirmingIntake(false);
    }
  }

  /** Re-scan on-demand da pasta bound — sem reescolher pasta e sem watcher (STORY-23.W3.3). */
  async function rescanBoundFolder() {
    if (!intakeProjectId) return;
    setRescanning(true);
    setIntakeError(null);
    setIntakeSuccess(null);
    try {
      const result = await rescanProjectIntake(intakeProjectId);
      setIntakeBinding(result.binding);
      setIntakePreview(result.preview);
      setIntakeRescanSummary(result.summary);
      if (result.binding.sourceFolderSlug) {
        setIntakeSourceSlug(result.binding.sourceFolderSlug);
      }
      const { newCount, changedCount, unchangedCount } = result.summary;
      if (newCount === 0 && changedCount === 0) {
        setIntakeSuccess(
          unchangedCount > 0
            ? `Nenhum material novo ou alterado. ${unchangedCount} já está(ão) atualizado(s).`
            : 'Nenhum material encontrado na pasta vinculada.',
        );
      } else {
        setIntakeSuccess(null);
      }
    } catch (error) {
      setIntakePreview(null);
      setIntakeRescanSummary(null);
      setIntakeRetry('rescan');
      const message = error instanceof Error ? error.message : '';
      if (error instanceof ProjectIntakeRequestError && error.code === 'binding-missing') {
        setIntakeError('Este projeto ainda não tem pasta vinculada. Escolha uma pasta e adicione os materiais primeiro.');
      } else {
        setIntakeError(studentFacingImportError(message));
      }
    } finally {
      setRescanning(false);
    }
  }

  function retryIntake() {
    if (intakeRetry === 'confirm') return void confirmIntake();
    if (intakeRetry === 'preview') return void previewIntake();
    if (intakeRetry === 'rescan') return void rescanBoundFolder();
    return void loadIntakeSources();
  }

  async function submitProjectsRoot(event: React.FormEvent) {
    event.preventDefault();
    if (projectsRootSaving || DEMO_AUTH_ENABLED) return;
    const trimmed = projectsRootDraft.trim();
    setProjectsRootSaving(true);
    setProjectsRootError(null);
    setProjectsRootMessage(null);
    try {
      const result = await saveProjectsRootPreference(trimmed || null);
      setProjectsRootMessage(
        result.restartRequired
          ? `Pasta salva${result.savedPath ? ` (${result.savedPath})` : ''}. Reinicie o Marketing Studio para aplicar.`
          : 'Pasta de projetos atualizada.',
      );
      await loadProjectsRootInfo();
    } catch (error) {
      setProjectsRootError(error instanceof Error ? error.message : 'Não foi possível salvar a pasta de projetos.');
    } finally {
      setProjectsRootSaving(false);
    }
  }

  return (
    <div className="cms-projects-page">
      <div ref={pageContentRef} className="cms-projects-page__content">
      <header className="asx-topbar cms-topbar">
        <div className="asx-brand">
          <span className="asx-wordmark">Lendár<em>[IA]</em></span>
          <span className="asx-brand__rule" />
          <span className="asx-brand__product">Marketing Studio</span>
        </div>
        <button className="asx-iconbtn" type="button" onClick={signOut} title="Sair" aria-label="Sair">
          <Icon name="log-out" size={16} />
        </button>
      </header>

      <main className="cms-projects-main">
        {DEMO_AUTH_ENABLED ? (
          <div
            className="cms-simulation-banner"
            role="status"
            data-testid="demo-mode-limitation-banner"
            aria-label={DEMO_MODE_LIMITATION.title}
          >
            <Icon name="info-circle" size={14} />
            <span>
              <strong>{DEMO_MODE_LIMITATION.title}.</strong>{' '}
              {getDemoModeLimitationBannerText()}
            </span>
          </div>
        ) : null}

        <div className="asx-page-head cms-projects-head">
          <div>
            <div className="asx-page-head__eyebrow">Seu trabalho</div>
            <h1 className="asx-page-head__title">Seus <em>projetos</em></h1>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {!DEMO_AUTH_ENABLED ? (
              <Button variant="ghost" onClick={() => setShowingRootConfig((value) => !value)}>
                <Icon name="folder" size={14} />
                {showingRootConfig ? 'Fechar pasta' : 'Pasta de projetos'}
              </Button>
            ) : null}
            {!DEMO_AUTH_ENABLED ? (
              <Button variant="ghost" onClick={() => setShowingIntake((value) => !value)}>
                <Icon name={showingIntake ? 'xmark' : 'folder'} size={14} />
                {showingIntake ? 'Fechar materiais' : 'Trazer materiais'}
              </Button>
            ) : null}
            <Button data-projects-focus-fallback onClick={() => setCreating((value) => !value)}>
              <Icon name={creating ? 'xmark' : 'plus'} size={14} />
              {creating ? 'Cancelar' : 'Novo projeto'}
            </Button>
          </div>
        </div>

        {!DEMO_AUTH_ENABLED && scannedPath ? (
          <p className="cms-guidance" data-testid="projects-root-scanned-path">
            Pasta varrida: <code>{scannedPath}</code>
            {projectsRootInfo ? ` (${sourceLabel(projectsRootInfo.source)})` : null}
          </p>
        ) : null}

        {showingRootConfig && !DEMO_AUTH_ENABLED ? (
          <form className="cms-new-project" onSubmit={submitProjectsRoot} data-testid="projects-root-config">
            <label htmlFor="projects-root-path">Pasta de projetos (absoluta)</label>
            <div>
              <input
                id="projects-root-path"
                className="al-input"
                value={projectsRootDraft}
                onChange={(event) => setProjectsRootDraft(event.target.value)}
                placeholder="/caminho/absoluto/para/projetos"
                disabled={projectsRootSaving || projectsRootLoading}
              />
              <Button type="submit" disabled={projectsRootSaving || projectsRootLoading}>
                {projectsRootSaving ? 'Salvando...' : 'Salvar pasta'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={projectsRootSaving || projectsRootLoading}
                onClick={() => void loadProjectsRootInfo()}
              >
                Atualizar lista
              </Button>
            </div>
            <p className="cms-guidance">
              Precedência: variável de ambiente PROJECTS_ROOT, depois esta preferência local, depois o padrão do repositório.
              Após salvar, reinicie o Studio para reancorar o BFF.
            </p>
            {projectsRootMessage ? (
              <div className="cms-material-success" role="status">
                <div><strong>Preferência salva</strong><span>{projectsRootMessage}</span></div>
              </div>
            ) : null}
            {projectsRootError ? (
              <div className="cms-inline-recovery" role="alert">
                <span>{projectsRootError}</span>
                <Button type="button" variant="ghost" onClick={() => void loadProjectsRootInfo()}>Tentar novamente</Button>
              </div>
            ) : null}
          </form>
        ) : null}

        {!DEMO_AUTH_ENABLED && diskCandidates.length > 0 ? (
          <section className="cms-project-materials" aria-labelledby="disk-candidates-title" data-testid="projects-disk-candidates">
            <div className="cms-project-materials__intro">
              <span>Pastas no disco</span>
              <h2 id="disk-candidates-title">Candidatas encontradas</h2>
              <p>
                Subpastas em <code>{scannedPath}</code> — além dos projetos já registrados no Studio.
              </p>
            </div>
            <ul className="cms-project-materials__files">
              {diskCandidates.map((candidate) => (
                <li key={candidate.slug}>
                  <strong>{candidate.label}</strong>
                  <span><code>{candidate.path}</code></span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {creating ? (
          <form className="cms-new-project" onSubmit={submitProject}>
            <label htmlFor="new-project-name">Nome do projeto</label>
            <div>
              <input
                ref={nameInputRef}
                id="new-project-name"
                className="al-input"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setPendingAdopt(null);
                }}
                placeholder="Ex.: Nova oferta 2026"
                autoFocus
              />
              <Button type="submit" disabled={!name.trim() || !activeSpokeId || submitting || Boolean(pendingAdopt)}>
                {submitting ? 'Criando...' : 'Criar e abrir'}
              </Button>
            </div>
            {pendingAdopt ? (
              <div className="cms-inline-recovery" role="status" data-testid="project-adopt-confirm">
                <span>
                  Já existe a pasta <code>{pendingAdopt.slug}</code>
                  {pendingAdopt.path ? <> em <code>{pendingAdopt.path}</code></> : null}.
                  {' '}Confirme a adoção para criar o projeto reutilizando essa pasta (os arquivos não serão apagados).
                </span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button type="button" onClick={() => void confirmAdoptExisting()} disabled={submitting}>
                    {submitting ? 'Adotando...' : 'Adotar pasta e criar'}
                  </Button>
                  <Button type="button" variant="ghost" onClick={cancelAdoptExisting} disabled={submitting}>
                    Cancelar adoção
                  </Button>
                </div>
              </div>
            ) : null}
            {createError ? (
              <div className="cms-inline-recovery" role="alert">
                <span>{createError}</span>
                <Button type="submit" variant="ghost" disabled={submitting}>Tentar novamente</Button>
              </div>
            ) : null}
          </form>
        ) : null}

        {visibleProjects.length === 0 && !creating ? (
          <section className="cms-first-project" aria-labelledby="first-project-title" data-testid="projects-empty-state">
            <span className="cms-first-project__step">Primeiro passo</span>
            <div>
              <h2 id="first-project-title">Crie seu primeiro projeto</h2>
              <p>
                {DEMO_AUTH_ENABLED
                  ? 'Dê um nome ao trabalho que você quer organizar neste modo demo local. Projetos ficam só no navegador; intake real de pastas e fluxo de turma não estão ativos com VITE_DEMO_AUTH.'
                  : 'Dê um nome ao trabalho que você quer organizar. Depois, você poderá trazer seus materiais e verá exatamente o que fazer em seguida.'}
              </p>
              {scannedPath ? (
                <p className="cms-guidance" data-testid="projects-empty-scanned-path">
                  Nenhuma pasta de projeto registrada ainda. O Studio está varrendo: <code>{scannedPath}</code>
                </p>
              ) : null}
            </div>
            <Button onClick={() => {
              setCreating(true);
              window.requestAnimationFrame(() => nameInputRef.current?.focus());
            }}>
              <Icon name="plus" size={14} />
              Começar meu projeto
            </Button>
          </section>
        ) : null}

        {showingIntake ? (
          <section
            aria-labelledby="project-materials-title"
            className="cms-project-materials"
          >
            <div className="cms-project-materials__intro">
              <span>Segundo passo</span>
              <h2 id="project-materials-title">Traga os materiais que você já tem</h2>
              <p>Escolha a pasta do seu projeto. Você poderá conferir tudo antes de adicionar, sem alterar os arquivos originais.</p>
            </div>

            <div className="cms-project-materials__fields">
              <label>
                <span>Adicionar ao projeto</span>
                <select
                  className="al-input"
                  value={intakeProjectId}
                  onChange={(event) => setIntakeProjectId(event.target.value)}
                >
                  {visibleProjects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Pasta com seus materiais</span>
                <select
                  className="al-input"
                  value={intakeSourceSlug}
                  onChange={(event) => setIntakeSourceSlug(event.target.value)}
                >
                  <option value="">Escolha uma pasta…</option>
                  {intakeSources.map((source) => (
                    <option key={source.slug} value={source.slug}>
                      {sourceName(source)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {intakeBinding?.sourceFolderSlug ? (
              <p className="cms-guidance" data-testid="intake-binding-path" role="status">
                Pasta vinculada: <code>{intakeBinding.sourcePath ?? `projetos/${intakeBinding.sourceFolderSlug}`}</code>
                {intakeBinding.sourceFolderSlug !== visibleProjects.find((p) => p.id === intakeProjectId)?.slug
                  ? ' (pode ser diferente do slug do projeto)'
                  : null}
              </p>
            ) : null}

            <div className="cms-project-materials__actions">
              <Button variant="ghost" onClick={() => setShowingIntake((value) => !value)}>
                Fechar
              </Button>
              <Button variant="ghost" onClick={() => void loadIntakeSources()} disabled={intakeLoading}>
                Procurar novamente
              </Button>
              <Button
                variant="ghost"
                onClick={() => void rescanBoundFolder()}
                disabled={!intakeProjectId || !intakeBinding?.sourceFolderSlug || rescanning || intakeLoading || visibleProjects.length === 0}
                data-testid="intake-rescan-button"
              >
                {rescanning ? 'Verificando...' : 'Verificar novos materiais'}
              </Button>
              <Button onClick={previewIntake} disabled={!intakeProjectId || !intakeSourceSlug || intakeLoading || visibleProjects.length === 0}>
                {intakeLoading ? 'Preparando revisão...' : 'Revisar materiais'}
              </Button>
              <Button
                onClick={confirmIntake}
                disabled={!intakePreview || confirmingIntake || intakeLoading}
              >
                {confirmingIntake ? 'Adicionando...' : 'Adicionar materiais'}
              </Button>
            </div>

            {intakeRescanSummary ? (
              <div className="cms-material-review__summary" data-testid="intake-rescan-summary" role="status">
                <strong>Verificação da pasta vinculada</strong>
                <span>{intakeRescanSummary.newCount} novo(s)</span>
                <span>{intakeRescanSummary.changedCount} alterado(s)</span>
                <span>{intakeRescanSummary.unchangedCount} já atualizado(s)</span>
                {intakeRescanSummary.skippedCount > 0 ? (
                  <span>{intakeRescanSummary.skippedCount} ignorado(s)</span>
                ) : null}
              </div>
            ) : null}

            {visibleProjects.length === 0 ? <p className="cms-guidance">Crie um projeto primeiro. Depois, volte aqui para adicionar os materiais.</p> : null}
            {intakeSources.length === 0 && !intakeLoading ? (
              <div className="cms-inline-recovery" role="status" data-testid="intake-empty-scanned-path">
                <span>
                  Nenhuma pasta de materiais foi encontrada
                  {scannedPath ? <> em <code>{scannedPath}</code></> : null}
                  . Salve seus materiais na pasta de projetos e procure novamente.
                </span>
                <Button variant="ghost" onClick={() => void loadIntakeSources()}>Procurar novamente</Button>
              </div>
            ) : null}
            {intakeError ? (
              <div className="cms-inline-recovery" role="alert">
                <span>{intakeError}</span>
                <Button variant="ghost" onClick={retryIntake}>Tentar novamente</Button>
              </div>
            ) : null}
            {intakeSuccess ? (
              <div className="cms-material-success" role="status">
                <div><strong>Materiais adicionados</strong><span>{intakeSuccess}</span></div>
                <Button onClick={() => openProject(intakeProjectId)}>Ver minha próxima ação</Button>
              </div>
            ) : null}

            {intakePreview ? (
              <div className="cms-material-review">
                <div className="cms-material-review__summary">
                  <strong>Pronto para revisar</strong>
                  <span>{intakePreview.manifest.fileCount} material(is) encontrado(s)</span>
                  <span>Seus arquivos originais não serão alterados.</span>
                  {intakePreview.conflicts.length > 0 ? <span>{intakePreview.conflicts.length} material(is) será(ão) atualizado(s) com a versão escolhida.</span> : null}
                  {(intakePreview.skipped?.length ?? 0) > 0 ? (
                    <span data-testid="intake-skipped-count">
                      {intakePreview.skipped!.length} arquivo(s) ignorado(s) (fora da allowlist, symlink ou privado).
                    </span>
                  ) : null}
                </div>

                <div className="cms-material-review__list" aria-label="Materiais encontrados">
                  {intakePreview.files.map((file) => (
                    <article key={`${file.path}:${file.hash}`}>
                      <strong>{file.path}</strong>
                      <span>{file.conflict === 'new' ? 'Novo material' : file.conflict === 'unchanged' ? 'Já está atualizado' : 'Será atualizado'}</span>
                    </article>
                  ))}
                </div>

                {(intakePreview.skipped?.length ?? 0) > 0 ? (
                  <div className="cms-material-review__list" aria-label="Arquivos ignorados" data-testid="intake-skipped-list">
                    {intakePreview.skipped!.map((item) => (
                      <article key={`skipped:${item.path}:${item.reason}`}>
                        <strong>{item.path}</strong>
                        <span>{item.message || `Ignorado: ${item.reason}`}</span>
                      </article>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}

        <section className="cms-project-grid" aria-label="Projetos">
          {visibleProjects.map((project) => (
            <article key={project.id} className="cms-project-card">
              <button type="button" className="cms-project-card__open" onClick={() => openProject(project.id)}>
                <span className="cms-project-card__icon"><Icon name="folder" size={18} /></span>
                <span className="cms-project-card__copy">
                  <strong>{project.name}</strong>
                  <span>{project.slug}</span>
                </span>
                <Icon name="nav-arrow-right" size={15} />
              </button>
              <button
                type="button"
                className="cms-project-card__archive"
                onClick={(event) => {
                  archiveTriggerRef.current = event.currentTarget;
                  setArchiveError(null);
                  setArchiveTarget(project);
                }}
                aria-label={`Arquivar projeto ${project.name}`}
              >
                <Icon name="archive" size={13} /> Arquivar
              </button>
            </article>
          ))}
        </section>
      </main>
      </div>

      {archiveTarget ? (
        <div
          className="cms-confirm-backdrop"
          role="presentation"
          onMouseDown={() => {
            if (!archiving) {
              setArchiveTarget(null);
              setArchiveError(null);
            }
          }}
        >
          <section
            ref={archiveDialogRef}
            className="cms-confirm-dialog"
            role="dialog"
            tabIndex={-1}
            aria-modal="true"
            aria-labelledby="archive-project-title"
            aria-describedby="archive-project-description"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <span className="cms-kicker">Organização do workspace</span>
            <h2 id="archive-project-title">Arquivar projeto?</h2>
            <p id="archive-project-description">
              <strong>{archiveTarget.name}</strong> deixará de aparecer na operação atual. Dados, histórico e arquivos permanecem preservados no banco e no disco; a recuperação depende de suporte técnico. O endereço <code>{archiveTarget.slug}</code> continuará reservado.
            </p>
            {archiveError ? <div className="cms-inline-recovery" role="alert">{archiveError}</div> : null}
            <div className="cms-confirm-dialog__actions">
              <Button
                type="button"
                variant="ghost"
                disabled={archiving}
                autoFocus
                onClick={() => {
                  setArchiveTarget(null);
                  setArchiveError(null);
                }}
              >
                Cancelar
              </Button>
              <Button type="button" disabled={archiving} onClick={() => void confirmArchive()}>
                {archiving ? 'Arquivando...' : archiveError ? 'Tentar novamente' : 'Arquivar projeto'}
              </Button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
