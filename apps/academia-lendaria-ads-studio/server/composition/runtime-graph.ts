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
    { id: 'composition:app', module: './runtime-composition.ts' },
    { id: 'composition:routes:health-bootstrap', module: './routes/health-bootstrap-routes.ts' },
    { id: 'composition:routes:project', module: './routes/project-routes.ts' },
    { id: 'composition:routes:artifact-approval', module: './routes/artifact-approval-routes.ts' },
    { id: 'composition:routes:creative-factory', module: './routes/creative-factory-routes.ts' },
    { id: 'composition:routes:skill-run', module: './routes/skill-run-routes.ts' },
    { id: 'composition:guards', module: './runtime-guards.ts' },
    { id: 'composition:admission', module: './runtime-admission.ts' },
    { id: 'composition:recovery', module: './runtime-recovery.ts' },
    { id: 'composition:scheduler', module: './runtime-scheduler.ts' },
    { id: 'composition:adapters', module: './runtime-adapters.ts' },
    { id: 'composition:governance', module: './runtime-governance.ts' },
    { id: 'observability:runtime', module: '../observability/runtime-observability.ts' },
    { id: 'port:skill-job-store', module: '../jobs/store.ts' },
    { id: 'port:skill-runner', module: '../local-skill-runner.ts' },
    { id: 'port:evidence-redactor', module: '../evidence-privacy.ts' },
    { id: 'domain:skill-run-worker', module: '../jobs/skill-run-worker.ts' },
    { id: 'domain:artifact-approval', module: '../artifact-approval.ts' },
  ],
  edges: [
    { from: 'composition:app', to: 'composition:routes:health-bootstrap' },
    { from: 'composition:app', to: 'composition:routes:project' },
    { from: 'composition:app', to: 'composition:routes:artifact-approval' },
    { from: 'composition:app', to: 'composition:routes:creative-factory' },
    { from: 'composition:app', to: 'composition:routes:skill-run' },
    { from: 'composition:app', to: 'composition:guards' },
    { from: 'composition:app', to: 'composition:recovery' },
    { from: 'composition:app', to: 'composition:scheduler' },
    { from: 'composition:app', to: 'composition:adapters' },
    { from: 'composition:app', to: 'composition:governance' },
    { from: 'composition:app', to: 'observability:runtime' },
    { from: 'composition:routes:skill-run', to: 'port:skill-job-store' },
    { from: 'composition:routes:skill-run', to: 'composition:admission' },
    { from: 'composition:scheduler', to: 'domain:skill-run-worker' },
    { from: 'domain:skill-run-worker', to: 'port:skill-job-store' },
    { from: 'domain:skill-run-worker', to: 'port:skill-runner' },
    { from: 'observability:runtime', to: 'port:evidence-redactor' },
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
