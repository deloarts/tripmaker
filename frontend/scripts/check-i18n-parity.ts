/**
 * i18n key-parity gate.
 *
 * The first language of the registry (src/core/i18n/locales.ts) is the
 * fallback, so a key missing there renders as a raw key path, and a key
 * missing in another language silently shows the fallback's text. Both fail:
 * every key exists in every registered language, in the core files and in
 * every feature module (src/features/<feature>/locales) alike. A locale file
 * of a language that is not registered fails too, because nothing loads it.
 * A feature module must not define a top-level namespace that the core file
 * or another module already defines. Every permission needs a label, and so
 * does every value of the backend that is shown through a computed key
 * (backendLabels.ts).
 *
 * Run: npm run check:i18n
 */
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { ALL_PERMISSIONS } from '../src/core/auth/permissions'
import { FALLBACK_LOCALE, LOCALES, localeCodes } from '../src/core/i18n/locales'
import { fileNameOf, mergeMessages, type Messages } from '../src/core/i18n/messages'
import { enumProblems, labelKeys } from './backendLabels'

const srcDir = join(import.meta.dirname, '../src')
const problems: string[] = [...enumProblems]

function keys(messages: Messages, prefix = ''): string[] {
  return Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return value && typeof value === 'object' ? keys(value as Messages, path) : [path]
  })
}

/** Reports the files of a locale folder that do not match the registry. */
function checkFiles(folder: string): void {
  const files = readdirSync(join(srcDir, folder)).map((file) => fileNameOf(file))
  const codes: string[] = localeCodes()
  problems.push(
    ...codes.filter((code) => !files.includes(code)).map((code) => `${folder}/${code}.ts is missing`),
    ...files
      .filter((file) => !codes.includes(file))
      .map((file) => `${folder}/${file}.ts belongs to no registered language`),
  )
}

const featureFolders = readdirSync(join(srcDir, 'features'))
  .sort()
  .filter((feature) => existsSync(join(srcDir, 'features', feature, 'locales')))

checkFiles('core/i18n/locales')
for (const feature of featureFolders) checkFiles(`features/${feature}/locales`)

const keysByLocale = new Map<string, Set<string>>()
for (const locale of LOCALES) {
  const modules: Record<string, Messages> = {}
  for (const feature of featureFolders) {
    const file = join(srcDir, 'features', feature, 'locales', `${locale.code}.ts`)
    if (existsSync(file)) modules[feature] = ((await import(file)) as { default: Messages }).default
  }
  const { messages, collisions } = mergeMessages(locale.messages(), modules)
  problems.push(...collisions.map((c) => `${locale.code}: namespace defined twice: ${c}`))
  keysByLocale.set(locale.code, new Set(keys(messages)))
}

const allKeys = new Set([...keysByLocale.values()].flatMap((set) => [...set]))
const computedKeys = [...ALL_PERMISSIONS.map((p) => `permissions.${p.replace(':', '_')}`), ...labelKeys]
for (const [code, own] of keysByLocale) {
  problems.push(
    ...[...allKeys].filter((key) => !own.has(key)).map((key) => `${code} is missing ${key}`),
    ...computedKeys.filter((key) => !own.has(key)).map((key) => `${code} has no text for ${key}`),
  )
}

if (problems.length) {
  console.error([...new Set(problems)].join('\n'))
  process.exit(1)
}
console.log(
  `i18n parity OK (${LOCALES.length} languages, ${keysByLocale.get(FALLBACK_LOCALE)!.size} keys, ` +
    `${featureFolders.length} feature modules).`,
)
