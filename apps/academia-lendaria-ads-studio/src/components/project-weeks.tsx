import { useEffect, useMemo, useRef, useState } from 'react';
import { parse, stringify } from 'yaml';
import { Button, Icon } from '@/lib/lendaria-ds';
import { executeLocalSkill, type SkillProposal } from '@/lib/skill-runtime';
import {
  applyDiagnosis,
  assertImportedPanelCampaign,
  canConfirmLiteralReading,
  confirmLiteralReading,
  createWeeklyPanel,
  decideWeeklyLever,
  findPanelByCampaignWeek,
  isDecisionLocked,
  literalReadingBlocker,
  mondayOf,
  recentWeekStarts,
  reopenWeeklyDecision,
  updateWeeklyMetric,
  weeklyArtifactPath,
} from '@/lib/weekly-panel';
import { activeBriefFor, useProjectStore } from '@/stores/project-store';
import { useCampaignStore } from '@/stores/campaign-store';
import type { ProjectArtifact, WeeklyPanel } from '@/lib/project-domain';
import { TrafficSimulationBanner } from '@/components/traffic-simulation-banner';
import { buildTrafficPanelContext } from '@/lib/traffic-panel';

function diagnosisFromProposal(proposal: SkillProposal): NonNullable<WeeklyPanel['diagnosis']> {
  const fields = Object.fromEntries(proposal.fields.map((field) => [field.key.toLowerCase(), field.value]));
  return {
    hypothesis: fields.hypothesis || fields.hipotese || '',
    singleLever: fields.singlelever || fields.alavanca_unica || fields.alavanca || '',
    successCriterion: fields.successcriterion || fields.criterio_sucesso || '',
    reversalCriterion: fields.reversalcriterion || fields.criterio_reversao || '',
    circuitBreakerTriggered: ['true', 'sim', 'yes'].includes((fields.circuitbreakertriggered || fields.circuit_breaker || '').toLowerCase()),
  };
}

