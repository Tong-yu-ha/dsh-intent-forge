import test from 'node:test'
import assert from 'node:assert/strict'

import { FEATURE_TYPES, normalizeFeatureBlocks, renderFeatureBlock, validateFeatureBlocks } from '../lib/features.js'

test('功能块注册表覆盖所有已知类型', () => {
  for (const type of ['inventory', 'receivables', 'series', 'progress', 'calendar', 'streak', 'best', 'repeat', 'timer', 'transform', 'checklist', 'flashcards', 'clicker']) {
    assert.ok(FEATURE_TYPES[type], `缺注册类型 ${type}`)
  }
})

test('非法功能块会被过滤并给出原因', () => {
  const { blocks, errors } = validateFeatureBlocks([
    { id: 'ok', type: 'inventory', screen: 'stock', config: { threshold: 3 } },
    { id: 'bad-type', type: 'not-exist', screen: 'x' },
    { id: 'no-screen', type: 'series' },
  ])
  assert.equal(blocks.length, 1)
  assert.equal(blocks[0].id, 'ok')
  assert.equal(blocks[0].featureIds[0], 'ok')
  assert.equal(errors.length, 2)
})

test('功能块服务端渲染带 data-feature 和 data-feature-block', () => {
  const blocks = normalizeFeatureBlocks([
    { id: 'inventory', type: 'inventory', screen: 'stock', featureIds: ['restock'], config: { threshold: 5 } },
  ])
  const html = renderFeatureBlock(blocks[0], [
    { id: 's1', title: '苹果', cat: '进货', qty: 10 },
    { id: 's2', title: '苹果', cat: '卖出', qty: 3 },
  ])
  assert.ok(html.includes('data-screen="stock"'))
  assert.ok(html.includes('data-feature="restock"'))
  assert.ok(html.includes('data-feature-block="inventory"'))
  assert.ok(html.includes('苹果'))
})
