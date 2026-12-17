// Core D&D 5e rules: constants and pure math helpers.
// Everything here is framework-agnostic and unit-testable.

// Canonical ability order used throughout the app.
export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha']

export const ABILITY_NAMES = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
}

// D&D Beyond encodes ability scores by numeric id (1..6).
export const DDB_STAT_ID_TO_ABILITY = {
  1: 'str',
  2: 'dex',
  3: 'con',
  4: 'int',
  5: 'wis',
  6: 'cha',
}

// The 18 standard skills, each tied to a governing ability.
export const SKILLS = [
  { key: 'acrobatics', name: 'Acrobatics', ability: 'dex' },
  { key: 'animalHandling', name: 'Animal Handling', ability: 'wis' },
  { key: 'arcana', name: 'Arcana', ability: 'int' },
  { key: 'athletics', name: 'Athletics', ability: 'str' },
  { key: 'deception', name: 'Deception', ability: 'cha' },
  { key: 'history', name: 'History', ability: 'int' },
  { key: 'insight', name: 'Insight', ability: 'wis' },
  { key: 'intimidation', name: 'Intimidation', ability: 'cha' },
  { key: 'investigation', name: 'Investigation', ability: 'int' },
  { key: 'medicine', name: 'Medicine', ability: 'wis' },
  { key: 'nature', name: 'Nature', ability: 'int' },
  { key: 'perception', name: 'Perception', ability: 'wis' },
  { key: 'performance', name: 'Performance', ability: 'cha' },
  { key: 'persuasion', name: 'Persuasion', ability: 'cha' },
  { key: 'religion', name: 'Religion', ability: 'int' },
  { key: 'sleightOfHand', name: 'Sleight of Hand', ability: 'dex' },
  { key: 'stealth', name: 'Stealth', ability: 'dex' },
  { key: 'survival', name: 'Survival', ability: 'wis' },
]

// Map a D&D Beyond skill subType (hyphenated, lowercase) to our camelCase key.
export const DDB_SKILL_SUBTYPE_TO_KEY = {
  acrobatics: 'acrobatics',
  'animal-handling': 'animalHandling',
  arcana: 'arcana',
  athletics: 'athletics',
  deception: 'deception',
  history: 'history',
  insight: 'insight',
  intimidation: 'intimidation',
  investigation: 'investigation',
  medicine: 'medicine',
  nature: 'nature',
  perception: 'perception',
  performance: 'performance',
  persuasion: 'persuasion',
  religion: 'religion',
  'sleight-of-hand': 'sleightOfHand',
  stealth: 'stealth',
  survival: 'survival',
}

// DDB ability-score / saving-throw subType prefixes -> our ability key.
export const DDB_ABILITY_SUBTYPE = {
  strength: 'str',
  dexterity: 'dex',
  constitution: 'con',
  intelligence: 'int',
  wisdom: 'wis',
  charisma: 'cha',
}

export const SKILL_BY_KEY = Object.fromEntries(SKILLS.map((s) => [s.key, s]))

// Standard 5e ability modifier.
export function abilityModifier(score) {
  return Math.floor((Number(score || 10) - 10) / 2)
}

// Proficiency bonus from total character level (1..20+).
export function proficiencyBonus(level) {
  const lvl = Math.max(1, Number(level || 1))
  return Math.ceil(lvl / 4) + 1
}

// Format a signed number, e.g. 3 -> "+3", -1 -> "-1", 0 -> "+0".
export function signed(n) {
  const v = Number(n || 0)
  return v >= 0 ? `+${v}` : `${v}`
}

// Proficiency level -> multiplier applied to the proficiency bonus.
//   0 = not proficient, 1 = proficient, 2 = expertise, 0.5 = half (Jack of all trades / bard)
export function proficiencyMultiplier(profLevel) {
  return profLevel || 0
}

// Standard full-caster spell slots by character level (slots for spell levels
// 1..9). Used to auto-fill slots for manually-built casters.
const FULL_CASTER_SLOTS = {
  1: [2],
  2: [3],
  3: [4, 2],
  4: [4, 3],
  5: [4, 3, 2],
  6: [4, 3, 3],
  7: [4, 3, 3, 1],
  8: [4, 3, 3, 2],
  9: [4, 3, 3, 3, 1],
  10: [4, 3, 3, 3, 2],
  11: [4, 3, 3, 3, 2, 1],
  12: [4, 3, 3, 3, 2, 1],
  13: [4, 3, 3, 3, 2, 1, 1],
  14: [4, 3, 3, 3, 2, 1, 1],
  15: [4, 3, 3, 3, 2, 1, 1, 1],
  16: [4, 3, 3, 3, 2, 1, 1, 1],
  17: [4, 3, 3, 3, 2, 1, 1, 1, 1],
  18: [4, 3, 3, 3, 3, 1, 1, 1, 1],
  19: [4, 3, 3, 3, 3, 2, 1, 1, 1],
  20: [4, 3, 3, 3, 3, 2, 2, 1, 1],
}

export function fullCasterSlots(level) {
  const lvl = Math.max(1, Math.min(20, Number(level) || 1))
  return FULL_CASTER_SLOTS[lvl] || []
}

// Standard SRD armor, for the AC calculator. `base` is the armor's listed AC.
// Dex handling: light armor adds the full Dex mod (`dexMax: null`), medium
// caps it at +2 (`dexMax: 2`), and heavy adds no Dex at all (`dexApplies:
// false`). Selecting one of these fills the calculator; everything stays
// hand-editable afterwards.
export const ARMOR_PRESETS = [
  { name: 'No armor', group: 'none', base: 10, dexApplies: true, dexMax: null },
  { name: 'Padded', group: 'light', base: 11, dexApplies: true, dexMax: null },
  { name: 'Leather', group: 'light', base: 11, dexApplies: true, dexMax: null },
  { name: 'Studded leather', group: 'light', base: 12, dexApplies: true, dexMax: null },
  { name: 'Hide', group: 'medium', base: 12, dexApplies: true, dexMax: 2 },
  { name: 'Chain shirt', group: 'medium', base: 13, dexApplies: true, dexMax: 2 },
  { name: 'Scale mail', group: 'medium', base: 14, dexApplies: true, dexMax: 2 },
  { name: 'Breastplate', group: 'medium', base: 14, dexApplies: true, dexMax: 2 },
  { name: 'Half plate', group: 'medium', base: 15, dexApplies: true, dexMax: 2 },
  { name: 'Ring mail', group: 'heavy', base: 14, dexApplies: false, dexMax: 0 },
  { name: 'Chain mail', group: 'heavy', base: 16, dexApplies: false, dexMax: 0 },
  { name: 'Splint', group: 'heavy', base: 17, dexApplies: false, dexMax: 0 },
  { name: 'Plate', group: 'heavy', base: 18, dexApplies: false, dexMax: 0 },
]

// Unarmored Defense presets: class features that compute AC without armor,
// as `base + Dex + (second ability)`. Draconic Resilience is a flat 13 + Dex.
export const UNARMORED_PRESETS = [
  { name: 'Barbarian', base: 10, ability: 'con' }, // 10 + Dex + Con
  { name: 'Monk', base: 10, ability: 'wis' }, //      10 + Dex + Wis
  { name: 'Draconic', base: 13, ability: null }, //   13 + Dex
  { name: 'Custom', base: 10, ability: null },
]
