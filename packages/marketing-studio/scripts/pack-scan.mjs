import { readdir, readFile } from 'node:fs/promises'
import { resolve, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = resolve(fileURLToPath(new URL('..', import.meta.url)))
const targetRoot = resolve(process.argv[2] ?? resolve(packageRoot, 'runtime'))

const forbiddenNames = /(?:^|\/)(?:\.env(?:\.|$)|node_modules|projetos|brand-packs|\.claude|\.agents)(?:\/|$)/i
const forbiddenPathFragments = /(?:^|\/)(?:Users|home|private|secrets?)(?:\/|$)/i
const secretValuePatterns = [
  /(?:^|["' =:])sk-[A-Za-z0-9_-]{12,}/,
  /(?:^|["' =:])sbp_[A-Za-z0-9_-]{12,}/,
  /eyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/,
  /(?:service[_-]?role|private[_-]?key|secret|password)\s*[=:]\s*["'][^"']{12,}["']/i,
]

async function files(root, prefix = '') {
  const output = []
  for (const entry of (await readdir(root, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) output.push(...await files(resolve(root, entry.name), name))
    else output.push({ path: name, absolute: resolve(root, entry.name) })
  }
  return output
}

const violations = []
for (const file of await files(targetRoot)) {
  if (forbiddenNames.test(file.path) || forbiddenPathFragments.test(file.path)) {
    violations.push(`${file.path}: private path`) 
    continue
  }
  const text = await readFile(file.absolute, 'utf8').catch(() => '')
  for (const pattern of secretValuePatterns) {
    if (pattern.test(text)) {
      violations.push(`${file.path}: secret-like value matched ${pattern}`)
      break
    }
  }
}

if (violations.length) {
  console.error(`Pack scan failed for ${relative(packageRoot, targetRoot)}:`)
  for (const violation of violations) console.error(`- ${violation}`)
  process.exitCode = 1
} else {
  console.log(`Pack scan passed: ${relative(packageRoot, targetRoot)} (${(await files(targetRoot)).length} files, no private data).`)
}
