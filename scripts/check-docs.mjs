#!/usr/bin/env node
/**
 * Documentation gate.
 * Checks required headings, package scripts, and local Markdown links.
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const REQUIRED_HEADINGS = {
  'README.md': [
    '## This project',
    '## Prerequisites',
    '## Local run',
    '## Verification',
    '## Tech stack',
    '## Features',
    '## Mock data',
    '## Limits and next steps',
    '## Demo',
  ],
  'ARCHITECTURE.md': [
    '## Source tree',
    '## Data flow',
    '## Live processing',
    '## Map and selection sync',
    '## Command state transitions',
    '## Decisions and trade-offs',
    '## Replacing the live adapter',
  ],
  'docs/DECISIONS.md': [
    '## ADR-001: Frontend stack',
    '## ADR-013: Integrated operator workflow and desktop quality boundary',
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
