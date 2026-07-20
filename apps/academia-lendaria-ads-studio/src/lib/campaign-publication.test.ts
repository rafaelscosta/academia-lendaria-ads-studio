import { describe, expect, it } from 'vitest';
import {
  advancePublication,
  claimsRealMetaMutation,
  DEFAULT_PUBLICATION_STEPS,
  defaultCampaignPublicationState,
  PUBLICATION_COPY,
  startPublication,
} from '@/lib/campaign-publication';

describe('campaign-publication fail-closed copy (23.W4.5 / 4.8)', () => {
  it('exposes manual export/checklist CTAs — never real Meta publish claims', () => {
    expect(PUBLICATION_COPY.modeTitle.toLowerCase()).toMatch(/manual|export|checklist/);
    expect(PUBLICATION_COPY.primaryCta.toLowerCase()).toMatch(/checklist|export|manual/);
    expect(claimsRealMetaMutation(PUBLICATION_COPY.modeTitle)).toBe(false);
    expect(claimsRealMetaMutation(PUBLICATION_COPY.primaryCta)).toBe(false);
    expect(claimsRealMetaMutation(PUBLICATION_COPY.successTitle(true))).toBe(false);
    expect(claimsRealMetaMutation(PUBLICATION_COPY.successDetail)).toBe(false);
    expect(PUBLICATION_COPY.failClosedBanner).toMatch(/fail-closed/i);
    expect(PUBLICATION_COPY.successDetail).toMatch(/nenhuma campanha foi criada na meta/i);
  });

  it('labels steps as export/checklist, not createCampaign pipeline', () => {
    for (const step of DEFAULT_PUBLICATION_STEPS) {
      expect(claimsRealMetaMutation(step.label)).toBe(false);
      expect(step.label.toLowerCase()).not.toMatch(/^criar campanha$|^subir ads$|^criar adsets$/);
    }
    expect(DEFAULT_PUBLICATION_STEPS.map((s) => s.id)).toEqual([
      'cred',
      'camp',
      'adsets',
      'ads',
      'confirm',
    ]);
  });

  it('success path logs never claim Marketing API create', () => {
    let state = startPublication(defaultCampaignPublicationState());
    while (state.status === 'publishing') {
      state = advancePublication(state);
    }
    expect(state.status).toBe('done');
    for (const line of state.log) {
      expect(claimsRealMetaMutation(line), line).toBe(false);
      expect(line.toLowerCase()).not.toMatch(/meta-ads (campaign|adset|ad) create/);
      expect(line.toLowerCase()).not.toMatch(/campanha criada · id/);
    }
    expect(state.log.some((line) => /fail-closed|manual|export|checklist/i.test(line))).toBe(true);
  });

  it('unavailable path is read-check only, not a publish abort of a real write', () => {
    const state = startPublication({
      ...defaultCampaignPublicationState(),
      scenario: 'unavailable',
    });
    expect(state.status).toBe('unavailable');
    for (const line of state.log) {
      expect(claimsRealMetaMutation(line), line).toBe(false);
    }
    expect(state.log.join('\n')).toMatch(/read-only|sem write|export manual/i);
  });

  it('detects legacy real-mutation phrasing', () => {
    expect(claimsRealMetaMutation('[agent] meta-ads campaign create --objective OUTCOME_SALES…')).toBe(true);
    expect(claimsRealMetaMutation('Campanha publicada (pausada)')).toBe(true);
    expect(claimsRealMetaMutation('Árvore confirmada pela Meta.')).toBe(true);
    expect(claimsRealMetaMutation('Publicar via agente · CLI meta-ads')).toBe(true);
    expect(claimsRealMetaMutation('[ok] checklist completo · publique manualmente')).toBe(false);
  });
});
