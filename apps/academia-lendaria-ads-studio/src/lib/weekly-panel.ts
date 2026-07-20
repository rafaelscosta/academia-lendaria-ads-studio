import type { WeeklyMetric, WeeklyPanel } from '@/lib/project-domain';

export const WEEKLY_METRICS = [
  'Gasto',
  'Impressões',
  'Cliques no link',
  'CTR',
  'CPM',
  'Compras',
  'CPA',
  'ROAS',
] as const;

/** Timezone canônico do produto (Brasil) para weekStart. Finding 4.10. */
export const WEEK_TIMEZONE = 'America/Sao_Paulo';

const MIN_PURCHASES_FOR_CPA_REAL = 8;

/**
 * Formata a data civil (YYYY-MM-DD) em um fuso fixo, sem depender do offset do host
 * nem de `toISOString()` (que vaza UTC e desloca a noite em UTC-3).
 */
export function formatDateInTimeZone(date: Date = new Date(), timeZone: string = WEEK_TIMEZONE): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Segunda-feira (weekStart) da semana civil que contém `date` no fuso do produto.
 * Finding 4.10: não usa `toISOString().slice(0, 10)` após mutações locais.
 */
export function mondayOf(date: Date = new Date(), timeZone: string = WEEK_TIMEZONE): string {
  const ymd = formatDateInTimeZone(date, timeZone);
  const [year, month, day] = ymd.split('-').map(Number) as [number, number, number];
  // Meio-dia UTC do calendário civil evita ambiguidade de DST ao deslocar dias.
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const weekday = utcNoon.getUTCDay(); // 0=Dom … 6=Sáb no calendário civil
  const distance = weekday === 0 ? -6 : 1 - weekday;
  utcNoon.setUTCDate(utcNoon.getUTCDate() + distance);
  return utcNoon.toISOString().slice(0, 10);
}

/** Lista as últimas N segundas (incluindo a atual), mais recentes primeiro. */
export function recentWeekStarts(count = 8, from: Date = new Date(), timeZone: string = WEEK_TIMEZONE): string[] {
  const current = mondayOf(from, timeZone);
  const [year, month, day] = current.split('-').map(Number) as [number, number, number];
  const base = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const starts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const cursor = new Date(base);
    cursor.setUTCDate(base.getUTCDate() - i * 7);
    starts.push(cursor.toISOString().slice(0, 10));
  }
  return starts;
}

export function createWeeklyPanel(projectId: string, campaignId: string, weekStart = mondayOf()): WeeklyPanel {
  return {
    schemaVersion: '1.0.0',
    id: `week-${campaignId}-${weekStart}`,
    projectId,
    campaignId,
    weekStart,
    revision: 1,
    status: 'draft',
    metrics: WEEKLY_METRICS.map((name) => ({
      name,
      value: null,
      seal: 'nao_fornecido',
      source: '',
      attributionWindow: null,
      premise: null,
      confirmedByHuman: false,
      ...(name === 'ROAS' ? { cashConfirmed: false } : {}),
    })),
    reader: {
      literalOnly: true,
      sampleSufficientForCpa: false,
      note: 'Aguardando valores literais confirmados pelo operador.',
    },
    diagnosis: null,
    decision: { status: 'pending' },
    events: [],
  };
}

function purchasesValue(metrics: WeeklyMetric[]): number | null {
  const purchases = metrics.find((metric) => metric.name === 'Compras')?.value;
  return typeof purchases === 'number' ? purchases : null;
}

function sampleSufficientFromMetrics(metrics: WeeklyMetric[]): boolean {
  const purchases = purchasesValue(metrics);
  return typeof purchases === 'number' && purchases >= MIN_PURCHASES_FOR_CPA_REAL;
}

