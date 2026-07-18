/**
 * Shared isomorphic path → artifactType recognition via artifactGlobs.
 * STORY-23.W1.2 — pure module (no node:/DOM). Used by intake, project-status and client readiness.
 */

export type ArtifactGlobMap = Readonly<Record<string, readonly string[]>>

export interface PathArtifactMatch {
  artifactType: string
  patterns: string[]
}

export interface PathArtifactMatchResult {
  match: PathArtifactMatch | null
  /** All types whose globs matched the path (length > 1 means ambiguity resolved by specificity). */
  candidates: PathArtifactMatch[]
}

function matchArtifactSegment(value: string, pattern: string): boolean {
  if (value.includes('/') || pattern.includes('/')) return false
  let previous = Array(pattern.length + 1).fill(false) as boolean[]
  previous[0] = true
  for (let patternIndex = 1; patternIndex <= pattern.length; patternIndex += 1) {
    if (pattern[patternIndex - 1] === '*') previous[patternIndex] = previous[patternIndex - 1]!
  }
  for (let valueIndex = 1; valueIndex <= value.length; valueIndex += 1) {
    const current = Array(pattern.length + 1).fill(false) as boolean[]
    for (let patternIndex = 1; patternIndex <= pattern.length; patternIndex += 1) {
      const token = pattern[patternIndex - 1]
      if (token === '*') current[patternIndex] = current[patternIndex - 1]! || previous[patternIndex]!
      else if (token === '?' || token === value[valueIndex - 1]) current[patternIndex] = previous[patternIndex - 1]!
    }
    previous = current
  }
  return previous[pattern.length]!
}

/**
 * Glob match for relative POSIX paths. Supports `*` / `?` per segment and `**` as a full segment.
 * Rejects malformed patterns that embed `**` inside a segment or end with a lone `**` as last segment only when
 * that segment is exactly `**` and is the final segment (allowed for recursive match).
 */
export function matchesArtifactGlob(relativePath: string, pattern: string): boolean {
  if (!relativePath || !pattern || relativePath.includes('\\') || pattern.includes('\\')) return false
  if (relativePath.startsWith('/') || pattern.startsWith('/')) return false
  if (relativePath.split('/').some((part) => part === '' || part === '.' || part === '..')) return false
  if (pattern.split('/').some((part) => part === '' || part === '.' || part === '..')) return false
  if (pattern.split('/').some((part) => part !== '**' && part.includes('**'))) return false

  const valueSegments = relativePath.split('/')
  const patternSegments = pattern.split('/')
  const memo = new Map<string, boolean>()
  const matches = (valueIndex: number, patternIndex: number): boolean => {
    const key = `${valueIndex}:${patternIndex}`
    const known = memo.get(key)
    if (known != null) return known
    let result: boolean
    if (patternIndex === patternSegments.length) result = valueIndex === valueSegments.length
    else if (patternSegments[patternIndex] === '**') {
      result = matches(valueIndex, patternIndex + 1)
        || (valueIndex < valueSegments.length && matches(valueIndex + 1, patternIndex))
    } else {
      result = valueIndex < valueSegments.length
        && matchArtifactSegment(valueSegments[valueIndex]!, patternSegments[patternIndex]!)
        && matches(valueIndex + 1, patternIndex + 1)
    }
    memo.set(key, result)
    return result
  }
  return matches(0, 0)
}

function specificityScore(patterns: readonly string[]): number {
  // Prefer longer literal patterns (fewer wildcards) as more specific.
  return patterns.reduce((score, pattern) => {
    const wildcards = (pattern.match(/[*?]/g) ?? []).length
    return Math.max(score, pattern.length * 4 - wildcards * 10)
  }, 0)
}

/**
 * Match a relative path against artifactGlobs. Returns the canonical artifactType
 * (or null when unmatched). On multi-type hits, picks the most specific pattern set
 * and ties on lexicographic artifactType for determinism.
 */
export function matchPathToArtifactType(
  globs: ArtifactGlobMap,
  path: string,
): PathArtifactMatch | null {
  return matchPathToArtifactTypeDetailed(globs, path).match
}

export function matchPathToArtifactTypeDetailed(
  globs: ArtifactGlobMap,
  path: string,
): PathArtifactMatchResult {
  const candidates: PathArtifactMatch[] = []
  for (const artifactType of Object.keys(globs).sort((a, b) => a.localeCompare(b))) {
    const declared = globs[artifactType] ?? []
    const patterns = declared.filter((pattern) => matchesArtifactGlob(path, pattern))
    if (patterns.length > 0) {
      candidates.push({ artifactType, patterns: [...patterns].sort((a, b) => a.localeCompare(b)) })
    }
  }
  if (candidates.length === 0) return { match: null, candidates }
  candidates.sort((left, right) => {
    const scoreDiff = specificityScore(right.patterns) - specificityScore(left.patterns)
    if (scoreDiff !== 0) return scoreDiff
    return left.artifactType.localeCompare(right.artifactType)
  })
  return { match: candidates[0]!, candidates }
}

/** Stable unknown marker for paths that do not match any declared glob. */
export const UNKNOWN_ARTIFACT_TYPE = 'unknown' as const

export function resolveArtifactTypeFromPath(
  globs: ArtifactGlobMap,
  path: string,
): string {
  return matchPathToArtifactType(globs, path)?.artifactType ?? UNKNOWN_ARTIFACT_TYPE
}
