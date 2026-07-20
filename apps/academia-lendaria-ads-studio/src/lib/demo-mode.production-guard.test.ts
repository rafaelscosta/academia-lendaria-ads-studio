import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

/**
 * Static guard (finding 6.4): production builds must not enable demo auth
 * and must not export a live demo password string when PROD.
 */
describe('demo password production guard (finding 6.4)', () => {
  const source = readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), 'demo-mode.ts'),
    'utf8',
  )

  it('disables DEMO_AUTH_ENABLED on production builds', () => {
    expect(source).toMatch(/isProductionBuild/)
    expect(source).toMatch(/!isProductionBuild/)
    expect(source).toMatch(/DEMO_AUTH_ENABLED/)
  })

  it('empties DEMO_PASSWORD when production', () => {
    expect(source).toMatch(/DEMO_PASSWORD = isProductionBuild \? '' : 'adsfactory'/)
  })

  it('login-form never shows demo credentials in PROD', () => {
    const login = readFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), '../components/login-form.tsx'),
      'utf8',
    )
    expect(login).toMatch(/import\.meta\.env\.PROD/)
    expect(login).toMatch(/showDemoCredentials/)
  })
})