function applyMetricSafeguards(name: string, metric: WeeklyMetric, metrics: WeeklyMetric[]): WeeklyMetric {
  const next = { ...metric };
  if (next.seal === 'nao_fornecido') {
    next.value = null;
    next.confirmedByHuman = false;
    next.source = '';
    return next;
  }

  // Finding 4.7: ROAS Real exige venda confirmada no caixa.
  if (name === 'ROAS' && next.seal === 'Real' && !next.cashConfirmed) {
    next.seal = 'Estimado';
    next.premise = next.premise || 'Atribuição da plataforma; venda não confirmada no caixa.';
  }

  // Finding 4.7: CPA Real exige amostra suficiente (análogo ao ROAS/cash).
  if (name === 'CPA' && next.seal === 'Real' && !sampleSufficientFromMetrics(metrics)) {
    next.seal = 'Estimado';
    next.premise = next.premise
      || `Amostra insuficiente para CPA Real (mín. ${MIN_PURCHASES_FOR_CPA_REAL} compras).`;
  }

  return next;
}

export function updateWeeklyMetric(panel: WeeklyPanel, name: string, patch: Partial<WeeklyMetric>): WeeklyPanel {
  const draft = panel.metrics.map((metric) => {
    if (metric.name !== name) return metric;
    return { ...metric, ...patch };
  });
  const metrics = draft.map((metric) => applyMetricSafeguards(metric.name, metric, draft));
  return { ...panel, metrics, revision: panel.revision + 1 };
}

export type LiteralReadingBlocker =
  | 'no_metrics'
  | 'real_without_source'
  | 'none';

/**
 * Finding 4.5 + 4.7: confirmação só com métricas literais; Real exige Fonte.
 */
export function literalReadingBlocker(panel: WeeklyPanel): LiteralReadingBlocker {
  const candidates = panel.metrics.filter(
    (metric) => metric.value != null && metric.seal !== 'nao_fornecido',
  );
  if (candidates.length === 0) return 'no_metrics';

  const realWithoutSource = candidates.some(
    (metric) => metric.seal === 'Real' && !metric.source.trim(),
  );
  if (realWithoutSource) return 'real_without_source';

  return 'none';
}

export function canConfirmLiteralReading(panel: WeeklyPanel): boolean {
  return literalReadingBlocker(panel) === 'none'
    && panel.metrics.some((metric) => metric.value != null && metric.confirmedByHuman && metric.seal !== 'nao_fornecido');
}

export function confirmLiteralReading(panel: WeeklyPanel, now = new Date().toISOString()): WeeklyPanel {
  const blocker = literalReadingBlocker(panel);
  if (blocker === 'no_metrics') {
    throw new Error('Confirmar leitura exige ao menos uma métrica com valor (não “não fornecido”).');
  }
  if (blocker === 'real_without_source') {
    throw new Error('Selo Real exige Fonte preenchida em todas as métricas Real.');
  }

  const supplied = panel.metrics.filter(
    (metric) => metric.value != null && metric.confirmedByHuman && metric.seal !== 'nao_fornecido',
  );
  if (supplied.length === 0) {
    throw new Error('Confirmar leitura exige ao menos uma métrica marcada como confirmada por humano.');
  }

  // Reaplica salvaguardas CPA/ROAS com o estado final das métricas.
  const metrics = panel.metrics.map((metric) => applyMetricSafeguards(metric.name, metric, panel.metrics));
  const sampleSufficientForCpa = sampleSufficientFromMetrics(metrics);

  return {
    ...panel,
    metrics,
    status: 'reading_ready',
    revision: panel.revision + 1,
    reader: {
      literalOnly: true,
      sampleSufficientForCpa,
      note: sampleSufficientForCpa
        ? 'Amostra marcada como suficiente para leitura de CPA.'
        : 'Amostra insuficiente para CPA; leia sinais de topo.',
      reviewedAt: now,
    },
    events: [...panel.events, {
      id: `event-reading-${panel.revision + 1}`,
      type: 'literal_reading_confirmed',
      actor: 'human',
      createdAt: now,
      payload: { suppliedMetrics: supplied.map((metric) => metric.name) },
    }],
  };
}

