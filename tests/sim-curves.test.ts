import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { coreScenes } from '../src/sim/core'
import { systemsScenes } from '../src/sim/systems'

test('responsive plots keep a continuous data line through the last sample', () => {
  const scenes = { ...coreScenes, ...systemsScenes }
  for (const [id, group, line, endpoint] of [
    ['k2.2', 'core', 'sc-draw', /H500"/],
    ['k5.8', 'core', 'sc-draw', /L540 [\d.]+"/],
    ['k10.1', 'systems', 'ss-data-line', / 100,[\d.]+"/],
    ['k11.3', 'systems', 'ss-data-line', / 100,[\d.]+"/],
  ] as const) {
    const html = renderToStaticMarkup(createElement(scenes[id]))
    const curve = html.match(new RegExp(`<(?:path|polyline) [^>]*class="${line}"[^>]*>`))?.[0]
    assert.ok(curve, id)
    assert.match(curve, endpoint, id)
    // Dashes on non-scaling strokes repeat or truncate when the SVG stretches.
    const css = readFileSync(new URL(`../src/sim/${group}/${group}.css`, import.meta.url), 'utf8')
    const rules = css.match(new RegExp(`\\.${line}\\s*\\{[^}]*\\}`, 'g'))
    assert.ok(rules, id)
    assert.doesNotMatch(curve + rules.join(''), /stroke-dasharray|pathLength/i, id)
  }
})
