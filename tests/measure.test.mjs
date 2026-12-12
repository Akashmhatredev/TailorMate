// Reading and writing measurements with fractions (src/utils/measure.js).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatChange, formatMeasure, measureInput, measureParts, parseMeasure, withFraction } from '../src/utils/measure.js'

test('whole numbers and decimals', () => {
  assert.deepEqual(parseMeasure('14'), { value: 14 })
  assert.deepEqual(parseMeasure(' 14.5 '), { value: 14.5 })
  assert.deepEqual(parseMeasure('101,6'), { value: 101.6 })
  assert.deepEqual(parseMeasure(14.125), { value: 14.125 })
  assert.deepEqual(parseMeasure('0'), { value: 0 })
  assert.deepEqual(parseMeasure('14.12549'), { value: 14.125 })
})

test('fractions in every way a tailor might write them', () => {
  assert.deepEqual(parseMeasure('14 1/2'), { value: 14.5, fraction: '1/2' })
  assert.deepEqual(parseMeasure('14-1/2'), { value: 14.5, fraction: '1/2' })
  assert.deepEqual(parseMeasure('14 - 3 / 4'), { value: 14.75, fraction: '3/4' })
  assert.deepEqual(parseMeasure('14½'), { value: 14.5, fraction: '1/2' })
  assert.deepEqual(parseMeasure('14 ¾'), { value: 14.75, fraction: '3/4' })
  assert.deepEqual(parseMeasure('34⅓'), { value: 34.333, fraction: '1/3' })
  assert.deepEqual(parseMeasure('2/3'), { value: 0.667, fraction: '2/3' })
  assert.deepEqual(parseMeasure('9 2/8'), { value: 9.25, fraction: '1/4' }, 'reduced')
  assert.deepEqual(parseMeasure('14 1/16'), { value: 14.063, fraction: '1/16' })
})

test('empty and invalid input', () => {
  assert.equal(parseMeasure(''), null)
  assert.equal(parseMeasure('   '), null)
  assert.equal(parseMeasure(null), null)
  assert.equal(parseMeasure(undefined), null)
  for (const bad of ['abc', '-1', '14 1/0', '14 3/2', '14 0/4', '14 1/', '1/2/3', '14.5 1/2', '141/2', '14 1/99', true, {}]) {
    assert.deepEqual(parseMeasure(bad), { error: 'format' }, String(bad))
  }
  assert.deepEqual(parseMeasure('1000'), { error: 'range' })
  assert.deepEqual(parseMeasure('999 7/8'), { value: 999.875, fraction: '7/8' })
})

test('a value is shown the way it was entered', () => {
  assert.equal(formatMeasure({ value: 14.5, fraction: '1/2' }), '14 1/2')
  assert.equal(formatMeasure({ value: 14.5 }), '14.5')
  assert.equal(formatMeasure({ value: 34.333, fraction: '1/3' }), '34 1/3')
  assert.equal(formatMeasure({ value: 14.063, fraction: '1/16' }), '14 1/16')
  assert.equal(formatMeasure({ value: 0.667, fraction: '2/3' }), '2/3')
  assert.equal(formatMeasure({ value: 14 }), '14')
  assert.equal(formatMeasure({ value: null }), '—')
  assert.equal(formatMeasure(null), '—')
  assert.deepEqual(measureParts({ value: 28.75, fraction: '3/4' }), { whole: '28', fraction: '3/4' })
  assert.equal(formatMeasure({ value: 14.5, fraction: 'nonsense' }), '14.5', 'a damaged fraction falls back to the number')
})

test('a saved value goes back into the form as text that reads the same', () => {
  for (const item of [{ value: 14.5, fraction: '1/2' }, { value: 34.333, fraction: '1/3' }, { value: 28.25 }, { value: 7 }]) {
    const text = measureInput(item)
    assert.deepEqual(parseMeasure(text), item, text)
  }
  assert.equal(measureInput({ value: null }), '')
})

test('the fraction picker keeps the whole number and swaps the fraction', () => {
  assert.equal(withFraction('14', '1/2'), '14 1/2')
  assert.equal(withFraction('14 1/2', '3/4'), '14 3/4')
  assert.equal(withFraction('14.5', '1/4'), '14 1/4')
  assert.equal(withFraction('14½', '1/3'), '14 1/3')
  assert.equal(withFraction('', '1/2'), '1/2')
  assert.equal(withFraction('14 1/2', ''), '14')
  assert.equal(withFraction('', ''), '')
  assert.equal(withFraction('0 1/2', ''), '0')
  assert.equal(withFraction('14abc', '1/2'), '14 1/2')
})

test('changes between two records', () => {
  assert.equal(formatChange(0.75, false), '+0.75')
  assert.equal(formatChange(-1, false), '−1')
  assert.equal(formatChange(0.75, true), '+3/4')
  assert.equal(formatChange(1.5, true), '+1 1/2')
  assert.equal(formatChange(-0.25, true), '−1/4')
  assert.equal(formatChange(0.167, true), '+1/6')
  assert.equal(formatChange(2, true), '+2')
  assert.equal(formatChange(0.14, true), '+0.14', 'not a fraction: shown as a decimal')
})
