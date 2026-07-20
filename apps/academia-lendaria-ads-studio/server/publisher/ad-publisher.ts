/**
 * `AdPublisher` — plugable publication interface (arch §7).
 *
 * The publisher is abstracted so the rest of the system never couples to the
 * `meta-ads` CLI directly. Today: {@link MetaCliPublisher} over `services/meta-ads`
 * via `spawnSync`.
 *
 * **Epic 20 / Epic 23 W4.5 policy (fail-closed):** Marketing API *write* methods
 * (`createCampaign` / `createAdset` / `createCreative` / `createAd` / `confirm`)
 * remain stubs that throw {@link NotImplementedInSkeleton}. No real mutation is
 * performed. Operators export a package and complete a manual checklist in Ads
 * Manager. Finding 4.9 (spokes/credentials ADR) stays out of scope.
 *
 * `check` remains the only live L1 probe (auth/read capability), never a write.
 *
 * STORY-AL-ADS-1.3 (AC1, AC6) + STORY-23.W4.5 (AC1–AC4).
 */
import { metaAdsCheck, type MetaAdsAdapterOptions } from '../orchestration/l1-meta-ads.js'

export interface AuthStatus {
  ok: boolean
  /** Masked account display (e.g. `act_••••3421`) — never the raw token (NFR10). */
  account?: string
  /** Treatable reason when `ok: false`. */
  reason?: string
  capabilityUnavailable?: boolean
}

export interface CampaignParams {
  name: string
  objective: string
  budgetCents: number
  status?: 'PAUSED' | 'ACTIVE'
}

export interface AdsetParams {
  campaignId: string
  pixelId: string
  customEventType?: string
}

export interface CreativeParams {
  imageRef: string
  pageId: string
  body: string
  linkUrl: string
}

export interface AdParams {
  adsetId: string
  creativeId: string
}

export interface PublishSummary {
  campaignId: string
  adsManagerUrl?: string
}

/** The plugable publication contract (arch §7). */
export interface AdPublisher {
  check(spoke: string): Promise<AuthStatus>
  createCampaign(spoke: string, params: CampaignParams): Promise<{ campaignId: string }>
  createAdset(spoke: string, params: AdsetParams): Promise<{ adsetId: string }>
  createCreative(spoke: string, params: CreativeParams): Promise<{ creativeId: string }>
  createAd(spoke: string, params: AdParams): Promise<{ adId: string }>
  confirm(spoke: string, campaignId: string): Promise<PublishSummary>
}

/**
 * Canonical fail-closed message for Marketing API write stubs.
 * Must never claim a real Meta publish occurred or is about to run.
 */
export const META_WRITE_FAIL_CLOSED_MESSAGE =
  'Meta Marketing API write is fail-closed (manual only). ' +
  'createCampaign/createAdset/createAd are not executed. ' +
  'Export the campaign package and complete the manual Ads Manager checklist. ' +
  'Automatic publish requires a future ADR (finding 4.9 — out of scope).'

/** Stub error for create/confirm methods — intentional fail-closed, not a soft demo success. */
export class NotImplementedInSkeleton extends Error {
  readonly code = 'META_WRITE_FAIL_CLOSED' as const
  readonly failClosed = true as const
  readonly method: string

  constructor(method: string) {
    super(`MetaCliPublisher.${method}: ${META_WRITE_FAIL_CLOSED_MESSAGE}`)
    this.name = 'NotImplementedInSkeleton'
    this.method = method
  }
}

/**
 * Default publisher over the `meta-ads` CLI.
 * - `check` is REAL (delegates to the L1 adapter — read/auth only).
 * - write methods throw {@link NotImplementedInSkeleton} (Epic 20 + 23.W4.5).
 */
export class MetaCliPublisher implements AdPublisher {
  private readonly options: MetaAdsAdapterOptions

  constructor(options: MetaAdsAdapterOptions = {}) {
    this.options = options
  }

  async check(spoke: string): Promise<AuthStatus> {
    const result = metaAdsCheck(spoke, this.options)
    if (result.ok) {
      return { ok: true, account: extractMaskedAccount(result.stdout) }
    }
    return {
      ok: false,
      reason: result.reason,
      capabilityUnavailable: result.capabilityUnavailable,
    }
  }

  async createCampaign(): Promise<{ campaignId: string }> {
    throw new NotImplementedInSkeleton('createCampaign')
  }

  async createAdset(): Promise<{ adsetId: string }> {
    throw new NotImplementedInSkeleton('createAdset')
  }

  async createCreative(): Promise<{ creativeId: string }> {
    throw new NotImplementedInSkeleton('createCreative')
  }

  async createAd(): Promise<{ adId: string }> {
    throw new NotImplementedInSkeleton('createAd')
  }

  async confirm(): Promise<PublishSummary> {
    throw new NotImplementedInSkeleton('confirm')
  }
}

/**
 * Best-effort extraction of the masked account from `--check` stdout
 * (e.g. `act_••••3421`). The adapter already masks; we only surface, never the
 * raw value.
 */
function extractMaskedAccount(stdout: string): string | undefined {
  const match = stdout.match(/act_[•\d*]+/)
  return match?.[0]
}