function localArtifactId(prefix: string): string {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${random}`;
}

export function ProjectWeeks({ projectId }: { projectId: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const project = useProjectStore((state) => state.projects.find((candidate) => candidate.id === projectId));
  const revisions = useProjectStore((state) => state.briefRevisions);
  const brief = activeBriefFor(projectId, revisions);
  const allPanels = useProjectStore((state) => state.weeklyPanels);
  const allArtifacts = useProjectStore((state) => state.artifacts);
  const panels = useMemo(() => allPanels.filter((panel) => panel.projectId === projectId), [allPanels, projectId]);
  const artifacts = useMemo(
    () => allArtifacts.filter((artifact) => artifact.projectId === projectId && artifact.verification === 'confirmed'),
    [allArtifacts, projectId],
  );
  const upsertPanel = useProjectStore((state) => state.upsertWeeklyPanel);
  const upsertArtifact = useProjectStore((state) => state.upsertArtifact);

  const workspaceId = project?.workspaceId ?? '';
  const ensureWorkspaceCampaigns = useCampaignStore((state) => state.ensureWorkspaceCampaigns);
  const workspaceCampaigns = useCampaignStore((state) => (
    workspaceId ? state.byWorkspace[workspaceId] : undefined
  ));
  const campaignsLoading = useCampaignStore((state) => Boolean(workspaceId && state.loadingByWorkspace[workspaceId]));
  const campaignsError = useCampaignStore((state) => (
    workspaceId ? (state.errorByWorkspace[workspaceId] ?? null) : null
  ));
  const campaigns = useMemo(
    () => (workspaceCampaigns ?? []).filter(
      (campaign) => !campaign.project_id || campaign.project_id === projectId,
    ),
    [workspaceCampaigns, projectId],
  );

  const [campaignId, setCampaignId] = useState('');
  const [weekStartDraft, setWeekStartDraft] = useState(() => mondayOf());
  const [pendingOverwrite, setPendingOverwrite] = useState<WeeklyPanel | null>(null);
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(panels[0]?.id ?? null);
  const [proposal, setProposal] = useState<SkillProposal | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [humanAction, setHumanAction] = useState('');
  const weekOptions = useMemo(() => recentWeekStarts(8), []);
  const effectiveCampaignId = campaignId || campaigns[0]?.id || '';
  const selected = panels.find((panel) => panel.id === selectedPanelId)
    ?? panels.find((panel) => panel.campaignId === effectiveCampaignId)
    ?? panels[0];

  useEffect(() => {
    if (!project) return;
    void ensureWorkspaceCampaigns(project.workspaceId);
  }, [project, ensureWorkspaceCampaigns]);

  useEffect(() => {
    if (selectedPanelId && panels.some((panel) => panel.id === selectedPanelId)) return;
    const next = panels.find((panel) => panel.campaignId === effectiveCampaignId) ?? panels[0];
    if (next?.id !== selectedPanelId) setSelectedPanelId(next?.id ?? null);
  }, [effectiveCampaignId, panels, selectedPanelId]);

  if (!project || !brief) return null;
  const resolvedWorkspaceId = project.workspaceId;
  const briefData = brief.data as unknown as Record<string, unknown>;

  function upsertWeeklyTrafficArtifact(input: {
    artifactType: ProjectArtifact['artifactType'];
    title: string;
    path: string;
    format: ProjectArtifact['format'];
    content: string;
  }) {
    const existing = allArtifacts.find(
      (artifact) => artifact.projectId === projectId
        && artifact.artifactType === input.artifactType
        && artifact.path === input.path,
    );
    const now = new Date().toISOString();
    upsertArtifact({
      id: existing?.id ?? localArtifactId('artifact'),
      workspaceId: resolvedWorkspaceId,
      projectId,
      artifactType: input.artifactType,
      title: input.title,
      path: input.path,
      format: input.format,
      state: 'confirmed',
      verification: 'confirmed',
      source: 'skill_run',
      content: input.content,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
  }

  function doCreateWeek(weekStart: string) {
    if (!effectiveCampaignId) return;
    const panel = createWeeklyPanel(projectId, effectiveCampaignId, weekStart);
    upsertPanel(panel);
    setSelectedPanelId(panel.id);
    setPendingOverwrite(null);
    setError(null);
  }

  function createWeek() {
    if (!effectiveCampaignId) return;
    const existing = findPanelByCampaignWeek(panels, effectiveCampaignId, weekStartDraft);
    if (existing) {
      setPendingOverwrite(existing);
      return;
    }
    doCreateWeek(weekStartDraft);
  }

  function saveMetric(name: string, patch: Parameters<typeof updateWeeklyMetric>[2]) {
    if (!selected) return;
    upsertPanel(updateWeeklyMetric(selected, name, patch));
  }

  function confirmReader() {
    if (!selected || !canConfirmLiteralReading(selected)) return;
    try {
      const next = confirmLiteralReading(selected);
      upsertPanel(next);
      // Finding 4.6: upsert estável por campaignId+weekStart+tipo (não duplica).
      upsertWeeklyTrafficArtifact({
        artifactType: 'trafficMetricReading',
        title: `Leitura ${selected.weekStart}`,
        path: weeklyArtifactPath(selected.campaignId, selected.weekStart, 'metric-reading'),
        format: 'yaml',
        content: stringify({ metrics: next.metrics, reader: next.reader }),
      });
      setError(null);
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : 'Não foi possível confirmar a leitura.');
    }
  }

  async function runDiagnosis() {
    if (!selected || selected.status === 'draft') return;
    setError(null);
    setRunning(true);
    try {
      const trafficPanel = buildTrafficPanelContext(artifacts, selected.campaignId);
      const reader = trafficPanel.leitor && typeof trafficPanel.leitor === 'object' && !Array.isArray(trafficPanel.leitor)
        ? trafficPanel.leitor as Record<string, unknown>
        : {};
      const result = await executeLocalSkill('diagnosticador', {
        projectId,
        brief: briefData,
        context: {
          artifacts: artifacts.map((artifact) => ({
            artifactType: artifact.artifactType,
            title: artifact.title,
            path: artifact.path,
            content: artifact.content,
          })),
          weeklyPanel: selected,
          trafficPanel: {
            ...trafficPanel,
            leitor: {
              ...reader,
              sinais: selected.metrics.map((metric) => ({
                metrica: metric.name,
                valor: metric.value,
                selo: metric.seal,
                fonte: metric.source,
              })),
              amostra_suficiente_para_cpa: selected.reader.sampleSufficientForCpa,
              nota_amostra: selected.reader.note,
            },
          },
        },
        operatorInput: 'Retorne exatamente uma alavanca. Em fields use as chaves hypothesis, singleLever, successCriterion, reversalCriterion e circuitBreakerTriggered.',
      });
      setProposal(result.proposal);
    } catch (runtimeError) {
      setError(runtimeError instanceof Error ? runtimeError.message : 'Falha ao rodar o Diagnosticador.');
    } finally {
      setRunning(false);
    }
  }

  function approveDiagnosis() {
    if (!selected || !proposal) return;
    try {
      const diagnosis = diagnosisFromProposal(proposal);
      const next = applyDiagnosis(selected, diagnosis);
      upsertPanel(next);
      upsertWeeklyTrafficArtifact({
        artifactType: 'trafficDiagnosis',
        title: `Diagnóstico ${selected.weekStart}`,
        path: weeklyArtifactPath(selected.campaignId, selected.weekStart, 'diagnosis'),
        format: 'markdown',
        content: proposal.resultMarkdown,
      });
      setProposal(null);
    } catch (diagnosisError) {
      setError(diagnosisError instanceof Error ? diagnosisError.message : 'Diagnóstico incompleto.');
    }
  }

  function decide(status: 'approved' | 'rejected') {
    if (!selected || !humanAction.trim() || isDecisionLocked(selected)) return;
    try {
      upsertPanel(decideWeeklyLever(selected, status, humanAction.trim()));
      setError(null);
    } catch (decisionError) {
      setError(decisionError instanceof Error ? decisionError.message : 'Não foi possível registrar a decisão.');
    }
  }

  function reopenDecision() {
    if (!selected || !isDecisionLocked(selected)) return;
    try {
      upsertPanel(reopenWeeklyDecision(selected));
      setHumanAction('');
      setError(null);
    } catch (reopenError) {
      setError(reopenError instanceof Error ? reopenError.message : 'Não foi possível reabrir a decisão.');
    }
  }

  function exportPanel() {
    if (!selected) return;
    const blob = new Blob([stringify(selected)], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `PAINEL-DA-SEMANA-${selected.weekStart}.yaml`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function importPanel(file: File) {
    setError(null);
    try {
      const parsed = parse(await file.text()) as WeeklyPanel;
      if (parsed.schemaVersion !== '1.0.0' || !parsed.id || !Array.isArray(parsed.metrics)) {
        throw new Error('Painel YAML incompatível.');
      }
      // Finding 4.12: rejeita campaignId órfão com erro claro.
      assertImportedPanelCampaign(parsed, campaigns, projectId);
      upsertPanel({ ...parsed, projectId });
      setSelectedPanelId(parsed.id);
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : 'Não foi possível importar o painel.');
    }
  }

  const readingBlocker = selected ? literalReadingBlocker(selected) : 'no_metrics';
  const canConfirm = selected ? canConfirmLiteralReading(selected) : false;
  const confirmDisabledReason = !selected
    ? null
    : !canConfirm
      ? readingBlocker === 'no_metrics'
        ? 'Informe ao menos uma métrica com valor e confirme por humano.'
        : readingBlocker === 'real_without_source'
          ? 'Selo Real exige Fonte preenchida.'
          : 'Confirme ao menos uma métrica por humano antes de gravar a leitura.'
      : null;
  const decisionLocked = selected ? isDecisionLocked(selected) : false;

  return (
    <div className="asx-page cms-page cms-weeks-page">
      <div className="asx-page-head">
        <div><div className="asx-page-head__eyebrow">Operação semanal</div><h1 className="asx-page-head__title">Painel da <em>semana</em></h1></div>
        <div className="cms-page-actions">
          <input ref={inputRef} className="sr-only" type="file" accept=".yaml,.yml,text/yaml" aria-label="Selecionar painel YAML" tabIndex={-1} onChange={(event) => { const file = event.target.files?.[0]; if (file) void importPanel(file); event.currentTarget.value = ''; }} />
          <button className="asx-iconbtn cms-page-action" type="button" onClick={() => inputRef.current?.click()} title="Importar YAML" aria-label="Importar YAML"><Icon name="upload" size={14} /><span>Importar</span></button>
          <button className="asx-iconbtn cms-page-action" type="button" onClick={exportPanel} disabled={!selected} title="Exportar YAML" aria-label="Exportar YAML"><Icon name="download" size={14} /><span>Exportar</span></button>
        </div>
      </div>

      <TrafficSimulationBanner />

      {error ? <div className="cms-inline-error" role="alert">{error}</div> : null}
      {campaignsError ? <div className="cms-inline-error" role="alert">Não foi possível carregar as campanhas: {campaignsError}</div> : null}
      {campaignsLoading ? <span className="sr-only" role="status" aria-label="Carregando campanhas">Carregando campanhas…</span> : null}

      <div className="cms-week-toolbar">
        <label>
          <span>Campanha</span>
          <select
            className="al-input"
            value={effectiveCampaignId}
            disabled={campaignsLoading || !campaigns.length}
            onChange={(event) => {
              setCampaignId(event.target.value);
              const panel = panels.find((candidate) => candidate.campaignId === event.target.value);
              setSelectedPanelId(panel?.id ?? null);
            }}
          >
            <option value="">{campaignsLoading ? 'Carregando campanhas...' : 'Selecione uma campanha'}</option>
            {campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.name}</option>)}
          </select>
        </label>
        <label>
          <span>Semana (existente)</span>
          <select className="al-input" value={selected?.id ?? ''} onChange={(event) => setSelectedPanelId(event.target.value)}>
            <option value="">Nenhuma semana</option>
            {panels.filter((panel) => panel.campaignId === effectiveCampaignId).map((panel) => (
              <option key={panel.id} value={panel.id}>
                {new Date(`${panel.weekStart}T12:00:00`).toLocaleDateString('pt-BR')}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Nova semana (weekStart)</span>
          <select
            className="al-input"
            data-testid="week-start-selector"
            value={weekStartDraft}
            onChange={(event) => setWeekStartDraft(event.target.value)}
          >
            {weekOptions.map((weekStart) => (
              <option key={weekStart} value={weekStart}>
                {new Date(`${weekStart}T12:00:00`).toLocaleDateString('pt-BR')} ({weekStart})
              </option>
            ))}
          </select>
        </label>
        <Button onClick={createWeek} disabled={!effectiveCampaignId} data-testid="create-week-button">
          <Icon name="plus" size={13} /> Nova semana
        </Button>
      </div>

      {pendingOverwrite ? (
        <div className="cms-inline-error" role="alertdialog" aria-labelledby="overwrite-week-title" data-testid="overwrite-week-confirm">
          <p id="overwrite-week-title">
            Já existe painel para a semana <strong>{pendingOverwrite.weekStart}</strong> desta campanha.
            Confirmar sobrescrita? O painel atual será substituído.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <Button onClick={() => doCreateWeek(pendingOverwrite.weekStart)} data-testid="confirm-overwrite-week">
              Confirmar sobrescrita
            </Button>
            <Button variant="outline" onClick={() => setPendingOverwrite(null)} data-testid="cancel-overwrite-week">
              Cancelar
            </Button>
          </div>
        </div>
      ) : null}

      {selected ? (
        <>
          <section className="cms-week-section">
            <div className="cms-section__head">
              <div>
                <span className="cms-kicker">Leitor de Métricas</span>
                <h2>Valores literais confirmados</h2>
              </div>
              <span className={`cms-week-status is-${selected.status}`}>{selected.status}</span>
            </div>
            <div className="cms-metrics-table">
              <div className="cms-metrics-head"><span>Métrica</span><span>Valor</span><span>Selo</span><span>Fonte</span><span>Confirmado</span></div>
              {selected.metrics.map((metric) => (
                <div key={metric.name} className="cms-metric-row">
                  <strong>{metric.name}</strong>
                  <input className="al-input" aria-label={`${metric.name}: valor`} type="number" step="any" value={metric.value ?? ''} disabled={metric.seal === 'nao_fornecido'} onChange={(event) => saveMetric(metric.name, { value: event.target.value === '' ? null : Number(event.target.value) })} />
                  <select className="al-input" aria-label={`${metric.name}: selo`} value={metric.seal} onChange={(event) => saveMetric(metric.name, { seal: event.target.value as typeof metric.seal })}>
                    <option value="nao_fornecido">Não fornecido</option>
                    <option value="Real">Real</option>
                    <option value="Estimado">Estimado</option>
                  </select>
                  <input className="al-input" aria-label={`${metric.name}: fonte`} value={metric.source} disabled={metric.seal === 'nao_fornecido'} onChange={(event) => saveMetric(metric.name, { source: event.target.value })} placeholder="Meta, checkout, CRM" />
                  <label className="cms-confirm-metric">
                    <input type="checkbox" aria-label={`${metric.name}: confirmado por humano`} checked={metric.confirmedByHuman} disabled={metric.seal === 'nao_fornecido'} onChange={(event) => saveMetric(metric.name, { confirmedByHuman: event.target.checked })} />
                    <span aria-hidden="true">Sim</span>
                  </label>
                  {metric.name === 'ROAS' ? (
                    <label className="cms-cash-confirm">
                      <input type="checkbox" checked={metric.cashConfirmed ?? false} onChange={(event) => saveMetric(metric.name, { cashConfirmed: event.target.checked })} />
                      <span>Venda confirmada no caixa</span>
                    </label>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="cms-reader-note"><Icon name="shield-check" size={14} /><span>{selected.reader.note}</span></div>
            {confirmDisabledReason ? (
              <p className="cms-inline-error" role="status" data-testid="confirm-reading-hint">{confirmDisabledReason}</p>
            ) : null}
            <Button
              onClick={confirmReader}
              disabled={!canConfirm}
              data-testid="confirm-literal-reading"
              title={confirmDisabledReason ?? undefined}
            >
              <Icon name="check" size={13} /> Confirmar leitura literal
            </Button>
          </section>

          <section className="cms-week-section">
            <div className="cms-section__head"><div><span className="cms-kicker">Diagnosticador</span><h2>Uma alavanca por vez</h2></div></div>
            {running ? <span className="sr-only" role="status" aria-label="Diagnóstico em andamento">Diagnóstico em andamento…</span> : null}
            {proposal ? (
              <div className="cms-week-proposal" role="region" aria-label="Proposta de diagnóstico">
                <strong>{proposal.summary}</strong>
                <pre>{proposal.resultMarkdown}</pre>
                <div>
                  <Button onClick={approveDiagnosis}>Usar como diagnóstico</Button>
                  <Button variant="outline" onClick={() => setProposal(null)}>Rejeitar</Button>
                </div>
              </div>
            ) : selected.diagnosis ? (
              <div className="cms-diagnosis-grid">
                <div><span>Hipótese</span><strong>{selected.diagnosis.hypothesis}</strong></div>
                <div><span>Alavanca única</span><strong>{selected.diagnosis.singleLever}</strong></div>
                <div><span>Critério de sucesso</span><strong>{selected.diagnosis.successCriterion}</strong></div>
                <div><span>Critério de reversão</span><strong>{selected.diagnosis.reversalCriterion}</strong></div>
              </div>
            ) : (
              <Button onClick={() => void runDiagnosis()} disabled={running || selected.status === 'draft'}>
                <Icon name="flash" size={13} /> {running ? 'Diagnosticando...' : 'Rodar Diagnosticador'}
              </Button>
            )}

            {selected.diagnosis ? (
              <div className="cms-decision-box">
                <label>
                  <span>Ação/observação do operador</span>
                  <input
                    className="al-input"
                    value={humanAction}
                    disabled={decisionLocked}
                    onChange={(event) => setHumanAction(event.target.value)}
                  />
                </label>
                <div>
                  <Button
                    onClick={() => decide('approved')}
                    disabled={decisionLocked || !humanAction.trim()}
                    data-testid="approve-lever"
                  >
                    Aprovar alavanca
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => decide('rejected')}
                    disabled={decisionLocked || !humanAction.trim()}
                    data-testid="reject-lever"
                  >
                    Rejeitar
                  </Button>
                  {decisionLocked ? (
                    <Button variant="outline" onClick={reopenDecision} data-testid="reopen-decision">
                      Reabrir decisão
                    </Button>
                  ) : null}
                </div>
                {selected.decision.status !== 'pending' ? (
                  <p role="status">Decisão registrada: <strong>{selected.decision.status}</strong>. Botões bloqueados até reopen explícito.</p>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="cms-week-section">
            <div className="cms-section__head">
              <div><span className="cms-kicker">Histórico append-only</span><h2>Eventos da semana</h2></div>
              <span>{selected.events.length} eventos</span>
            </div>
            <div className="cms-event-list">
              {selected.events.map((event) => (
                <div key={event.id}>
                  <span>{new Date(event.createdAt).toLocaleString('pt-BR')}</span>
                  <strong>{event.type}</strong>
                  <small>{event.actor}</small>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : (
        <div className="cms-empty-state">
          {campaignsLoading
            ? 'Carregando campanhas...'
            : campaigns.length
              ? 'Crie a primeira semana para iniciar a leitura.'
              : 'Nenhuma campanha deste projeto está disponível para a operação semanal.'}
        </div>
      )}
    </div>
  );
}
