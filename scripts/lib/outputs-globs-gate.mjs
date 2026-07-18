/**
 * Build gate (23.W1.5 / audit 2.6): fail closed when catalog primaryArtifacts
 * and unlock-rules artifactGlobs diverge — type-level bi-direction, no SKILL.md parse.
 */

/**
 * @param {string} label
 * @param {{ skills?: Array<{ id: string, primaryArtifacts?: string[], outputs?: unknown }> }} skillCatalog
 * @param {{ artifactGlobs?: Record<string, string[]>, skills?: Record<string, {
 *   primaryArtifacts?: string[],
 *   requiredArtifacts?: string[],
 *   recommendedArtifacts?: string[],
 * }> }} unlockRules
 * @returns {string[]} error messages (empty = pass)
 */
export function collectOutputsGlobsMismatches(label, skillCatalog, unlockRules) {
  const globs = unlockRules.artifactGlobs ?? {};
  const errors = [];
  const referenced = new Set();

  for (const skill of skillCatalog.skills ?? []) {
    const primary = skill.primaryArtifacts ?? [];
    if (!Array.isArray(primary)) {
      errors.push(`${label}: skill ${skill.id} primaryArtifacts must be an array`);
      continue;
    }
    for (const type of primary) {
      referenced.add(type);
      const patterns = globs[type];
      if (!Array.isArray(patterns) || patterns.length === 0) {
        errors.push(
          `${label}: skill ${skill.id} declares primaryArtifact "${type}" without artifactGlobs patterns`,
        );
      }
    }
    if (primary.length > 0 && !Array.isArray(skill.outputs)) {
      errors.push(`${label}: skill ${skill.id} has primaryArtifacts but outputs is not an array`);
    }
  }

  for (const [skillId, rule] of Object.entries(unlockRules.skills ?? {})) {
    const catalogSkill = (skillCatalog.skills ?? []).find((entry) => entry.id === skillId);
    const rulePrimary = [...(rule.primaryArtifacts ?? [])].sort();
    const catalogPrimary = [...(catalogSkill?.primaryArtifacts ?? [])].sort();
    if (catalogSkill && rulePrimary.join('|') !== catalogPrimary.join('|')) {
      errors.push(
        `${label}: skill ${skillId} primaryArtifacts diverge catalog=[${catalogPrimary.join(',')}] rules=[${rulePrimary.join(',')}]`,
      );
    }
    for (const type of [
      ...(rule.primaryArtifacts ?? []),
      ...(rule.requiredArtifacts ?? []),
      ...(rule.recommendedArtifacts ?? []),
    ]) {
      referenced.add(type);
      const patterns = globs[type];
      if (!Array.isArray(patterns) || patterns.length === 0) {
        errors.push(
          `${label}: rule ${skillId} references artifact "${type}" without artifactGlobs patterns`,
        );
      }
    }
  }

  for (const [type, patterns] of Object.entries(globs)) {
    if (!Array.isArray(patterns) || patterns.length === 0) {
      errors.push(`${label}: artifactGlobs.${type} is empty (glob without usable patterns)`);
      continue;
    }
    // projectBrief is infrastructure, not a skill primary output — allowed without skill ref.
    if (type === 'projectBrief') continue;
    if (!referenced.has(type)) {
      errors.push(
        `${label}: artifactGlobs.${type} has no catalog/rules skill reference (orphan glob / vice-versa)`,
      );
    }
  }

  return errors;
}

export function assertOutputsGlobsConsistency(label, skillCatalog, unlockRules) {
  const errors = collectOutputsGlobsMismatches(label, skillCatalog, unlockRules);
  if (errors.length > 0) {
    throw new Error(
      `outputs×artifactGlobs mismatch (${errors.length}) in ${label}:\n- ${errors.join('\n- ')}`,
    );
  }
}
