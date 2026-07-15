export interface RuntimeCompositionEdge {
  from: string
  to: string
}

export interface RuntimeCompositionGraph {
  nodes: readonly string[]
  edges: readonly RuntimeCompositionEdge[]
}

export const RUNTIME_COMPOSITION_GRAPH: RuntimeCompositionGraph = {
  nodes: [
    'composition:app',
    'composition:routes',
    'composition:lifecycle',
    'port:skill-job-store',
    'port:skill-runner',
    'port:evidence-redactor',
    'adapter:supabase-skill-job-store',
    'adapter:in-memory-skill-job-store',
    'adapter:local-skill-runner',
    'domain:skill-run-worker',
    'domain:artifact-approval',
  ],
  edges: [
    { from: 'composition:app', to: 'composition:routes' },
    { from: 'composition:app', to: 'composition:lifecycle' },
    { from: 'composition:app', to: 'adapter:supabase-skill-job-store' },
    { from: 'composition:app', to: 'adapter:in-memory-skill-job-store' },
    { from: 'composition:app', to: 'adapter:local-skill-runner' },
    { from: 'composition:routes', to: 'port:skill-job-store' },
    { from: 'composition:lifecycle', to: 'domain:skill-run-worker' },
    { from: 'domain:skill-run-worker', to: 'port:skill-job-store' },
    { from: 'domain:skill-run-worker', to: 'port:skill-runner' },
    { from: 'domain:artifact-approval', to: 'port:evidence-redactor' },
  ],
}

export function validateRuntimeCompositionGraph(graph: RuntimeCompositionGraph): { ok: true } | { ok: false; reason: string } {
  const nodes = new Set(graph.nodes)
  for (const edge of graph.edges) {
    if (!nodes.has(edge.from) || !nodes.has(edge.to)) return { ok: false, reason: `unknown node in ${edge.from} -> ${edge.to}` }
    if (edge.from.startsWith('domain:') && edge.to.startsWith('adapter:')) {
      return { ok: false, reason: `domain depends on concrete adapter: ${edge.from} -> ${edge.to}` }
    }
  }
  const adjacency = new Map<string, string[]>()
  for (const node of graph.nodes) adjacency.set(node, [])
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
  for (const node of graph.nodes) if (!visit(node)) return { ok: false, reason: `cycle detected at ${node}` }
  return { ok: true }
}
