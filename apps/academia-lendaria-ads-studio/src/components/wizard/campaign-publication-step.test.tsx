import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CampaignPublicationStep } from '@/components/wizard/campaign-publication-step';
import { PUBLICATION_COPY, claimsRealMetaMutation } from '@/lib/campaign-publication';

vi.mock('@/lib/demo-mode', () => ({
  getDemoCampaignPublication: () => null,
  getDemoCampaignStructure: () => null,
  getDemoCreativeFactory: () => null,
  getDemoFunnelSelection: () => null,
  getDemoTrackingAudit: () => null,
  getDemoUnitEconomics: () => null,
  saveDemoCampaignPublication: vi.fn(),
  updateDemoCampaignStep: vi.fn(),
}));

describe('CampaignPublicationStep fail-closed UI (23.W4.5)', () => {
  it('labels idle mode as manual export/checklist, not real Meta publish', () => {
    render(<CampaignPublicationStep campaignId="camp-fail-closed" />);

    expect(screen.getByTestId('publication-mode-title')).toHaveTextContent(PUBLICATION_COPY.modeTitle);
    expect(screen.getByTestId('publication-fail-closed-banner')).toHaveTextContent(/fail-closed/i);
    // Without demo preflight data the primary CTA is gated — still no real-publish control.
    expect(screen.getByText(/Gates pendentes/i)).toBeInTheDocument();
    expect(screen.getByText(PUBLICATION_COPY.gatesBlocked)).toBeInTheDocument();

    expect(screen.queryByText(/Publicar via agente/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Publicar campanha/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Árvore confirmada pela Meta/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Agente publicando/i)).not.toBeInTheDocument();

    const modeText = [
      screen.getByTestId('publication-mode-title').textContent ?? '',
      screen.getByTestId('publication-fail-closed-banner').textContent ?? '',
      PUBLICATION_COPY.primaryCta,
      PUBLICATION_COPY.successTitle(true),
      PUBLICATION_COPY.successDetail,
    ].join(' ');
    expect(claimsRealMetaMutation(modeText)).toBe(false);
  });

  it('read-only legacy path orients to manual submission without mutation CTAs', () => {
    render(<CampaignPublicationStep campaignId="camp-legacy" readOnly />);

    expect(screen.getByTestId('legacy-publication-read-only')).toHaveTextContent(/subida manual/i);
    expect(screen.getByTestId('legacy-publication-read-only')).toHaveTextContent(
      /nenhuma publicação automática/i,
    );
    expect(screen.queryByRole('button', { name: /Publicar campanha|Iniciar checklist/i })).not.toBeInTheDocument();
  });
});
