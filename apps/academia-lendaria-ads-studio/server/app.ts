/**
 * Stable application factory facade.
 *
 * Concrete stores, workers, route wiring, lifecycle and telemetry live behind
 * the explicit composition boundary. Keeping this module dependency-free makes
 * accidental adapter imports visible during review and preserves the public API.
 */
import type { FastifyInstance } from 'fastify'
import {
  composeRuntimeApplication,
  type BuildAppOptions,
} from './composition/runtime-composition.js'

export type { BuildAppOptions } from './composition/runtime-composition.js'

export function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  return composeRuntimeApplication(options)
}
