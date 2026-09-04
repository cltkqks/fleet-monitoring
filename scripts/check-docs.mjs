#!/usr/bin/env node
/**
 * 문서 게이트.
 * 필수 제목, 패키지 스크립트, 로컬 Markdown 링크를 검사한다.
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const REQUIRED_HEADINGS = {
  'README.md': [
    '## 이 프로젝트',
    '## 사전 요구 사항',
    '## 로컬 실행',
    '## 검증',
    '## 기술 스택',
    '## 기능',
    '## Mock 데이터',
    '## 한계와 다음 단계',
    '## 데모',
  ],
  'ARCHITECTURE.md': [
    '## 소스 트리',
    '## 데이터 흐름',
    '## 실시간 처리',
    '## 지도와 선택 동기화',
    '## 명령 상태 전이',
    '## 결정과 trade-off',
    '## 실시간 어댑터 교체',
  ],
  'docs/DECISIONS.md': [
    '## ADR-001: 프론트엔드 스택',
    '## ADR-013: 통합 운영자 워크플로와 데스크톱 품질 경계',
  ],
}

const PACKAGE_SCRIPTS_REQUIRED_BY_README = [
  'dev',
  'lint',
  'typecheck',
  'test',
  'build',
  'test:e2e',
  'verify',
  'docs:check',
]

const errors = []

function read(relativePath) {
  return readFileSync(join(root, relativePath), 'utf8')
}

function checkHeadings() {
  for (const [relativePath, headings] of Object.entries(REQUIRED_HEADINGS)) {
    if (!existsSync(join(root, relativePath))) {
      errors.push(`Missing required file ${relativePath}`)
      continue
    }
    const text = read(relativePath)
    for (const heading of headings) {
      if (!text.includes(`\n${heading}\n`) && !text.startsWith(`${heading}\n`)) {
        errors.push(`${relativePath} is missing heading ${heading}`)
      }
    }
  }
}

function checkPackageScripts() {
  const pkg = JSON.parse(read('package.json'))
  if (pkg.name !== 'fleet-monitoring') {
    errors.push(`package.json name is ${pkg.name}, expected fleet-monitoring`)
  }
  const engines = pkg.engines ?? {}
  if (engines.node !== '>=24.18.1 <25') {
    errors.push(`package.json engines.node is ${engines.node}, expected >=24.18.1 <25`)
  }
  if (engines.npm !== '>=11.16.0 <12') {
    errors.push(`package.json engines.npm is ${engines.npm}, expected >=11.16.0 <12`)
  }
  const nvmrc = read('.nvmrc').trim()
  if (nvmrc !== '24.18.1') {
    errors.push(`.nvmrc is ${nvmrc}, expected 24.18.1`)
  }
  for (const name of PACKAGE_SCRIPTS_REQUIRED_BY_README) {
    if (!pkg.scripts?.[name]) {
      errors.push(`package.json is missing script ${name}`)
    }
  }

  const readme = read('README.md')
  for (const name of [
    'npm ci',
    'npm run dev',
    'npm run lint',
    'npm run typecheck',
    'npm run test',
    'npm run build',
    'npm run test:e2e',
    'npm run verify',
  ]) {
    if (!readme.includes(name)) {
      errors.push(`README.md does not mention ${name}`)
    }
  }
  if (!readme.includes('http://localhost:5173/')) {
    errors.push('README.md does not mention http://localhost:5173/')
  }
}

function extractMarkdownHrefs(markdown) {
  const hrefs = []
  const inline = /\[(?:[^\]]*)\]\(([^)]+)\)/g
  let match = inline.exec(markdown)
  while (match) {
    hrefs.push(match[1].trim())
    match = inline.exec(markdown)
  }
  return hrefs
}

function checkLinks(relativePath) {
  const fromDir = dirname(join(root, relativePath))
  const hrefs = extractMarkdownHrefs(read(relativePath))
  for (const href of hrefs) {
    if (
      href.startsWith('http://') ||
      href.startsWith('https://') ||
      href.startsWith('mailto:') ||
      href.startsWith('#')
    ) {
      continue
    }
    const withoutAnchor = href.split('#')[0]
    if (!withoutAnchor) {
      continue
    }
    const target = normalize(resolve(fromDir, withoutAnchor))
    if (!target.startsWith(root)) {
      errors.push(`${relativePath} links outside the repository: ${href}`)
      continue
    }
    if (!existsSync(target)) {
      errors.push(`${relativePath} has a broken link: ${href}`)
    }
  }
}

function main() {
  checkHeadings()
  checkPackageScripts()
  for (const file of ['README.md', 'ARCHITECTURE.md', 'AGENTS.md', 'docs/DECISIONS.md']) {
    if (existsSync(join(root, file))) {
      checkLinks(file)
    }
  }

  if (errors.length > 0) {
    console.error('docs:check FAIL')
    for (const error of errors) {
      console.error(`- ${error}`)
    }
    process.exit(1)
  }

  console.log('docs:check PASS')
}

main()
