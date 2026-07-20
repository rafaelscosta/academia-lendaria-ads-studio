import { describe, expect, it } from 'vitest';
import {
  applyDiagnosis,
  assertImportedPanelCampaign,
  canConfirmLiteralReading,
  confirmLiteralReading,
  createWeeklyPanel,
  decideWeeklyLever,
  findPanelByCampaignWeek,
  formatDateInTimeZone,
  literalReadingBlocker,
  mondayOf,
  recentWeekStarts,
  reopenWeeklyDecision,
  updateWeeklyMetric,
  weeklyArtifactPath,
} from '@/lib/weekly-panel';

describe('weekly panel — weekStart / timezone (finding 4.10)', () => {
  it('mondayOf keeps the civil Monday at night in America/Sao_Paulo (no UTC leak)', () => {
    // Segunda 2026-07-06 21:00 em SP = 2026-07-07T00:00:00.000Z
    const mondayNightSp = new Date('2026-07-07T00:00:00.000Z');
    expect(formatDateInTimeZone(mondayNightSp, 'America/Sao_Paulo')).toBe('2026-07-06');
    expect(mondayOf(mondayNightSp)).toBe('2026-07-06');
  });

  it('mondayOf on a Wednesday returns that week\'s Monday', () => {
    // 2026-07-08 is Wednesday in SP
    const wednesday = new Date('2026-07-08T15:00:00.000Z');
    expect(mondayOf(wednesday)).toBe('2026-07-06');
  });

  it('recentWeekStarts returns descending Mondays including current', () => {
    const starts = recentWeekStarts(3, new Date('2026-07-09T12:00:00.000Z'));
    expect(starts).toEqual(['2026-07-06', '2026-06-29', '2026-06-22']);
  });
});

describe('weekly panel — metrics and validation (findings 4.5, 4.7)', () => {
  it('never calculates an absent metric', () => {
    let panel = createWeeklyPanel('project-1', 'campaign-1', '2026-07-06');
    panel = updateWeeklyMetric(panel, 'Gasto', { value: 210, seal: 'Real', source: 'Meta', confirmedByHuman: true });
    panel = updateWeeklyMetric(panel, 'Compras', { value: 4, seal: 'Real', source: 'Meta', confirmedByHuman: true });
    const cpa = panel.metrics.find((metric) => metric.name === 'CPA');
    expect(cpa?.value).toBeNull();
    expect(cpa?.seal).toBe('nao_fornecido');
  });

  it('downgrades manager ROAS to estimated until cash is confirmed', () => {
    let panel = createWeeklyPanel('project-1', 'campaign-1');
    panel = updateWeeklyMetric(panel, 'ROAS', { value: 3.1, seal: 'Real', source: 'Meta', confirmedByHuman: true, cashConfirmed: false });
    const roas = panel.metrics.find((metric) => metric.name === 'ROAS');
    expect(roas?.seal).toBe('Estimado');
    expect(roas?.premise).toContain('não confirmada');
  });

  it('downgrades CPA Real to Estimado without sufficient purchase sample', () => {
    let panel = createWeeklyPanel('project-1', 'campaign-1', '2026-07-06');
    panel = updateWeeklyMetric(panel, 'Compras', { value: 3, seal: 'Real', source: 'Meta', confirmedByHuman: true });
    panel = updateWeeklyMetric(panel, 'CPA', { value: 50, seal: 'Real', source: 'Meta', confirmedByHuman: true });
    const cpa = panel.metrics.find((metric) => metric.name === 'CPA');
    expect(cpa?.seal).toBe('Estimado');
    expect(cpa?.premise).toMatch(/Amostra insuficiente/);
  });

  it('keeps CPA Real when purchases sample is sufficient', () => {
    let panel = createWeeklyPanel('project-1', 'campaign-1', '2026-07-06');
    panel = updateWeeklyMetric(panel, 'Compras', { value: 8, seal: 'Real', source: 'Meta', confirmedByHuman: true });
    panel = updateWeeklyMetric(panel, 'CPA', { value: 42, seal: 'Real', source: 'Meta', confirmedByHuman: true });
    const cpa = panel.metrics.find((metric) => metric.name === 'CPA');
    expect(cpa?.seal).toBe('Real');
  });

  it('blocks confirm without metrics and without source on Real', () => {
    let panel = createWeeklyPanel('project-1', 'campaign-1', '2026-07-06');
    expect(literalReadingBlocker(panel)).toBe('no_metrics');
    expect(canConfirmLiteralReading(panel)).toBe(false);

    panel = updateWeeklyMetric(panel, 'Gasto', { value: 100, seal: 'Real', source: '', confirmedByHuman: true });
    expect(literalReadingBlocker(panel)).toBe('real_without_source');
    expect(canConfirmLiteralReading(panel)).toBe(false);
    expect(() => confirmLiteralReading(panel)).toThrow(/Fonte/);

    panel = updateWeeklyMetric(panel, 'Gasto', { value: 100, seal: 'Real', source: 'Meta', confirmedByHuman: true });
    expect(canConfirmLiteralReading(panel)).toBe(true);
    const confirmed = confirmLiteralReading(panel, '2026-07-09T00:00:00.000Z');
    expect(confirmed.status).toBe('reading_ready');
  });
});

