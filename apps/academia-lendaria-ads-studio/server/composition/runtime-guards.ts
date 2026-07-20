import type { FastifyReply, FastifyRequest } from 'fastify'
import { LOCAL_RUNNER_TOKEN_HEADER, authorizeLocalRunnerRequest } from '../local-runner-security.js'

export type GuardName = 'bootstrap' | 'skillRun' | 'creativeFactory' | 'approval' | 'projectProvisioning' | 'projectIntake' | 'projectStatus' | 'humanReviewTimeline' | 'environment' | 'projectsRoot'

interface GuardContract {
  loopbackCode: string
  disabledCode: string
  disabledMessage: string
  enabled: boolean
}

export type RuntimeGuards = Record<GuardName, (request: FastifyRequest, reply: FastifyReply) => boolean>

function isLoopback(request: FastifyRequest): boolean {
  const address = request.ip.replace(/^::ffff:/, '')
  return address === '127.0.0.1' || address === '::1'
}

export function createRuntimeGuards(options: {
  token: string | null
  contracts: Record<GuardName, GuardContract>
}): RuntimeGuards {
  const entries = Object.entries(options.contracts).map(([name, contract]) => {
    const guard = (request: FastifyRequest, reply: FastifyReply): boolean => {
      if (!isLoopback(request)) {
        reply.status(403).send({ code: contract.loopbackCode, message: 'Este recurso só está disponível localmente.' })
        return false
      }
      if (!contract.enabled || !options.token) {
        reply.status(503).send({ code: contract.disabledCode, message: contract.disabledMessage })
        return false
      }
      const supplied = request.headers[LOCAL_RUNNER_TOKEN_HEADER]
      const auth = authorizeLocalRunnerRequest(Array.isArray(supplied) ? supplied[0] : supplied, options.token)
      if (!auth.ok) {
        reply.status(auth.status).send({ code: auth.code, message: auth.message })
        return false
      }
      return true
    }
    return [name, guard]
  })
  return Object.fromEntries(entries) as RuntimeGuards
}
