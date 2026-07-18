import type { SupabaseClient } from '@supabase/supabase-js'
import { createBackendSupabaseClient } from '../lib/campaign-economics-repo.js'
import { createInMemorySkillRunJobStore, type SkillRunJobStore } from '../jobs/store.js'
import { createSupabaseSkillRunJobStore } from '../jobs/supabase-skill-job-store.js'
import { createSkillRunEventBus, type SkillRunEventBus } from '../jobs/events.js'
import { createLocalSkillRunnerFromEnv, type LocalSkillRunner } from '../local-skill-runner.js'
import { CreativeFactoryLocalRunner } from '../creative-factory/runner.js'
import { resolvePythonBinary } from '../creative-factory/resolve-python.js'
import { RoutedLocalSkillRunner } from '../routed-skill-runner.js'
import {
  createArtifactApprovalService,
  createSupabaseApprovalRunGateway,
  createSupabaseArtifactApprovalStore,
  type ArtifactApprovalService,
} from '../artifact-approval.js'
import { createDocumentPackApprovalDeriver } from '../document-pack/approval-deriver.js'
import { createLocalBootstrapService, createSupabaseLocalBootstrapStore, type LocalBootstrapService } from '../local-bootstrap.js'
import { createProjectIntakeService, createSupabaseProjectIntakeStore, type ProjectIntakeService } from '../project-intake.js'
import { createProjectStatusService, createSupabaseProjectStatusStore, type ProjectStatusService } from '../project-status/service.js'
import {
  createHumanReviewTimelineService,
  createSupabaseHumanReviewTimelineStore,
  type HumanReviewTimelineService,
} from '../human-review-timeline.js'
import { createEnvironmentBootstrapService, type EnvironmentBootstrapService } from '../environment-bootstrap/service.js'
import {
  createProjectProvisioningService,
  createSupabaseProjectProvisioningStore,
  type ProjectProvisioningService,
  type ProjectProvisioningServiceOverride,
} from '../project-provisioning.js'
import { inspectConfinedProjectRoot, provisionConfinedProjectRoot } from '../artifact-fs-worker-client.js'

export interface RuntimeAdapterOverrides {
  skillRunner?: LocalSkillRunner | null
  skillJobStore?: SkillRunJobStore
  skillRunEventBus?: SkillRunEventBus
  artifactApprovalService?: ArtifactApprovalService | null
  localBootstrapService?: LocalBootstrapService | null
  projectIntakeService?: ProjectIntakeService | null
  projectStatusService?: ProjectStatusService | null
  humanReviewTimelineService?: HumanReviewTimelineService | null
  environmentBootstrapService?: EnvironmentBootstrapService | null
  projectProvisioningService?: ProjectProvisioningServiceOverride | null
}

export interface RuntimeAdapters {
  backendSupabase: SupabaseClient | null
  skillRunner: LocalSkillRunner | null
  skillJobStore: SkillRunJobStore
  skillRunBus: SkillRunEventBus
  artifactApprovalService: ArtifactApprovalService | null
  localBootstrapService: LocalBootstrapService | null
  projectIntakeService: ProjectIntakeService | null
  projectStatusService: ProjectStatusService | null
  humanReviewTimelineService: HumanReviewTimelineService | null
  environmentBootstrapService: EnvironmentBootstrapService | null
  projectProvisioningService: ProjectProvisioningService | ProjectProvisioningServiceOverride | null
}

export function composeRuntimeAdapters(input: {
  overrides: RuntimeAdapterOverrides
  cohortRepoRoot: string
  projectsRoot: string
  creativeFactoryRuntimeRoot: string
  replayLimit: number
  /** STORY-23.W2.3 — binário Python resolvido no composition root (multi-OS). */
  pythonPath?: string
}): RuntimeAdapters {
  const { overrides } = input
  const backendSupabase = createBackendSupabaseClient()
  // Lazy: só resolve Python se o runner genérico existir e o CF for composto (evita
  // derrubar boot sem CF). Override de teste pode injetar pythonPath.
  const resolveCfPython = (): string => input.pythonPath ?? resolvePythonBinary()
  const genericRunner = overrides.skillRunner !== undefined ? overrides.skillRunner : createLocalSkillRunnerFromEnv()
  const skillRunner = overrides.skillRunner !== undefined
    ? overrides.skillRunner
    : genericRunner
      ? new RoutedLocalSkillRunner(genericRunner, new CreativeFactoryLocalRunner({
          repoRoot: input.cohortRepoRoot,
          runtimeRoot: input.creativeFactoryRuntimeRoot,
          pythonPath: resolveCfPython(),
        }))
      : null
  const skillJobStore = overrides.skillJobStore
    ?? (backendSupabase ? createSupabaseSkillRunJobStore(backendSupabase) : createInMemorySkillRunJobStore())
  const skillRunBus = overrides.skillRunEventBus ?? createSkillRunEventBus({ replayLimit: input.replayLimit })
  const artifactApprovalService = overrides.artifactApprovalService !== undefined
    ? overrides.artifactApprovalService
    : backendSupabase
      ? createArtifactApprovalService({
          store: createSupabaseArtifactApprovalStore(backendSupabase),
          runs: createSupabaseApprovalRunGateway(backendSupabase),
          projectsRoot: input.projectsRoot,
          deriveArtifacts: createDocumentPackApprovalDeriver({ repoRoot: input.cohortRepoRoot, projectsRoot: input.projectsRoot }),
        })
      : null
  return {
    backendSupabase,
    skillRunner,
    skillJobStore,
    skillRunBus,
    artifactApprovalService,
    localBootstrapService: overrides.localBootstrapService !== undefined
      ? overrides.localBootstrapService
      : backendSupabase ? createLocalBootstrapService(createSupabaseLocalBootstrapStore(backendSupabase)) : null,
    projectIntakeService: overrides.projectIntakeService !== undefined
      ? overrides.projectIntakeService
      : backendSupabase
        ? createProjectIntakeService({
            store: createSupabaseProjectIntakeStore(backendSupabase),
            projectsRoot: input.projectsRoot,
            repoRoot: input.cohortRepoRoot,
          })
        : null,
    projectStatusService: overrides.projectStatusService !== undefined
      ? overrides.projectStatusService
      : backendSupabase ? createProjectStatusService({ store: createSupabaseProjectStatusStore(backendSupabase), projectsRoot: input.projectsRoot }) : null,
    humanReviewTimelineService: overrides.humanReviewTimelineService !== undefined
      ? overrides.humanReviewTimelineService
      : backendSupabase
        ? createHumanReviewTimelineService({ store: createSupabaseHumanReviewTimelineStore(backendSupabase) })
        : null,
    environmentBootstrapService: overrides.environmentBootstrapService !== undefined
      ? overrides.environmentBootstrapService
      : createEnvironmentBootstrapService({ repoRoot: input.cohortRepoRoot }),
    projectProvisioningService: overrides.projectProvisioningService !== undefined
      ? overrides.projectProvisioningService
      : backendSupabase
        ? createProjectProvisioningService({
            store: createSupabaseProjectProvisioningStore(backendSupabase),
            inspectRoot: (slug) => inspectConfinedProjectRoot(input.projectsRoot, slug),
            provisionRoot: (slug) => provisionConfinedProjectRoot(input.projectsRoot, slug),
          })
        : null,
  }
}
