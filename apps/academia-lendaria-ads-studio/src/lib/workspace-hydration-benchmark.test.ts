/// <reference types="node" />

import { describe, expect, it } from 'vitest';
import {
  parseBenchmarkSizes,
  runWorkspaceHydrationBenchmark,
} from '../../scripts/workspace-hydration-benchmark';

describe('workspace hydration executable benchmark', () => {
  it('mede requests, bytes serializados e duração real em fixture escalável', async () => {
    const sizes = parseBenchmarkSizes(process.env.WORKSPACE_BENCHMARK_SIZES);
    const results = [];
    for (const size of sizes) results.push(await runWorkspaceHydrationBenchmark(size));

    for (const result of results) {
      expect(result.before.requests).toBe(1 + (5 * result.projects));
      expect(result.afterOverview.requests).toBe(6);
      expect(result.onDemandDetail.requests).toBe(2);
      expect(result.afterOverview.bytes).toBeLessThan(result.before.bytes);
      expect(result.before.durationMs).toBeGreaterThanOrEqual(0);
      expect(result.afterOverview.durationMs).toBeGreaterThanOrEqual(0);
    }

    process.stdout.write(`${JSON.stringify({ fixture: 'synthetic-v1', results }, null, 2)}\n`);
  });
});
