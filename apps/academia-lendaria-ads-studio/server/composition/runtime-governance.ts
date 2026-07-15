import { readFile } from 'node:fs/promises'
import { Ajv2020, type ErrorObject } from 'ajv/dist/2020.js'
import { parse as parseYaml } from 'yaml'
import {
  parseRuntimeObservabilityConfig,
  type RuntimeObservabilityConfig,
} from '../observability/runtime-observability.js'

export interface RuntimeCompositionGovernance {
  schemaVersion: 1
  observability: { thresholds: RuntimeObservabilityConfig }
}

export async function loadRuntimeGovernance(
  paths: { yaml?: URL; schema?: URL } = {},
): Promise<RuntimeCompositionGovernance> {
  const yamlUrl = paths.yaml ?? new URL('../../data/runtime-governance.yaml', import.meta.url)
  const schemaUrl = paths.schema ?? new URL('../../data/runtime-governance.schema.json', import.meta.url)
  const [source, schemaSource] = await Promise.all([readFile(yamlUrl, 'utf8'), readFile(schemaUrl, 'utf8')])
  const document = parseYaml(source) as unknown
  const schema = JSON.parse(schemaSource) as object
  const ajv = new Ajv2020({ allErrors: true, strict: true })
  const validate = ajv.compile(schema)
  if (!validate(document)) {
    const detail = validate.errors?.map((error: ErrorObject) => `${error.instancePath || '/'} ${error.message}`).join('; ')
    throw new Error(`[runtime governance] schema validation failed: ${detail}`)
  }
  const value = document as { schemaVersion: 1; observability: { thresholds: unknown } }
  return {
    schemaVersion: value.schemaVersion,
    observability: { thresholds: parseRuntimeObservabilityConfig(value.observability.thresholds) },
  }
}
