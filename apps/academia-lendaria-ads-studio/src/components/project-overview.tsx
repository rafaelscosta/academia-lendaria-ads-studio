import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Icon } from '@/lib/lendaria-ds';
import { skillCatalog } from '@/generated/skill-catalog';
import { evaluateProjectSkills, nextProjectAction } from '@/lib/readiness';
import { getDemoCampaigns } from '@/lib/demo-mode';
import {
  buildCampaignReadinessContext,
  campaignReadinessRouteHint,
  campaignReadinessSourceLabel,
  evaluateCampaignReadiness,
} from '@/lib/campaign-readiness';
import { fetchProjectStatus, type ProjectStatusView } from '@/lib/project-status';
import { activeBriefFor, useProjectStore } from '@/stores/project-store';

const READINESS_LABELS = {
  ready: 'Pronta',
  recommended: 'Pronta com ressalvas',
  almost: 'Quase pronta',
  locked: 'Bloqueada',
  not_applicable: 'Não se aplica',
} as const;

function actionCopy(action: ReturnType<typeof nextProjectAction>) {
  if (!action) return 'Jornada concluída';
  if (action.action === 'review') return 'Revisar proposta';
  if (action.action === 'resume') return 'Acompanhar execução';
  if (action.action === 'open_result') return 'Abrir resultado';
  if (action.action === 'run') return 'Começar esta etapa';
  if (action.action === 'open_artifact') return 'Revisar material';
  return 'Completar informações';
}

function studentDescription(skillId: string | undefined, fallback: string | undefined) {
  if (skillId === 'comecar') return 'Vamos conferir o que já está pronto e indicar o primeiro passo do seu projeto.';
  return fallback
    ?.replace(/\bskills?\b/gi, 'etapas')
    .replace(/\b(?:Git|Apify|Node|YAML|CLI|API)\b/gi, 'ferramentas necessárias')
    ?? 'Abra esta etapa para ver a orientação e continuar.';
}