describe('weekly panel — decision lock (finding 4.11)', () => {
  it('keeps diagnosis and decision as append-only events', () => {
    let panel = confirmLiteralReading(
      updateWeeklyMetric(
        createWeeklyPanel('project-1', 'campaign-1'),
        'Gasto',
        { value: 10, seal: 'Estimado', source: 'Meta', confirmedByHuman: true },
      ),
      '2026-07-09T00:00:00.000Z',
    );
    panel = applyDiagnosis(panel, {
      hypothesis: 'CTR baixo',
      singleLever: 'Trocar ângulo',
      successCriterion: 'CTR acima de 1% em 3 dias',
      reversalCriterion: 'Reverter em 5 dias se não melhorar',
      circuitBreakerTriggered: false,
    }, '2026-07-09T01:00:00.000Z');
    panel = decideWeeklyLever(panel, 'approved', 'Briefista na segunda', '2026-07-09T02:00:00.000Z');
    expect(panel.events.map((event) => event.type)).toEqual([
      'literal_reading_confirmed',
      'diagnosis_proposed',
      'lever_approved',
    ]);
    expect(panel.decision.status).toBe('approved');
  });

  it('rejects a second decision until explicit reopen', () => {
    let panel = confirmLiteralReading(
      updateWeeklyMetric(
        createWeeklyPanel('project-1', 'campaign-1', '2026-07-06'),
        'Gasto',
        { value: 10, seal: 'Estimado', source: 'Meta', confirmedByHuman: true },
      ),
      '2026-07-09T00:00:00.000Z',
    );
    panel = applyDiagnosis(panel, {
      hypothesis: 'CTR baixo',
      singleLever: 'Trocar ângulo',
      successCriterion: 'CTR acima de 1% em 3 dias',
      reversalCriterion: 'Reverter em 5 dias se não melhorar',
      circuitBreakerTriggered: false,
    }, '2026-07-09T01:00:00.000Z');
    panel = decideWeeklyLever(panel, 'approved', 'Briefista na segunda', '2026-07-09T02:00:00.000Z');

    expect(() => decideWeeklyLever(panel, 'rejected', 'Mudou de ideia', '2026-07-09T03:00:00.000Z'))
      .toThrow(/Reabra explicitamente/);

    panel = reopenWeeklyDecision(panel, '2026-07-09T04:00:00.000Z');
    expect(panel.decision.status).toBe('pending');
    expect(panel.status).toBe('diagnosed');
    panel = decideWeeklyLever(panel, 'rejected', 'Mudou de ideia', '2026-07-09T05:00:00.000Z');
    expect(panel.decision.status).toBe('rejected');
    expect(panel.events.map((event) => event.type)).toContain('decision_reopened');
    expect(panel.events.map((event) => event.type).filter((type) => type === 'lever_rejected')).toHaveLength(1);
  });
});

describe('weekly panel — import + upsert helpers (findings 4.6, 4.12)', () => {
  it('assertImportedPanelCampaign rejects orphan campaignId', () => {
    const panel = createWeeklyPanel('project-1', 'orphan-campaign', '2026-07-06');
    expect(() => assertImportedPanelCampaign(panel, [{ id: 'campaign-1', project_id: 'project-1' }], 'project-1'))
      .toThrow(/órfão/);
  });

  it('assertImportedPanelCampaign accepts campaign of the project', () => {
    const panel = createWeeklyPanel('project-1', 'campaign-1', '2026-07-06');
    expect(() => assertImportedPanelCampaign(
      panel,
      [{ id: 'campaign-1', project_id: 'project-1' }],
      'project-1',
    )).not.toThrow();
  });

  it('weeklyArtifactPath is stable for campaignId+weekStart+tipo', () => {
    expect(weeklyArtifactPath('c1', '2026-07-06', 'metric-reading'))
      .toBe('generated/squad-trafego/c1/2026-07-06/metric-reading.yaml');
    expect(weeklyArtifactPath('c1', '2026-07-06', 'diagnosis'))
      .toBe('generated/squad-trafego/c1/2026-07-06/diagnosis.md');
  });

  it('findPanelByCampaignWeek locates existing week for overwrite confirm', () => {
    const a = createWeeklyPanel('p1', 'c1', '2026-07-06');
    const b = createWeeklyPanel('p1', 'c1', '2026-06-29');
    expect(findPanelByCampaignWeek([a, b], 'c1', '2026-07-06')?.id).toBe(a.id);
    expect(findPanelByCampaignWeek([a, b], 'c1', '2026-06-22')).toBeUndefined();
  });
});
