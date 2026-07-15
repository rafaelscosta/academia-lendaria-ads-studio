/// <reference types="node" />

import { describe, expect, it } from 'vitest';
import {
  parseBenchmarkSizes,
  runWorkspaceHydrationBenchmark,
} from '../../scripts/workspace-hydration-benchmark';

describe('workspace hydration executable benchmark', () => {
  it('mede projeções lógicas, requests físicos, bytes e duração incluindo paginação acima de 1.000', async () => {
    const sizes = parseBenchmarkSizes(process.env.WORKSPACE_BENCHMARK_SIZES);
    const results = [];
    for (const size of sizes) results.push(await runWorkspaceHydrationBenchmark(size));

    for (const result of results) {
      // O adapter pede uma página vazia de confirmação quando N é múltiplo
      // exato de 1.000; para os demais tamanhos, a última página já é parcial.
      const projectionPages = Math.floor(result.projects / 1_000) + 1;
      expect(result.before.logicalQueries).toBe(1 + (5 * result.projects));
      expect(result.before.requests).toBe(projectionPages + (5 * result.projects));
      expect(result.afterOverview.logicalQueries).toBe(6);
      expect(result.afterOverview.requests).toBe(6 * projectionPages);
      expect(result.onDemandDetail.logicalQueries).toBe(2);
      expect(result.onDemandDetail.requests).toBe(2);
      expect(result.afterOverview.bytes).toBeLessThan(result.before.bytes);
      expect(result.before.durationMs).toBeGreaterThanOrEqual(0);
      expect(result.afterOverview.durationMs).toBeGreaterThanOrEqual(0);
    }

    const abovePostgrestLimit = results.find((result) => result.projects === 1_005);
    expect(abovePostgrestLimit).toMatchObject({
      before: { logicalQueries: 5_026, requests: 5_027 },
      afterOverview: { logicalQueries: 6, requests: 12 },
      onDemandDetail: { logicalQueries: 2, requests: 2 },
    });

    process.stdout.write(`${JSON.stringify({ fixture: 'synthetic-v1', results }, null, 2)}\n`);
  });
});
