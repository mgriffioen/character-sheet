import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { createBlankCharacter, cryptoId } from '../model/character.js'
import { rollD20, rollExpression, rollDamageParts } from '../dice/dice.js'

const MAX_LOG = 60

// The app's single source of truth: the active character, dice roll state, and
// a rolling log. Persisted to localStorage so a tablet keeps state across
// reloads. Roll log is persisted small so recent history survives a refresh.
export const useStore = create(
  persist(
    (set, get) => ({
      character: null, // null until imported/created — shows the welcome screen
      rollMode: 'normal', // 'normal' | 'advantage' | 'disadvantage'
      rollLog: [],
      activeTab: 'skills',
      theme: 'ember', // preset palette key
      accent: null, // optional custom accent color (overrides the theme's)

      // ---- appearance ----
      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent: accent || null }),

      // ---- character lifecycle ----
      setCharacter: (character) => set({ character, activeTab: 'skills' }),
      newBlankCharacter: () => set({ character: createBlankCharacter(), activeTab: 'skills' }),
      clearCharacter: () => set({ character: null }),

      // Generic functional update: updateCharacter(c => nextC).
      updateCharacter: (updater) =>
        set((state) => (state.character ? { character: updater(state.character) } : state)),

      setOverride: (key, value) =>
        set((state) => {
          if (!state.character) return state
          const overrides = { ...state.character.overrides }
          if (value === '' || value === null || value === undefined) delete overrides[key]
          else overrides[key] = value
          return { character: { ...state.character, overrides } }
        }),

      // Store the AC calculator config (armor / unarmored). The computed value
      // becomes authoritative, so any pinned flat `ac` override is cleared.
      setAcConfig: (acConfig) =>
        set((state) => {
          if (!state.character) return state
          const overrides = { ...state.character.overrides }
          delete overrides.ac
          return { character: { ...state.character, acConfig: acConfig || undefined, overrides } }
        }),

      // Pin AC to a fixed number, clearing the calculator config. Empty clears
      // the pin too, falling back to the imported/derived value.
      setFlatAC: (value) =>
        set((state) => {
          if (!state.character) return state
          const overrides = { ...state.character.overrides }
          if (value === '' || value === null || value === undefined) delete overrides.ac
          else overrides.ac = Number(value) || 0
          return { character: { ...state.character, acConfig: undefined, overrides } }
        }),

      // ---- HP helpers ----
      adjustHp: (delta) =>
        set((state) => {
          if (!state.character) return state
          const hp = { ...state.character.hp }
          if (delta < 0) {
            // damage hits temp HP first
            let dmg = -delta
            const fromTemp = Math.min(hp.temp || 0, dmg)
            hp.temp = (hp.temp || 0) - fromTemp
            dmg -= fromTemp
            hp.current = Math.max(0, (hp.current || 0) - dmg)
          } else {
            const max = state.character.overrides?.hpMax ?? hp.max
            hp.current = Math.min(max, (hp.current || 0) + delta)
          }
          return { character: { ...state.character, hp } }
        }),

      setTempHp: (temp) =>
        set((state) =>
          state.character
            ? { character: { ...state.character, hp: { ...state.character.hp, temp: Math.max(0, Number(temp) || 0) } } }
            : state
        ),

      setDeathSaves: (deathSaves) =>
        set((state) =>
          state.character ? { character: { ...state.character, deathSaves } } : state
        ),

      // ---- spell slots ----
      setSlotUsed: (level, used) =>
        set((state) => {
          if (!state.character) return state
          const slots = { ...state.character.spellcasting.slots }
          const slot = slots[level]
          if (!slot) return state
          slots[level] = { ...slot, used: Math.max(0, Math.min(slot.max, used)) }
          return {
            character: {
              ...state.character,
              spellcasting: { ...state.character.spellcasting, slots },
            },
          }
        }),

      // Set the maximum slots for a spell level (0 removes the level).
      setSlotMax: (level, max) =>
        set((state) => {
          if (!state.character) return state
          const slots = { ...state.character.spellcasting.slots }
          const m = Math.max(0, Math.min(99, Number(max) || 0))
          if (m === 0) {
            delete slots[level]
          } else {
            const cur = slots[level] || { max: 0, used: 0 }
            slots[level] = { max: m, used: Math.min(cur.used || 0, m) }
          }
          return {
            character: { ...state.character, spellcasting: { ...state.character.spellcasting, slots } },
          }
        }),

      // Replace the whole slots map (e.g. auto-fill from a class table).
      setAllSlots: (slots) =>
        set((state) =>
          state.character
            ? { character: { ...state.character, spellcasting: { ...state.character.spellcasting, slots } } }
            : state
        ),

      // ---- attacks ----
      upsertAttack: (attack) =>
        set((state) => {
          if (!state.character) return state
          const actions = [...(state.character.actions || [])]
          const idx = actions.findIndex((a) => a.id === attack.id)
          if (idx >= 0) actions[idx] = attack
          else actions.push(attack)
          return { character: { ...state.character, actions } }
        }),

      removeAttack: (id) =>
        set((state) =>
          state.character
            ? { character: { ...state.character, actions: (state.character.actions || []).filter((a) => a.id !== id) } }
            : state
        ),

      // ---- spells & inventory (add/remove, e.g. from the compendium) ----
      addSpell: (spell) =>
        set((state) => {
          if (!state.character) return state
          const sc = state.character.spellcasting || { spells: [], slots: {} }
          return {
            character: {
              ...state.character,
              spellcasting: { ...sc, spells: [...(sc.spells || []), spell] },
            },
          }
        }),

      removeSpell: (id) =>
        set((state) => {
          if (!state.character) return state
          const sc = state.character.spellcasting || { spells: [], slots: {} }
          return {
            character: {
              ...state.character,
              spellcasting: { ...sc, spells: (sc.spells || []).filter((s) => s.id !== id) },
            },
          }
        }),

      addInventoryItem: (item) =>
        set((state) =>
          state.character
            ? { character: { ...state.character, inventory: [...(state.character.inventory || []), item] } }
            : state
        ),

      removeInventoryItem: (id) =>
        set((state) =>
          state.character
            ? { character: { ...state.character, inventory: (state.character.inventory || []).filter((i) => i.id !== id) } }
            : state
        ),

      // ---- features (class features, feats, traits) ----
      upsertFeature: (feature) =>
        set((state) => {
          if (!state.character) return state
          const features = [...(state.character.features || [])]
          const idx = features.findIndex((f) => f.id === feature.id)
          if (idx >= 0) features[idx] = feature
          else features.push(feature)
          return { character: { ...state.character, features } }
        }),

      removeFeature: (id) =>
        set((state) =>
          state.character
            ? { character: { ...state.character, features: (state.character.features || []).filter((f) => f.id !== id) } }
            : state
        ),

      // ---- dice ----
      setRollMode: (rollMode) => set({ rollMode }),

      // A d20 check (ability / save / skill / attack). `mode` defaults to the
      // sticky global rollMode but can be forced per-call.
      rollCheck: ({ label, modifier = 0, type = 'check', mode, meta }) => {
        const useMode = mode || get().rollMode
        const result = rollD20({ modifier, mode: useMode })
        const entry = {
          id: cryptoId(),
          ts: Date.now(),
          kind: 'd20',
          label,
          type,
          meta: meta || null,
          ...result,
        }
        pushLog(set, entry)
        // a single check consumes a one-shot mode? No — keep sticky. UI resets.
        return entry
      },

      // A formula roll for damage / healing / arbitrary dice ("2d6+3").
      rollFormula: ({ label, expression, type = 'damage' }) => {
        const result = rollExpression(expression)
        if (!result) return null
        const entry = {
          id: cryptoId(),
          ts: Date.now(),
          kind: 'formula',
          label,
          type,
          expression,
          ...result,
        }
        pushLog(set, entry)
        return entry
      },

      // Damage from structured parts ([{count,sides,type,bonus}]).
      rollDamage: ({ label, parts, flatBonus = 0, crit = false }) => {
        // On a crit, double the dice (not the flat bonus).
        const expanded = crit
          ? parts.map((p) => ({ ...p, count: (p.count || 1) * 2 }))
          : parts
        const bonus = parts.reduce((s, p) => s + (Number(p.bonus) || 0), 0) + flatBonus
        const result = rollDamageParts(expanded, bonus)
        const entry = {
          id: cryptoId(),
          ts: Date.now(),
          kind: 'damage',
          label: crit ? `${label} (CRIT)` : label,
          type: 'damage',
          ...result,
        }
        pushLog(set, entry)
        return entry
      },

      clearLog: () => set({ rollLog: [] }),
      setActiveTab: (activeTab) => set({ activeTab }),
    }),
    {
      name: 'character-sheet-v1',
      partialize: (state) => ({
        character: state.character,
        rollMode: state.rollMode,
        rollLog: state.rollLog.slice(0, 20),
        activeTab: state.activeTab,
        theme: state.theme,
        accent: state.accent,
      }),
    }
  )
)

function pushLog(set, entry) {
  set((state) => ({ rollLog: [entry, ...state.rollLog].slice(0, MAX_LOG) }))
}
