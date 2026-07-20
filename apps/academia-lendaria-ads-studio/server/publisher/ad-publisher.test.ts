import { describe, expect, it } from 'vitest';
import {
  META_WRITE_FAIL_CLOSED_MESSAGE,
  MetaCliPublisher,
  NotImplementedInSkeleton,
} from './ad-publisher.js';

describe('MetaCliPublisher fail-closed writes (23.W4.5 / 4.8)', () => {
  const publisher = new MetaCliPublisher({ adapterPath: '/non/existent/meta-ads.js' });

  it('exports a fail-closed message that never claims real Marketing API publish', () => {
    expect(META_WRITE_FAIL_CLOSED_MESSAGE).toMatch(/fail-closed/i);
    expect(META_WRITE_FAIL_CLOSED_MESSAGE).toMatch(/manual/i);
    expect(META_WRITE_FAIL_CLOSED_MESSAGE.toLowerCase()).not.toMatch(/campanha criada|ads no ar|publicada com sucesso/);
    expect(META_WRITE_FAIL_CLOSED_MESSAGE).toMatch(/4\.9|ADR/i);
  });

  it.each([
    ['createCampaign', () => publisher.createCampaign()],
    ['createAdset', () => publisher.createAdset()],
    ['createCreative', () => publisher.createCreative()],
    ['createAd', () => publisher.createAd()],
    ['confirm', () => publisher.confirm()],
  ] as const)('%s throws NotImplementedInSkeleton without mutating Meta', async (method, invoke) => {
    await expect(invoke()).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(NotImplementedInSkeleton);
      const typed = err as NotImplementedInSkeleton;
      expect(typed.name).toBe('NotImplementedInSkeleton');
      expect(typed.code).toBe('META_WRITE_FAIL_CLOSED');
      expect(typed.failClosed).toBe(true);
      expect(typed.method).toBe(method);
      expect(typed.message).toContain(META_WRITE_FAIL_CLOSED_MESSAGE);
      expect(typed.message).toContain(method);
      expect(typed.message.toLowerCase()).not.toMatch(/campanha criada|successfully published/);
      return true;
    });
  });

  it('does not import or call Marketing API write endpoints in module surface', async () => {
    // Static contract: write methods always reject; check may run but is read-only.
    // Guarantees AC3: no createCampaign/Adset/Ad implementation is added.
    const source = await import('node:fs').then((fs) =>
      fs.readFileSync(new URL('./ad-publisher.ts', import.meta.url), 'utf8'),
    );
    expect(source).toMatch(/NotImplementedInSkeleton/);
    expect(source).toMatch(/META_WRITE_FAIL_CLOSED/);
    expect(source).not.toMatch(/graph\.facebook\.com/);
    expect(source).not.toMatch(/\/act_\d+\/campaigns/);
    expect(source).not.toMatch(/fetch\s*\(\s*['"`].*campaign/);
    // create* bodies must throw only
    for (const method of ['createCampaign', 'createAdset', 'createCreative', 'createAd', 'confirm']) {
      expect(source).toMatch(new RegExp(`async ${method}\\([\\s\\S]*?throw new NotImplementedInSkeleton`));
    }
  });
});
