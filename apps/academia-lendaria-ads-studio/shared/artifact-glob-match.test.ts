import { describe, expect, it } from 'vitest'
import {
  UNKNOWN_ARTIFACT_TYPE,
  matchPathToArtifactType,
  matchPathToArtifactTypeDetailed,
  matchesArtifactGlob,
  resolveArtifactTypeFromPath,
} from './artifact-glob-match.js'

/** Fixture globs covering audit report cases (offerbook slug, DESIGN casing, single-word, emails). */
const FIXTURE_GLOBS = {
  offerbook: ['offerbook.md', 'offerbook-*.md'],
  design: ['DESIGN.md'],
  emails: ['emails/sequencia.md', 'emails/trilhas.md'],
  avatar: ['avatar.md', 'relatorio-avatar.md'],
  copy: ['copy.md'],
  competitorDossier: ['espiao/dossie-*.md', 'dossie-*.md'],
} as const

describe('matchesArtifactGlob', () => {
  it('matches exact and wildcard segments', () => {
    expect(matchesArtifactGlob('offerbook.md', 'offerbook.md')).toBe(true)
    expect(matchesArtifactGlob('offerbook-slug.md', 'offerbook-*.md')).toBe(true)
    expect(matchesArtifactGlob('DESIGN.md', 'DESIGN.md')).toBe(true)
    expect(matchesArtifactGlob('emails/trilhas.md', 'emails/trilhas.md')).toBe(true)
    expect(matchesArtifactGlob('espiao/dossie-acme.md', 'espiao/dossie-*.md')).toBe(true)
  })

  it('is case-sensitive for DESIGN casing', () => {
    expect(matchesArtifactGlob('DESIGN.md', 'DESIGN.md')).toBe(true)
    expect(matchesArtifactGlob('design.md', 'DESIGN.md')).toBe(false)
    expect(matchesArtifactGlob('Design.md', 'DESIGN.md')).toBe(false)
  })

  it('rejects traversal and absolute paths', () => {
    expect(matchesArtifactGlob('../offerbook.md', 'offerbook.md')).toBe(false)
    expect(matchesArtifactGlob('/offerbook.md', 'offerbook.md')).toBe(false)
    expect(matchesArtifactGlob('offerbook.md', '../offerbook.md')).toBe(false)
  })
})

describe('matchPathToArtifactType — path→type matrix (audit 2.1)', () => {
  it('resolves offerbook slug via glob (not camelCase of full name)', () => {
    expect(matchPathToArtifactType(FIXTURE_GLOBS, 'offerbook.md')).toEqual({
      artifactType: 'offerbook',
      patterns: ['offerbook.md'],
    })
    expect(matchPathToArtifactType(FIXTURE_GLOBS, 'offerbook-maquina-de-receita.md')).toEqual({
      artifactType: 'offerbook',
      patterns: ['offerbook-*.md'],
    })
  })

  it('resolves DESIGN.md to design (casing preserved in glob)', () => {
    expect(matchPathToArtifactType(FIXTURE_GLOBS, 'DESIGN.md')?.artifactType).toBe('design')
    expect(matchPathToArtifactType(FIXTURE_GLOBS, 'design.md')).toBeNull()
  })

  it('resolves single-word paths', () => {
    expect(matchPathToArtifactType(FIXTURE_GLOBS, 'avatar.md')?.artifactType).toBe('avatar')
    expect(matchPathToArtifactType(FIXTURE_GLOBS, 'copy.md')?.artifactType).toBe('copy')
  })

  it('resolves emails/trilhas.md when glob present', () => {
    expect(matchPathToArtifactType(FIXTURE_GLOBS, 'emails/trilhas.md')?.artifactType).toBe('emails')
  })

  it('returns null for unmatched paths (unknown — not invented type)', () => {
    expect(matchPathToArtifactType(FIXTURE_GLOBS, 'notes.md')).toBeNull()
    expect(matchPathToArtifactType(FIXTURE_GLOBS, 'metrics.csv')).toBeNull()
    expect(resolveArtifactTypeFromPath(FIXTURE_GLOBS, 'metrics.csv')).toBe(UNKNOWN_ARTIFACT_TYPE)
  })

  it('picks most specific type when multiple globs could match', () => {
    const globs = {
      broad: ['*.md'],
      specific: ['offerbook.md'],
    }
    const detailed = matchPathToArtifactTypeDetailed(globs, 'offerbook.md')
    expect(detailed.candidates.length).toBe(2)
    expect(detailed.match?.artifactType).toBe('specific')
  })
})
