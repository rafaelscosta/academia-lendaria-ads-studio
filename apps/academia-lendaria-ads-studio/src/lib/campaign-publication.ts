/**
 * Campaign publication state machine — **manual / fail-closed demo**.
 *
 * STORY-23.W4.5 (finding 4.8): this module must never present NotImplemented
 * Meta Marketing API stubs as a real publish. Steps and logs describe an
 * export + manual Ads Manager checklist rehearsal only. No createCampaign /
 * createAdset / createAd network call is performed here.
 */

export type PublicationScenario = 'success' | 'partial' | 'unavailable';
export type PublicationStatus = 'idle' | 'publishing' | 'partial' | 'done' | 'unavailable';
export type PublicationStepStatus = 'pending' | 'running' | 'ok' | 'failed';

export interface PublicationStepState {
  id: 'cred' | 'camp' | 'adsets' | 'ads' | 'confirm';
  label: string;
  status: PublicationStepStatus;
}

export interface CampaignPublicationState {
  paused: boolean;
  status: PublicationStatus;
  activeStep: number;
  scenario: PublicationScenario;
  retrying: boolean;
  steps: PublicationStepState[];
  log: string[];
}

/** User-facing copy constants — single source for UI + tests (AC1/AC2). */
export const PUBLICATION_COPY = {
  modeTitle: 'Subida manual · export + checklist',
  modeSubtitle:
    'Nenhuma mutação na Marketing API. Exporte o consolidado e publique no Gerenciador de Anúncios.',
  pauseLabel: 'Checklist: subir como PAUSED na Meta',
  pauseHint: 'Orienta o operador a criar a campanha pausada no Ads Manager para revisar antes de ativar.',
  primaryCta: 'Iniciar checklist de export manual',
  progressTitle: 'Checklist manual em andamento',
  successTitle: (paused: boolean) =>
    `Checklist de export concluído (${paused ? 'recomendado: PAUSED' : 'sem preferência de status'})`,
  successDetail:
    'Nenhuma campanha foi criada na Meta. Replique a estrutura no Gerenciador de Anúncios e confirme a subida humana no workspace unificado.',
  unavailableTitle: 'Adapter de checagem indisponível',
  unavailableDetail:
    'Apenas a sonda de credenciais (read) falhou. Não há publicação automática — o consolidado permanece para export manual.',
  gatesBlocked:
    'Conclua os gates #1 e #2 e encaixe criativos antes de exportar o checklist manual.',
  failClosedBanner:
    'Publicação Meta = manual / fail-closed. createCampaign/Adset/Ad não são executados neste produto até ADR (4.9 fora de escopo).',
} as const;

export const DEFAULT_PUBLICATION_STEPS: PublicationStepState[] = [
  { id: 'cred', label: 'Checar credenciais (read-only)', status: 'pending' },
  { id: 'camp', label: 'Preparar export da campanha', status: 'pending' },
  { id: 'adsets', label: 'Preparar export dos adsets', status: 'pending' },
  { id: 'ads', label: 'Preparar export dos ads/criativos', status: 'pending' },
  { id: 'confirm', label: 'Checklist manual no Ads Manager', status: 'pending' },
];

/**
 * Demo logs for the checklist rehearsal. Intentionally avoid "meta-ads create"
 * success wording that implied a real Marketing API write (finding 4.8).
 */
const STEP_LOGS: Record<PublicationStepState['id'], [string, string]> = {
  cred: [
    '[checklist] validando credenciais do spoke (meta-ads --check, read-only)…',
    '[ok] credencial legível · nenhuma mutação enviada à Marketing API',
  ],
  camp: [
    '[checklist] montando pacote de export da campanha (estrutura local)…',
    '[ok] export da campanha pronto · operador deve criar no Ads Manager',
  ],
  adsets: [
    '[checklist] montando export dos adsets (CBO / orçamento local)…',
    '[ok] export de adsets pronto · sem createAdset remoto',
  ],
  ads: [
    '[checklist] montando export de ads e criativos…',
    '[ok] export de ads pronto · sem createAd remoto',
  ],
  confirm: [
    '[checklist] consolidando checklist de subida manual…',
    '[ok] checklist completo · publique manualmente no Gerenciador de Anúncios',
  ],
};

