#!/usr/bin/env node
// Проверка на секреты (API-ключи, токены, приватные ключи) перед коммитом.
// По умолчанию проверяет файлы, подготовленные к коммиту (git add).
// С флагом --all проверяет все файлы репозитория.
import { execSync } from 'node:child_process'

const all = process.argv.includes('--all')
const git = (cmd) => execSync(`git ${cmd}`, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

const files = (all
  ? git('ls-files')
  : git('diff --cached --name-only --diff-filter=ACMR')
).split('\n').filter(Boolean)

const BAD_NAMES = [
  /(^|\/)\.env(\.|$)(?!example$)/,
  /\.(pem|key|p12|pfx)$/,
  /(^|\/)id_(rsa|ed25519)/,
  /(^|\/)(credentials|secrets)[^/]*\.json$/,
  /(^|\/)the-app-backup-[^/]*\.json$/,
]

const PATTERNS = [
  ['ключ AWS', /AKIA[0-9A-Z]{16}/],
  ['ключ OpenAI / Anthropic', /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}/],
  ['токен GitHub', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})/],
  ['ключ Google', /AIza[0-9A-Za-z_-]{35}/],
  ['токен Slack', /xox[abprs]-[A-Za-z0-9-]{10,}/],
  ['приватный ключ', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['секрет в коде', /\b(?:api[_-]?key|secret|access[_-]?token|auth[_-]?token|password)\b["']?\s*[:=]\s*["'][^"'\s]{12,}["']/i],
  ['секрет в переменной VITE_ (попадёт в публичный сайт)', /\bVITE_[A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD)\b/],
]

const SKIP = [/\.(png|jpe?g|gif|webp|ico|woff2?)$/i, /^package-lock\.json$/, /^scripts\/check-secrets\.mjs$/]

const problems = []
for (const f of files) {
  if (BAD_NAMES.some((re) => re.test(f))) {
    problems.push(`${f}: файл такого типа нельзя коммитить (секреты или личные данные)`)
    continue
  }
  if (SKIP.some((re) => re.test(f))) continue
  let text
  try {
    text = all ? git(`show HEAD:"${f}"`) : git(`show :"${f}"`)
  } catch {
    continue
  }
  text.split('\n').forEach((line, i) => {
    for (const [name, re] of PATTERNS) {
      if (re.test(line)) problems.push(`${f}:${i + 1}: похоже на ${name}`)
    }
  })
}

if (problems.length) {
  console.error('\n⛔ Коммит остановлен: найдено похожее на секрет.\n')
  for (const p of problems) console.error('  - ' + p)
  console.error('\nУберите секрет из файла. Этому проекту ключи не нужны вообще.\n')
  process.exit(1)
}
console.log(`✓ Проверка на секреты: чисто (${files.length} файлов)`)
