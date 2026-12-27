import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Choice, SpeedChoice } from '../src/components/Choice'
import { Header } from '../src/components/Header'

const noop = () => {}

test('下拉框显示选中项的文字，保留标签和禁用状态', () => {
  const html = renderToStaticMarkup(createElement(Choice, {
    id: 'mode', label: '测试模式', value: '2',
    options: ['1', { value: '2', label: '第二种' }],
    disabled: true, onChange: noop,
  }))
  assert.match(html, /<button [^>]*role="combobox"/)
  assert.match(html, /aria-label="测试模式"/)
  assert.match(html, /id="mode"/)
  assert.match(html, /disabled=""/)
  assert.match(html, />第二种<\/span>/)
})

test('非整数倍速在列表关闭时仍显示正确的单位', () => {
  const html = renderToStaticMarkup(createElement(SpeedChoice, {
    label: '播放速度', speed: 1.5, speeds: [0.5, 1, 1.5, 2], change: noop,
  }))
  assert.match(html, /aria-label="播放速度"/)
  assert.match(html, />1\.5×<\/span>/)
})

test('手机导航默认关闭，读屏软件可以识别菜单入口', () => {
  const html = renderToStaticMarkup(createElement(Header, {route: 'practice'}))
  assert.match(html, /aria-label="展开导航"/)
  assert.match(html, /aria-haspopup="menu"/)
  assert.match(html, /aria-expanded="false"/)
})
