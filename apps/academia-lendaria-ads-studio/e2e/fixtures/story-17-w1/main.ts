import {
  materializeProjectBriefImport,
  validateProjectBriefImport,
  type ProjectBriefRevision,
} from '@/lib/project-domain';
import { adaptPrivateProjectBriefInput } from '@/lib/private-project-brief-adapter';

const STORAGE_KEY = 'story-17-w1-project-brief-repository-v1';
const SESSION_KEY = 'story-17-w1-authenticated';
const WORKSPACE_ID = 'mock-workspace';
const NOW = '2026-07-15T00:00:00.000Z';

interface PersistedProject {
  id: string;
  slug: string;
  revision: ProjectBriefRevision;
}

interface RepositoryState {
  activeProjectId: string | null;
  projects: PersistedProject[];
}

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Elemento obrigatório ausente: ${id}`);
  return found as T;
}

function loadRepository(): RepositoryState {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { activeProjectId: null, projects: [] };
  return JSON.parse(raw) as RepositoryState;
}

let repository = loadRepository();
let authenticated = sessionStorage.getItem(SESSION_KEY) !== 'false';

function persistRepository(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(repository));
}

function activeProject(): PersistedProject | undefined {
  return repository.projects.find((project) => project.id === repository.activeProjectId);
}

function render(): void {
  element('authenticated').hidden = !authenticated;
  element('logged-out').hidden = authenticated;
  if (!authenticated) return;

  const navigation = element<HTMLElement>('projects');
  navigation.replaceChildren(...repository.projects.map((project) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.projectId = project.id;
    button.textContent = project.slug;
    button.setAttribute('aria-pressed', String(project.id === repository.activeProjectId));
    button.addEventListener('click', () => {
      repository.activeProjectId = project.id;
      persistRepository();
      render();
    });
    return button;
  }));

  const project = activeProject();
  element('project-id').textContent = project?.id ?? 'nenhum';
  element('revision').textContent = project ? String(project.revision.revision) : 'nenhuma';
  const provenance = project?.revision.fieldSources['project.slug'];
  element('provenance-source').textContent = provenance?.source ?? 'nenhuma';
  element('provenance-reference').textContent = provenance?.sourceArtifactId ?? 'nenhuma';
}

async function importProjectBrief(file: File): Promise<void> {
  const raw = JSON.parse(await file.text()) as unknown;
  const adapted = adaptPrivateProjectBriefInput(raw);
  const issues = validateProjectBriefImport(adapted.document);
  if (issues.length > 0) {
    throw new Error(issues.map((issue) => `${issue.path}: ${issue.message}`).join('; '));
  }

  const canonical = adapted.document;
  const data = canonical.data;
  const slug = typeof data.project.slug === 'string' ? data.project.slug : '';
  if (!slug) throw new Error('project.slug obrigatório para o repository mock.');
  const projectId = `mock-project-${slug}`;
  const materialized = materializeProjectBriefImport(canonical, {
    id: `mock-brief-${slug}`,
    workspaceId: WORKSPACE_ID,
    projectId,
    now: NOW,
  });
  const persisted = { id: projectId, slug, revision: materialized.document };
  const currentIndex = repository.projects.findIndex((project) => project.id === projectId);
  if (currentIndex === -1) repository.projects.push(persisted);
  else repository.projects[currentIndex] = persisted;
  repository.activeProjectId = projectId;
  persistRepository();
  element('import-result').textContent = `Importado ${projectId} via ${adapted.adapterVersion ?? 'fronteira canônica v1'}.`;
  render();
}

element<HTMLInputElement>('project-brief-file').addEventListener('change', async (event) => {
  const file = (event.currentTarget as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    await importProjectBrief(file);
  } catch (error) {
    element('import-result').textContent = `Falha: ${error instanceof Error ? error.message : String(error)}`;
  }
});

element<HTMLButtonElement>('logout').addEventListener('click', () => {
  authenticated = false;
  sessionStorage.setItem(SESSION_KEY, 'false');
  render();
});

element<HTMLButtonElement>('login').addEventListener('click', () => {
  authenticated = true;
  sessionStorage.setItem(SESSION_KEY, 'true');
  repository = loadRepository();
  render();
});

render();
