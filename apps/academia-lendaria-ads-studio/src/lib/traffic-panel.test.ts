import { describe, expect, it } from 'vitest';
import {
  artifactPathBelongsToCampaign,
  buildTrafficPanelContext,
  trafficPanelYaml,
} from '@/lib/traffic-panel';

describe('traffic panel handoff', () => {
  it('normalizes the Zelador JSON artifact into the shared panel contract', () => {
    const panel = buildTrafficPanelContext([{
      artifactType: 'trafficTrackingAudit',
      content: JSON.stringify({
        checkedAt: '2026-07-10',
        bmActive: true,
        adAccountActive: true,
        pixelFiring: true,
        capiActive: true,
        purchaseEventDeduplicated: true,
        domainVerified: true,
        paymentApproved: true,
        overallStatus: 'OK',
      }),
    }]);

    expect(panel).toMatchObject({ zelador: { status_geral: 'OK', capi_ativo: true } });
  });

  it('preserves previous sections while adding the current skill section', () => {
    const panel = buildTrafficPanelContext([
      { artifactType: 'trafficTrackingAudit', content: 'zelador:\n  status_geral: OK\n' },
      { artifactType: 'trafficCreativeBattery', content: 'briefista:\n  finalistas_curados: [finalista-1, finalista-2]\n' },
      { artifactType: 'trafficMetricReading', content: 'leitor:\n  amostra_suficiente_para_cpa: false\n' },
    ]);

    expect(panel).toEqual({
      zelador: { status_geral: 'OK' },
      briefista: { finalistas_curados: ['finalista-1', 'finalista-2'] },
      leitor: { amostra_suficiente_para_cpa: false },
    });
    expect(trafficPanelYaml([
      { artifactType: 'trafficDiagnosis', content: 'diagnosticador:\n  aprovado_pelo_aluno: null\n' },
    ])).toContain('diagnosticador:');
  });

  it('ignores confirmed project artifacts that are not part of the traffic panel', () => {
    const panel = buildTrafficPanelContext([
      {
        artifactType: 'copy',
        path: 'copy.md',
        content: '# Copy\n\n1. "Angulo" - consciente_do_problema',
      },
      {
        artifactType: 'trafficTrackingAudit',
        content: 'zelador:\n  status_geral: OK\n',
      },
    ]);

    expect(panel).toEqual({ zelador: { status_geral: 'OK' } });
  });

  it('scopes panel context by campaignId and does not cross-merge two campaigns (4.3)', () => {
    const twoCampaignArtifacts = [
      {
        artifactType: 'trafficTrackingAudit',
        path: 'generated/squad-trafego/campaign-a/tracking-audit.json',
        content: 'zelador:\n  status_geral: OK\n  campanha: campaign-a\n',
      },
      {
        artifactType: 'trafficCreativeBattery',
        path: 'generated/squad-trafego/campaign-a/briefista.md',
        content: 'briefista:\n  finalistas_curados: [finalista-a1, finalista-a2]\n',
      },
      {
        artifactType: 'trafficTrackingAudit',
        path: 'generated/squad-trafego/campaign-b/tracking-audit.json',
        content: 'zelador:\n  status_geral: CRITICO\n  campanha: campaign-b\n',
      },
      {
        artifactType: 'trafficCreativeBattery',
        path: 'generated/squad-trafego/campaign-b/briefista.md',
        content: 'briefista:\n  finalistas_curados: [finalista-b1]\n',
      },
      {
        artifactType: 'trafficMetricReading',
        path: 'generated/squad-trafego/campaign-b/2026-07-06/metric-reading.yaml',
        content: 'leitor:\n  amostra_suficiente_para_cpa: true\n',
      },
    ];

    const panelA = buildTrafficPanelContext(twoCampaignArtifacts, 'campaign-a');
    const panelB = buildTrafficPanelContext(twoCampaignArtifacts, 'campaign-b');

    expect(panelA).toEqual({
      zelador: { status_geral: 'OK', campanha: 'campaign-a' },
      briefista: { finalistas_curados: ['finalista-a1', 'finalista-a2'] },
    });
    expect(panelA).not.toHaveProperty('leitor');
    expect(panelB).toEqual({
      zelador: { status_geral: 'CRITICO', campanha: 'campaign-b' },
      briefista: { finalistas_curados: ['finalista-b1'] },
      leitor: { amostra_suficiente_para_cpa: true },
    });
    expect(panelB.zelador).not.toMatchObject({ campanha: 'campaign-a' });
    expect(trafficPanelYaml(twoCampaignArtifacts, 'campaign-a')).toContain('campaign-a');
    expect(trafficPanelYaml(twoCampaignArtifacts, 'campaign-a')).not.toContain('campaign-b');
  });

  it('matches campaign path segments the same way as monitor-alerts', () => {
    expect(artifactPathBelongsToCampaign('generated/squad-trafego/campaign-1/tracking-audit.json', 'campaign-1')).toBe(true);
    expect(artifactPathBelongsToCampaign('generated/squad-trafego/campaign-1/2026-07-06/diagnosis.md', 'campaign-1')).toBe(true);
    expect(artifactPathBelongsToCampaign('generated/squad-trafego/campaign-2/tracking-audit.json', 'campaign-1')).toBe(false);
    expect(artifactPathBelongsToCampaign(undefined, 'campaign-1')).toBe(false);
  });
});
