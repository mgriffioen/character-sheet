import { test } from 'node:test'
import assert from 'node:assert/strict'

import { getAC, acBreakdown } from './derive.js'

const char = (abilities, extra = {}) => ({
  abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...abilities },
  ...extra,
})

test('getAC falls back to character.ac, then 10', () => {
  assert.equal(getAC(char({})), 10)
  assert.equal(getAC(char({}, { ac: 17 })), 17)
})

test('getAC: flat override wins over character.ac', () => {
  assert.equal(getAC(char({}, { ac: 17, overrides: { ac: 20 } })), 20)
})

test('armor config: base + full Dex (light / no cap)', () => {
  const c = char({ dex: 16 }, { acConfig: { mode: 'armor', base: 12, dexApplies: true, dexMax: null } })
  // 12 + Dex(+3) = 15
  assert.equal(getAC(c), 15)
  assert.equal(acBreakdown(c).dex, 3)
})

test('armor config: medium armor caps Dex at +2', () => {
  const c = char({ dex: 18 }, { acConfig: { mode: 'armor', base: 14, dexApplies: true, dexMax: 2 } })
  // 14 + min(+4, 2) = 16
  assert.equal(getAC(c), 16)
})

test('armor config: negative Dex still applies under a cap', () => {
  const c = char({ dex: 8 }, { acConfig: { mode: 'armor', base: 14, dexApplies: true, dexMax: 2 } })
  // 14 + min(-1, 2) = 13
  assert.equal(getAC(c), 13)
})

test('armor config: heavy armor adds no Dex (even negative)', () => {
  const c = char({ dex: 8 }, { acConfig: { mode: 'armor', base: 16, dexApplies: false, dexMax: 0 } })
  assert.equal(getAC(c), 16)
})

test('armor config: shield and misc bonuses add in', () => {
  const c = char({ dex: 14 }, {
    acConfig: { mode: 'armor', base: 15, dexApplies: true, dexMax: 2, shield: 2, misc: 1 },
  })
  // 15 + 2 Dex + 2 shield + 1 misc = 20
  assert.equal(getAC(c), 20)
})

test('unarmored defense: base + Dex + second ability (Barbarian)', () => {
  const c = char({ dex: 14, con: 16 }, {
    acConfig: { mode: 'unarmored', base: 10, dexApplies: true, dexMax: null, ability: 'con' },
  })
  // 10 + 2 Dex + 3 Con = 15
  assert.equal(getAC(c), 15)
  const bd = acBreakdown(c)
  assert.equal(bd.second, 3)
  assert.equal(bd.secondAbility, 'con')
})

test('unarmored defense: Draconic 13 + Dex, no second ability', () => {
  const c = char({ dex: 14 }, {
    acConfig: { mode: 'unarmored', base: 13, dexApplies: true, dexMax: null, ability: null },
  })
  assert.equal(getAC(c), 15)
})

test('active acConfig wins over a stale flat ac override', () => {
  const c = char({ dex: 12 }, {
    ac: 99,
    overrides: { ac: 50 },
    acConfig: { mode: 'armor', base: 11, dexApplies: true, dexMax: null },
  })
  // 11 + 1 Dex = 12, ignoring both 99 and 50
  assert.equal(getAC(c), 12)
})

test('acBreakdown defaults an empty base to 10', () => {
  const c = char({ dex: 10 }, { acConfig: { mode: 'armor', base: '', dexApplies: true, dexMax: null } })
  assert.equal(acBreakdown(c).base, 10)
})
