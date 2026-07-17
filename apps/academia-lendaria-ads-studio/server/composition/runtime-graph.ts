export interface RuntimeCompositionEdge {
  from: string
  to: string
}

export interface RuntimeCompositionGraph {
  nodes: readonly RuntimeCompositionNode[]
  edges: readonly RuntimeCompositionEdge[]
}

export interface RuntimeCompositionNode {
  id: string
  module: string
}

export const RUNTIME_COMPOSITION_GRAPH: RuntimeCompositionGraph = {
  nodes: [
    { id: 'routes:artifact-approval', module: './routes/artifact-approval-routes.ts' },
    { id: 'routes:creative-factory', module: './routes/creative-factory-routes.ts' },
    { id: 'routes:health-bootstrap', module: './routes/health-bootstrap-routes.ts' },
    { id: 'routes:project', module: './routes/project-routes.ts' },
    { id: 'routes:skill-run', module: './routes/skill-run-routes.ts' },
    { id: 'composition:adapters', module: './runtime-adapters.ts' },
    { id: 'composition:admission', module: './runtime-admission.ts' },
    { id: 'composition:app', module: './runtime-composition.ts' },
    { id: 'composition:governance', module: './runtime-governance.ts' },
    { id: 'composition:graph', module: './runtime-graph.ts' },
    { id: 'composition:guards', module: './runtime-guards.ts' },
    { id: 'composition:lifecycle', module: './runtime-lifecycle.ts' },
    { id: 'composition:recovery', module: './runtime-recovery.ts' },
    { id: 'composition:scheduler', module: './runtime-scheduler.ts' },
    { id: 'domain:artifact-approval', module: '../artifact-approval.ts' },
    { id: 'privacy:evidence', module: '../evidence-privacy.ts' },
    { id: 'domain:skill-events', module: '../jobs/events.ts' },
    { id: 'domain:skill-worker', module: '../jobs/skill-run-worker.ts' },
    { id: 'domain:skill-store', module: '../jobs/store.ts' },
    { id: 'port:local-skill-runner', module: '../local-skill-runner.ts' },
    { id: 'observability:runtime', module: '../observability/runtime-observability.ts' },
  ],
  edges: [
    { from: 'domain:skill-worker', to: 'privacy:evidence' },
    { from: 'domain:skill-worker', to: 'domain:skill-events' },
    { from: 'domain:skill-worker', to: 'domain:skill-store' },
    { from: 'domain:skill-worker', to: 'port:local-skill-runner' },
    { from: 'domain:skill-store', to: 'privacy:evidence' },
    { from: 'port:local-skill-runner', to: 'privacy:evidence' },
    { from: 'observability:runtime', to: 'privacy:evidence' },
    { from: 'routes:artifact-approval', to: 'domain:artifact-approval' },
    { from: 'routes:artifact-approval', to: 'composition:guards' },
    { from: 'routes:creative-factory', to: 'domain:skill-store' },
    { from: 'routes:creative-factory', to: 'composition:guards' },
    { from: 'routes:health-bootstrap', to: 'composition:guards' },
    { from: 'routes:project', to: 'composition:guards' },
    { from: 'routes:skill-run', to: 'domain:skill-events' },
    { from: 'routes:skill-run', to: 'domain:skill-worker' },
    { from: 'routes:skill-run', to: 'domain:skill-store' },
    { from: 'routes:skill-run', to: 'observability:runtime' },
    { from: 'routes:skill-run', to: 'composition:admission' },
    { from: 'routes:skill-run', to: 'composition:guards' },
    { from: 'routes:skill-run', to: 'composition:scheduler' },
    { from: 'composition:adapters', to: 'domain:artifact-approval' },
    { from: 'composition:adapters', to: 'domain:skill-events' },
    { from: 'composition:adapters', to: 'domain:skill-store' },
    { from: 'composition:adapters', to: 'port:local-skill-runner' },
    { from: 'composition:admission', to: 'domain:skill-store' },
    { from: 'composition:admission', to: 'composition:lifecycle' },
    { from: 'composition:app', to: 'domain:artifact-approval' },
    { from: 'composition:app', to: 'domain:skill-events' },
    { from: 'composition:app', to: 'domain:skill-worker' },
    { from: 'composition:app', to: 'domain:skill-store' },
    { from: 'composition:app', to: 'port:local-skill-runner' },
    { from: 'composition:app', to: 'observability:runtime' },
    { from: 'composition:app', to: 'routes:artifact-approval' },
    { from: 'composition:app', to: 'routes:creative-factory' },
    { from: 'composition:app', to: 'routes:health-bootstrap' },
    { from: 'composition:app', to: 'routes:project' },
    { from: 'composition:app', to: 'routes:skill-run' },
    { from: 'composition:app', to: 'composition:adapters' },
    { from: 'composition:app', to: 'composition:governance' },
    { from: 'composition:app', to: 'composition:graph' },
    { from: 'composition:app', to: 'composition:guards' },
    { from: 'composition:app', to: 'composition:recovery' },
    { from: 'composition:app', to: 'composition:scheduler' },
    { from: 'composition:governance', to: 'observability:runtime' },
    { from: 'composition:recovery', to: 'domain:artifact-approval' },
    { from: 'composition:recovery', to: 'domain:skill-store' },
    { from: 'composition:recovery', to: 'observability:runtime' },
    { from: 'composition:recovery', to: 'composition:scheduler' },
    { from: 'composition:scheduler', to: 'domain:skill-worker' },
    { from: 'composition:scheduler', to: 'composition:lifecycle' },
  ],
}

export function validateRuntimeCompositionGraph(graph: RuntimeCompositionGraph): { ok: true } | { ok: false; reason: string } {
  const nodes = new Set(graph.nodes.map((node) => node.id))
  for (const edge of graph.edges) {
    if (!nodes.has(edge.from) || !nodes.has(edge.to)) return { ok: false, reason: `unknown node in ${edge.from} -> ${edge.to}` }
    if (edge.from.startsWith('domain:') && edge.to.startsWith('adapter:')) {
      return { ok: false, reason: `domain depends on concrete adapter: ${edge.from} -> ${edge.to}` }
    }
  }
  const adjacency = new Map<string, string[]>()
  for (const node of graph.nodes) adjacency.set(node.id, [])
  for (const edge of graph.edges) adjacency.get(edge.from)!.push(edge.to)
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const visit = (node: string): boolean => {
    if (visiting.has(node)) return false
    if (visited.has(node)) return true
    visiting.add(node)
    for (const next of adjacency.get(node) ?? []) if (!visit(next)) return false
    visiting.delete(node)
    visited.add(node)
    return true
  }
  for (const node of graph.nodes) if (!visit(node.id)) return { ok: false, reason: `cycle detected at ${node.id}` }
  return { ok: true }
}