export function applyDiagnosis(
  panel: WeeklyPanel,
  diagnosis: NonNullable<WeeklyPanel['diagnosis']>,
  now = new Date().toISOString(),
): WeeklyPanel {
  if (!diagnosis.hypothesis || !diagnosis.singleLever || !diagnosis.successCriterion || !diagnosis.reversalCriterion) {
    throw new Error('O diagnóstico precisa conter as quatro partes obrigatórias.');
  }
  return {
    ...panel,
    status: 'diagnosed',
    revision: panel.revision + 1,
    diagnosis,
    decision: { status: 'pending' },
    events: [...panel.events, {
      id: `event-diagnosis-${panel.revision + 1}`,
      type: 'diagnosis_proposed',
      actor: 'skill',
      createdAt: now,
      payload: diagnosis,
    }],
  };
}

/**
 * Finding 4.11: decisão é imutável até reopen explícito.
 */
export function decideWeeklyLever(
  panel: WeeklyPanel,
  status: 'approved' | 'rejected',
  humanAction: string,
  now = new Date().toISOString(),
): WeeklyPanel {
  if (!panel.diagnosis) throw new Error('Não existe diagnóstico para decidir.');
  if (panel.decision.status !== 'pending') {
    throw new Error('Decisão já registrada. Reabra explicitamente para alterar.');
  }
  return {
    ...panel,
    status: 'decided',
    revision: panel.revision + 1,
    decision: { status, humanAction, decidedAt: now, decidedBy: 'operador' },
    events: [...panel.events, {
      id: `event-decision-${panel.revision + 1}`,
      type: status === 'approved' ? 'lever_approved' : 'lever_rejected',
      actor: 'human',
      createdAt: now,
      payload: { humanAction },
    }],
  };
}

/** Reabre a decisão de alavanca (única via legítima para 2ª decisão). */
export function reopenWeeklyDecision(panel: WeeklyPanel, now = new Date().toISOString()): WeeklyPanel {
  if (panel.decision.status === 'pending') {
    throw new Error('Não há decisão registrada para reabrir.');
  }
  if (!panel.diagnosis) {
    throw new Error('Não existe diagnóstico para reabrir a decisão.');
  }
  return {
    ...panel,
    status: 'diagnosed',
    revision: panel.revision + 1,
    decision: { status: 'pending' },
    events: [...panel.events, {
      id: `event-decision-reopen-${panel.revision + 1}`,
      type: 'decision_reopened',
      actor: 'human',
      createdAt: now,
      payload: { previousStatus: panel.decision.status },
    }],
  };
}

export function isDecisionLocked(panel: WeeklyPanel): boolean {
  return panel.decision.status !== 'pending';
}

/** Chave estável de upsert de artefato semanal: campaignId + weekStart + tipo. */
export function weeklyArtifactPath(campaignId: string, weekStart: string, kind: 'metric-reading' | 'diagnosis'): string {
  const file = kind === 'metric-reading' ? 'metric-reading.yaml' : 'diagnosis.md';
  return `generated/squad-trafego/${campaignId}/${weekStart}/${file}`;
}

export type WeeklyPanelCampaign = {
  id: string;
  project_id?: string | null;
};

/**
 * Finding 4.12: import rejeita campaignId órfão com erro claro.
 */
export function assertImportedPanelCampaign(
  panel: Pick<WeeklyPanel, 'campaignId' | 'projectId'>,
  campaigns: WeeklyPanelCampaign[],
  projectId: string,
): void {
  if (!panel.campaignId?.trim()) {
    throw new Error('Import rejeitado: campaignId ausente no painel YAML.');
  }
  const match = campaigns.find((campaign) => campaign.id === panel.campaignId);
  if (!match) {
    throw new Error(
      `Import rejeitado: campaignId órfão "${panel.campaignId}" não pertence a este projeto. `
      + 'Religue o painel a uma campanha existente ou corrija o YAML.',
    );
  }
  if (match.project_id && match.project_id !== projectId) {
    throw new Error(
      `Import rejeitado: campaignId "${panel.campaignId}" pertence a outro projeto `
      + `(${match.project_id}), não a ${projectId}.`,
    );
  }
}

export function findPanelByCampaignWeek(
  panels: WeeklyPanel[],
  campaignId: string,
  weekStart: string,
): WeeklyPanel | undefined {
  return panels.find((panel) => panel.campaignId === campaignId && panel.weekStart === weekStart);
}