function studentMissingLabel(value: string | undefined) {
  if (!value) return undefined;
  const label = value.split('.').at(-1)?.replaceAll('_', ' ') ?? value;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * 23.W4.1 / audit 3.2 — Overview single source of truth:
 * When the server journey snapshot is available, counters and next-step come from it.
 * Local store evaluations are only a soft fallback while the snapshot loads.
 */
export function ProjectOverview({ projectId }: { projectId: string }) {
  const [journeyStatus, setJourneyStatus] = useState<ProjectStatusView | null>(null);
  const [journeyLoadState, setJourneyLoadState] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const project = useProjectStore((state) => state.projects.find((candidate) => candidate.id === projectId));
  const projects = useProjectStore((state) => state.projects);
  const revisions = useProjectStore((state) => state.briefRevisions);
  const allArtifacts = useProjectStore((state) => state.artifacts);
  const allRuns = useProjectStore((state) => state.skillRuns);
  const artifacts = allArtifacts.filter((artifact) => artifact.projectId === projectId);
  const runs = allRuns.filter((run) => run.projectId === projectId);
  const brief = activeBriefFor(projectId, revisions);
  useEffect(() => {
    const controller = new AbortController();
    setJourneyStatus(null);
    setJourneyLoadState('loading');
    void fetchProjectStatus(projectId, controller.signal)
      .then((snapshot) => {
        if (controller.signal.aborted) return;
        setJourneyStatus(snapshot);
        setJourneyLoadState('ready');
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (controller.signal.aborted) return;
        setJourneyStatus(null);
        setJourneyLoadState('unavailable');
      });
    return () => controller.abort();
  }, [projectId]);
  if (!project || !brief) return null;

  const campaignReadiness = evaluateCampaignReadiness(
    'campaign.create',
    buildCampaignReadinessContext(projectId, {
      projects,
      briefRevisions: revisions,
      artifacts: allArtifacts,
      skillRuns: allRuns,
    }),
  );

  // Soft fallback only while snapshot is loading/unavailable — never mixed with server counts.
  const localEvaluations = evaluateProjectSkills(brief, artifacts, runs);
  const localNext = nextProjectAction(localEvaluations);
  const snapshotDone = journeyStatus?.skills.filter((skill) => skill.state === 'done').length;
  const snapshotReady = journeyStatus?.skills.filter((skill) => (
    skill.state === 'available' || skill.state === 'recommended'
  )).length;
  const snapshotPending = journeyStatus?.pending.open;
  const done = journeyStatus ? (snapshotDone ?? 0) : localEvaluations.filter((evaluation) => evaluation.lifecycle === 'done').length;
  const ready = journeyStatus
    ? (snapshotReady ?? 0)
    : localEvaluations.filter((evaluation) => ['ready', 'recommended'].includes(evaluation.readiness) && evaluation.lifecycle === 'idle').length;
  const pendingReview = journeyStatus
    ? (snapshotPending ?? 0)
    : localEvaluations.filter((evaluation) => evaluation.lifecycle === 'needs_review').length;
  const reconciledSkillId = journeyStatus?.nextCommand.replace(/^\//, '')
    || journeyStatus?.decision.nextSkill?.id
    || localNext?.skillId;
  const nextSkill = skillCatalog.skills.find((skill) => skill.id === reconciledSkillId);
  const campaigns = getDemoCampaigns(project.workspaceId).filter((campaign) => !campaign.project_id || campaign.project_id === projectId);
  const recentArtifacts = [...artifacts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  const missingLabel = studentMissingLabel(
    journeyStatus?.decision.missingRequirements.fields[0]
      ?? journeyStatus?.decision.missingRequirements.artifacts[0]
      ?? localNext?.missingFields[0]
      ?? localNext?.missingArtifacts[0]
      ?? localNext?.missingAlternatives[0],
  );

  const sectionId = (journeyStatus?.decision.missingRequirements.fields[0] ?? localNext?.missingFields[0])?.split('.')[0] ?? 'project';
  const actionLink = journeyStatus ? (
    <Link
      to="/projects/$projectId/journey"
      params={{ projectId }}
      className="al-btn al-btn--primary cms-action-link"
    >
      Continuar no painel
      <Icon name="nav-arrow-right" size={14} />
    </Link>
  ) : !localNext ? null : localNext.action === 'fill_field' ? (
    <Link
      to="/projects/$projectId/briefing/$sectionId"
      params={{ projectId, sectionId }}
      className="al-btn al-btn--primary cms-action-link"
    >
      {actionCopy(localNext)}
      <Icon name="nav-arrow-right" size={14} />
    </Link>
  ) : localNext.action === 'open_result' || localNext.action === 'open_artifact' ? (
    <Link
      to="/projects/$projectId/artifacts"
      params={{ projectId }}
      className="al-btn al-btn--primary cms-action-link"
    >
      {actionCopy(localNext)}
      <Icon name="nav-arrow-right" size={14} />
    </Link>
  ) : (
    <Link
      to="/projects/$projectId/journey"
      params={{ projectId }}
      className="al-btn al-btn--primary cms-action-link"
    >
      {actionCopy(localNext)}
      <Icon name="nav-arrow-right" size={14} />
    </Link>
  );

  const journeyRows = journeyStatus
    ? journeyStatus.skills
      .filter((skill) => skill.state !== 'done' && skill.state !== 'not_applicable')
      .slice(0, 5)
      .map((skill) => {
        const catalogSkill = skillCatalog.skills.find((candidate) => candidate.id === skill.skillId);
        const label = skill.state === 'available' || skill.state === 'recommended' || skill.state === 'almost' || skill.state === 'blocked'
          ? READINESS_LABELS[
            skill.state === 'available' ? 'ready'
              : skill.state === 'blocked' ? 'locked'
                : skill.state
          ]
          : skill.state.replace('_', ' ');
        return {
          skillId: skill.skillId,
          title: catalogSkill?.title,
          phase: catalogSkill?.phase,
          dot: skill.state === 'blocked' ? 'locked' : skill.state === 'available' ? 'ready' : skill.state,
          label,
        };
      })
    : localEvaluations
      .filter((item) => item.lifecycle !== 'done' && item.readiness !== 'not_applicable')
      .slice(0, 5)
      .map((evaluation) => {
        const catalogSkill = skillCatalog.skills.find((candidate) => candidate.id === evaluation.skillId);
        return {
          skillId: evaluation.skillId,
          title: catalogSkill?.title,
          phase: catalogSkill?.phase,
          dot: evaluation.lifecycle === 'idle' ? evaluation.readiness : evaluation.lifecycle,
          label: evaluation.lifecycle === 'idle'
            ? READINESS_LABELS[evaluation.readiness]
            : evaluation.lifecycle.replace('_', ' '),
        };
      });

  return (
    <div className="asx-page cms-page" data-overview-source={journeyStatus ? 'server-journey' : 'local-fallback'} data-overview-load={journeyLoadState}>
      <div className="asx-page-head">
        <div>
          <div className="asx-page-head__eyebrow">Visão geral · {project.slug}</div>
          <h1 className="asx-page-head__title">Próximo passo do <em>projeto</em></h1>
        </div>
        <span className="cms-live-status"><span /> Estado salvo</span>
      </div>

      <section className="cms-next-action">
        <div className="cms-next-action__marker"><Icon name="flash" size={19} /></div>
        <div className="cms-next-action__copy">
          <span className="cms-kicker">Ação recomendada</span>
          <h2>{nextSkill?.title ?? 'Tudo em dia'}</h2>
          <p>{studentDescription(nextSkill?.id, nextSkill?.description) ?? 'Não há pendências abertas neste projeto.'}</p>
          {journeyStatus ? (
            <span className="cms-next-action__reason" data-testid="overview-server-counts">
              {journeyStatus.completed}/{journeyStatus.total} peças no disco · {journeyStatus.pending.open} pendências · {journeyStatus.divergences.length} divergências
            </span>
          ) : journeyLoadState === 'loading' ? (
            <span className="cms-next-action__reason">Carregando snapshot do servidor…</span>
          ) : null}
          {missingLabel ? <span className="cms-next-action__reason">Falta resolver: {missingLabel}</span> : null}
        </div>
        {actionLink}
      </section>

      <section className="cms-stat-strip" aria-label="Resumo do projeto" data-testid="overview-stat-strip" data-source={journeyStatus ? 'server-journey' : 'local-fallback'}>
        <div><strong>{done}</strong><span>etapas concluídas</span></div>
        <div><strong>{ready}</strong><span>prontas para começar</span></div>
        <div><strong>{pendingReview}</strong><span>aguardando revisão</span></div>
        <div><strong>{campaigns.length}</strong><span>campanhas</span></div>
      </section>

      <div className="cms-overview-grid">
        <section className="cms-section">
          <div className="cms-section__head">
            <div>
              <span className="cms-kicker">Jornada</span>
              <h2>Estado das próximas etapas</h2>
            </div>
            <Link to="/projects/$projectId/journey" params={{ projectId }}>Ver jornada</Link>
          </div>
          <div className="cms-compact-list">
            {journeyRows.map((row) => (
              <div key={row.skillId} className="cms-compact-row">
                <span className={`cms-state-dot is-${row.dot}`} />
                <div><strong>{row.title}</strong><span>{row.phase}</span></div>
                <span>{row.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="cms-section">
          <div className="cms-section__head">
            <div>
              <span className="cms-kicker">Fontes</span>
              <h2>Artefatos recentes</h2>
            </div>
            <Link to="/projects/$projectId/artifacts" params={{ projectId }}>Ver todos</Link>
          </div>
          <div className="cms-compact-list">
            {recentArtifacts.map((artifact) => (
              <div key={artifact.id} className="cms-compact-row" data-verification={artifact.verification}>
                <span className="cms-file-icon"><Icon name="page" size={14} /></span>
                <div><strong>{artifact.title}</strong><span>{artifact.path || 'Aguardando caminho'}</span></div>
                <span className={`cms-verification is-${artifact.verification}`}>
                  {artifact.verification === 'confirmed' ? 'Verificado' : artifact.verification === 'pending' ? 'Pendente (no disco)' : 'Ausente'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section
          className="cms-section"
          data-testid="project-overview-campaign-readiness"
          data-panel-state={campaignReadiness.state}
          data-fingerprint={campaignReadiness.inputFingerprint}
          data-capability-allowed={String(campaignReadiness.capability.allowed)}
          data-next-action-target={campaignReadiness.nextAction?.target ?? ''}
        >
          <div className="cms-section__head">
            <div>
              <span className="cms-kicker">Campanhas</span>
              <h2>{campaignReadiness.state === 'blocked' ? 'Ainda bloqueada' : 'Pronta para criar'}</h2>
            </div>
            <Link to="/projects/$projectId/campaigns" params={{ projectId }}>Ver campanhas</Link>
          </div>
          {campaignReadiness.state === 'blocked' ? (
            <div className="cms-compact-list">
              {campaignReadiness.blocking.map((entry) => (
                <div key={entry.code} className="cms-compact-row">
                  <span className="cms-state-dot is-locked" />
                  <div><strong>{entry.label}</strong><span>{campaignReadinessSourceLabel(entry.source)}</span></div>
                  <OverviewCampaignFixLink projectId={projectId} action={entry.action} />
                </div>
              ))}
            </div>
          ) : (
            <p className="cms-readiness-panel__ready-note">
              <Icon name="check-circle" size={14} /> Seu projeto pode criar uma campanha agora.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function OverviewCampaignFixLink({
  projectId,
  action,
}: {
  projectId: string;
  action: { kind: 'inline' | 'briefing' | 'journey'; target: string };
}) {
  const hint = campaignReadinessRouteHint(action);
  if (hint.kind === 'projects') {
    return <Link to="/projects" className="cms-action-link">Corrigir</Link>;
  }
  if (hint.kind === 'briefing') {
    return (
      <Link to="/projects/$projectId/briefing/$sectionId" params={{ projectId, sectionId: hint.sectionId }} className="cms-action-link">
        Corrigir
      </Link>
    );
  }
  return (
    <Link to="/projects/$projectId/journey" params={{ projectId }} className="cms-action-link">
      Corrigir
    </Link>
  );
}