export function defaultCampaignPublicationState(): CampaignPublicationState {
  return {
    paused: true,
    status: 'idle',
    activeStep: -1,
    scenario: 'success',
    retrying: false,
    steps: DEFAULT_PUBLICATION_STEPS.map((step) => ({ ...step })),
    log: [],
  };
}

export function resetPublicationScenario(
  state: CampaignPublicationState,
  scenario: PublicationScenario,
): CampaignPublicationState {
  return {
    ...state,
    scenario,
    status: 'idle',
    activeStep: -1,
    retrying: false,
    steps: DEFAULT_PUBLICATION_STEPS.map((step) => ({ ...step })),
    log: [],
  };
}

export function startPublication(state: CampaignPublicationState): CampaignPublicationState {
  if (state.scenario === 'unavailable') {
    return {
      ...state,
      status: 'unavailable',
      log: [
        '[checklist] tentando sonda read-only services/meta-ads/ …',
        '[erro] adapter indisponível (timeout 30s) · somente check, sem write',
        '[checklist] export manual permanece disponível — consolidado preservado',
      ],
    };
  }
  return {
    ...state,
    status: 'publishing',
    activeStep: 0,
    retrying: false,
    steps: state.steps.map((step, index) => ({ ...step, status: index === 0 ? 'running' : 'pending' })),
    log: [
      '[checklist] iniciando ensaio de export manual (fail-closed — zero mutação Meta)',
    ],
  };
}

export function advancePublication(state: CampaignPublicationState): CampaignPublicationState {
  const index = state.activeStep;
  if (state.status !== 'publishing' || index < 0 || index >= state.steps.length) return state;
  const steps = state.steps.map((step) => ({ ...step }));
  const current = steps[index];
  const partialFailure = state.scenario === 'partial' && current.id === 'ads' && !state.retrying;
  const logs = partialFailure
    ? [STEP_LOGS.ads[0], '[erro] asset local #4 inválido · INVALID_IMAGE_HASH (export bloqueado; sem createAd)']
    : STEP_LOGS[current.id];
  const log = [...state.log, ...logs];

  if (partialFailure) {
    steps[index].status = 'failed';
    return { ...state, status: 'partial', steps, log };
  }

  steps[index].status = 'ok';
  const next = index + 1;
  if (next >= steps.length) {
    return { ...state, status: 'done', activeStep: next, steps, log };
  }
  steps[next].status = 'running';
  return { ...state, activeStep: next, steps, log };
}

export function retryPublication(state: CampaignPublicationState): CampaignPublicationState {
  const failedIndex = state.steps.findIndex((step) => step.status === 'failed');
  if (failedIndex < 0) return state;
  return {
    ...state,
    status: 'publishing',
    activeStep: failedIndex,
    retrying: true,
    log: [...state.log, '[checklist] retry do asset local #4 no export…'],
    steps: state.steps.map((step, index) =>
      index === failedIndex ? { ...step, status: 'running' } : step,
    ),
  };
}

/** True when a log/UI string claims a real Marketing API create (forbidden after W4.5). */
export function claimsRealMetaMutation(text: string): boolean {
  const normalized = text.toLowerCase();
  const forbidden = [
    'meta-ads campaign create',
    'meta-ads adset create',
    'meta-ads ad create',
    'campanha criada · id',
    'ads no ar',
    'campanha publicada',
    'árvore confirmada pela meta',
    'arvore confirmada pela meta',
    'publicar via agente',
    'agente publicando',
  ];
  return forbidden.some((needle) => normalized.includes(needle));
}
