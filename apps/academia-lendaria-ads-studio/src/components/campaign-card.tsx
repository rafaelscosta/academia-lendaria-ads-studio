import { Card, CardContent, Badge, StatChip } from '@/lib/lendaria-ds';
import type { BadgeVariant } from '@/lib/lendaria-ds';
import type { AdsCampaign, AdsCampaignStatus } from '@/lib/types';
import type { WeeklyMetric, WeeklyPanel } from '@/lib/project-domain';

/**
 * Card de uma campanha no grid da Home (AC1 — STORY-AL-ADS-1.4 + 23.W6.5/4.14).
 *
 * Mostra nome · status · CPA · ROAS · gasto. Quando existe painel semanal
 * (`weeklyPanels`) com métricas Real/Estimado, o card as exibe com selo
 * honesto. Sem painel (ou só `nao_fornecido`) mantém placeholders "—" —
 * nunca inventa número (Art. IV).
 */

const STATUS_LABEL: Record<AdsCampaignStatus, string> = {
  draft: 'Rascunho',
  in_review: 'Em revisão',
  approved: 'Aprovada',
  live: 'No ar',
  paused: 'Pausada',
  archived: 'Arquivada',
};

const STATUS_VARIANT: Record<AdsCampaignStatus, BadgeVariant> = {
  draft: 'outline',
  in_review: 'warning',
  approved: 'info',
  live: 'success',
  paused: 'warning',
  archived: 'outline',
};

const NO_DATA = '—';

const METRIC_ALIASES: Record<'CPA' | 'ROAS' | 'Gasto', string[]> = {
  CPA: ['CPA', 'cpa', 'Custo por aquisição'],
  ROAS: ['ROAS', 'roas'],
  Gasto: ['Gasto', 'gasto', 'Spend', 'spend', 'Investimento', 'investimento'],
};

function pickMetric(metrics: readonly WeeklyMetric[] | undefined, key: keyof typeof METRIC_ALIASES): WeeklyMetric | null {
  if (!metrics?.length) return null;
  const aliases = METRIC_ALIASES[key];
  return metrics.find((m) => aliases.includes(m.name)) ?? null;
}

function formatMetricValue(metric: WeeklyMetric | null, kind: keyof typeof METRIC_ALIASES): string {
  if (!metric || metric.seal === 'nao_fornecido' || metric.value === null || Number.isNaN(metric.value)) {
    return NO_DATA;
  }
  if (kind === 'ROAS') {
    return metric.value.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  }
  return metric.value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 2,
  });
}

/** Resolve o painel mais recente (por weekStart, depois revision) da campanha. */
export function pickLatestWeeklyPanel(
  panels: readonly WeeklyPanel[] | undefined,
  campaignId: string,
): WeeklyPanel | null {
  if (!panels?.length) return null;
  const forCampaign = panels.filter((p) => p.campaignId === campaignId);
  if (!forCampaign.length) return null;
  return [...forCampaign].sort((a, b) => {
    const week = b.weekStart.localeCompare(a.weekStart);
    if (week !== 0) return week;
    return b.revision - a.revision;
  })[0] ?? null;
}

export interface CampaignCardMetrics {
  cpa: string;
  roas: string;
  spend: string;
  hasMetrics: boolean;
  sealNote: string | null;
}

/** Extrai CPA/ROAS/Gasto honestos de um painel semanal (ou placeholders). */
export function resolveCampaignCardMetrics(panel: WeeklyPanel | null | undefined): CampaignCardMetrics {
  const metrics = panel?.metrics;
  const cpa = pickMetric(metrics, 'CPA');
  const roas = pickMetric(metrics, 'ROAS');
  const spend = pickMetric(metrics, 'Gasto');
  const present = [cpa, roas, spend].filter(
    (m): m is WeeklyMetric => Boolean(m && m.seal !== 'nao_fornecido' && m.value !== null),
  );
  const hasMetrics = present.length > 0;
  const seals = new Set(present.map((m) => m.seal));
  let sealNote: string | null = null;
  if (hasMetrics) {
    if (seals.has('Estimado') && !seals.has('Real')) sealNote = 'Métricas Estimadas (painel semanal).';
    else if (seals.has('Estimado') && seals.has('Real')) sealNote = 'Métricas mistas Real/Estimado (painel semanal).';
    else sealNote = 'Métricas Real (painel semanal).';
  }
  return {
    cpa: formatMetricValue(cpa, 'CPA'),
    roas: formatMetricValue(roas, 'ROAS'),
    spend: formatMetricValue(spend, 'Gasto'),
    hasMetrics,
    sealNote,
  };
}

export interface CampaignCardProps {
  campaign: AdsCampaign;
  /** Painéis semanais do workspace; o card escolhe o mais recente da campanha. */
  weeklyPanels?: readonly WeeklyPanel[];
  /** Abre a campanha no passo apropriado do wizard (rascunho → onde parou). */
  onOpen?: (campaign: AdsCampaign) => void;
}

export function CampaignCard({ campaign, weeklyPanels, onOpen }: CampaignCardProps) {
  const panel = pickLatestWeeklyPanel(weeklyPanels, campaign.id);
  const resolved = resolveCampaignCardMetrics(panel);

  return (
    <Card
      onClick={onOpen ? () => onOpen(campaign) : undefined}
      style={onOpen ? { cursor: 'pointer' } : undefined}
      data-testid={`campaign-card-${campaign.id}`}
    >
      <CardContent>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            marginBottom: '0.75rem',
          }}
        >
          <span style={{ fontWeight: 600 }}>{campaign.name}</span>
          <Badge variant={STATUS_VARIANT[campaign.status]}>
            {STATUS_LABEL[campaign.status]}
          </Badge>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <StatChip label="CPA" value={resolved.cpa} />
          <StatChip label="ROAS" value={resolved.roas} />
          <StatChip label="Gasto" value={resolved.spend} />
        </div>

        {!resolved.hasMetrics ? (
          <p style={{ opacity: 0.6, fontSize: '0.75rem', margin: '0.75rem 0 0' }}>
            Sem dados — aguardando publicação.
          </p>
        ) : (
          <p style={{ opacity: 0.6, fontSize: '0.75rem', margin: '0.75rem 0 0' }}>
            {resolved.sealNote}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
