import { useState } from 'react'
import { useStore } from '../store/characterStore.js'
import { getAC, getMaxHp, acBreakdown } from '../rules/derive.js'
import { signed, abilityModifier, ABILITY_NAMES, ARMOR_PRESETS, UNARMORED_PRESETS } from '../rules/dnd.js'
import { cryptoId } from '../model/character.js'
import { formatDamageParts } from '../utils/rollFormat.js'

// One-line "15 base +2 Dex +2 shield" summary from an acBreakdown result.
function breakdownText(bd) {
  if (!bd) return ''
  const parts = [`${bd.base} base`]
  if (bd.dexApplies) parts.push(`${signed(bd.dex)} Dex${bd.dexMax === 2 ? ' (max 2)' : ''}`)
  if (bd.secondAbility) parts.push(`${signed(bd.second)} ${bd.secondAbility.toUpperCase()}`)
  if (bd.shield) parts.push(`${signed(bd.shield)} shield`)
  if (bd.misc) parts.push(`${signed(bd.misc)} misc`)
  return parts.join(' ')
}

export default function CombatTab() {
  const character = useStore((s) => s.character)
  const adjustHp = useStore((s) => s.adjustHp)
  const setTempHp = useStore((s) => s.setTempHp)
  const setOverride = useStore((s) => s.setOverride)
  const [amount, setAmount] = useState('')
  const [acOpen, setAcOpen] = useState(false)

  const maxHp = getMaxHp(character)
  const curHp = character.hp?.current ?? maxHp
  const temp = character.hp?.temp || 0

  const acCfg = character.acConfig
  const acActive = acCfg && (acCfg.mode === 'armor' || acCfg.mode === 'unarmored')
  const acLine = acActive
    ? breakdownText(acBreakdown(character))
    : character.overrides?.ac != null && character.overrides?.ac !== ''
      ? 'Fixed value'
      : ''

  const apply = (sign) => {
    const n = parseInt(amount, 10)
    if (!n) return
    adjustHp(sign * Math.abs(n))
    setAmount('')
  }

  return (
    <>
      {/* Hit points */}
      <div className="card">
        <div className="card__title">Hit Points</div>
        <div style={{ padding: '6px 14px 14px' }}>
          <div className="row" style={{ justifyContent: 'center', gap: 6, margin: '4px 0 10px' }}>
            <span style={{ fontFamily: 'var(--font-serif)', fontSize: 44, lineHeight: 1 }}>
              {curHp}
            </span>
            <span className="muted" style={{ fontSize: 22 }}>
              / {maxHp}
            </span>
            {temp > 0 && (
              <span className="badge badge--accent" style={{ alignSelf: 'center' }}>
                +{temp} temp
              </span>
            )}
          </div>

          <div className="hp-editor">
            <input
              inputMode="numeric"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))}
              aria-label="HP amount"
            />
            <button className="btn btn--danger" style={{ flex: 1 }} onClick={() => apply(-1)}>
              Damage
            </button>
            <button className="btn" style={{ flex: 1, color: 'var(--good)' }} onClick={() => apply(1)}>
              Heal
            </button>
          </div>

          <div className="hp-adjust">
            {[-5, -1, 1, 5].map((d) => (
              <button key={d} className="btn btn--sm" onClick={() => adjustHp(d)}>
                {d > 0 ? `+${d}` : d}
              </button>
            ))}
            <TempHpButton temp={temp} setTempHp={setTempHp} />
          </div>
        </div>
      </div>

      {curHp <= 0 && <DeathSaves />}

      {/* Defenses quick-edit */}
      <div className="card">
        <div className="card__title">Defenses</div>
        <div className="row" style={{ padding: '8px 14px 14px', gap: 16, alignItems: 'flex-start' }}>
          <button
            onClick={() => setAcOpen(true)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 2,
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              padding: '6px 14px 8px',
              cursor: 'pointer',
              color: 'inherit',
              minWidth: 112,
            }}
            aria-label="Edit armor class"
          >
            <span style={{ fontSize: 12, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: 0.3 }}>
              Armor Class <span className="edit-glyph">✎</span>
            </span>
            <span style={{ fontFamily: 'var(--font-serif)', fontSize: 30, lineHeight: 1.1 }}>
              {getAC(character)}
            </span>
            {acLine && (
              <span className="faint tiny" style={{ textAlign: 'center', lineHeight: 1.2 }}>
                {acLine}
              </span>
            )}
          </button>
          <EditStat
            label="Max HP"
            value={maxHp}
            onChange={(v) => setOverride('hpMax', v)}
          />
        </div>
      </div>

      <Attacks />

      {acOpen && <AcEditor onClose={() => setAcOpen(false)} />}
    </>
  )
}

function TempHpButton({ temp, setTempHp }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState('')
  if (!editing) {
    return (
      <button className="btn btn--sm" onClick={() => { setEditing(true); setVal(String(temp || '')) }}>
        Temp HP
      </button>
    )
  }
  return (
    <input
      autoFocus
      inputMode="numeric"
      style={{ width: 80 }}
      value={val}
      onChange={(e) => setVal(e.target.value.replace(/[^0-9]/g, ''))}
      onBlur={() => { setTempHp(val); setEditing(false) }}
      onKeyDown={(e) => e.key === 'Enter' && (setTempHp(val), setEditing(false))}
      placeholder="Temp HP"
    />
  )
}

function EditStat({ label, value, onChange }) {
  return (
    <div className="field" style={{ marginBottom: 0 }}>
      <label>{label}</label>
      <input
        inputMode="numeric"
        style={{ width: 80, fontSize: 20, textAlign: 'center' }}
        value={value}
        onChange={(e) => onChange(e.target.value === '' ? '' : parseInt(e.target.value, 10) || 0)}
        onFocus={(e) => e.target.select()}
      />
    </div>
  )
}

function DeathSaves() {
  const character = useStore((s) => s.character)
  const setDeathSaves = useStore((s) => s.setDeathSaves)
  const rollCheck = useStore((s) => s.rollCheck)
  const ds = character.deathSaves || { successes: 0, failures: 0 }

  const setCount = (kind, n) =>
    setDeathSaves({ ...ds, [kind]: ds[kind] === n ? n - 1 : n })

  return (
    <div className="card">
      <div className="card__title">Death Saves</div>
      <div style={{ padding: '8px 14px 14px' }}>
        <DeathRow label="Successes" count={ds.successes} cls="is-prof" onSet={(n) => setCount('successes', n)} />
        <DeathRow label="Failures" count={ds.failures} cls="is-half" onSet={(n) => setCount('failures', n)} />
        <button
          className="btn btn--block"
          style={{ marginTop: 10 }}
          onClick={() => rollCheck({ label: 'Death Save', modifier: 0, type: 'death', mode: 'normal' })}
        >
          Roll death save (d20)
        </button>
      </div>
    </div>
  )
}

function DeathRow({ label, count, cls, onSet }) {
  return (
    <div className="row" style={{ margin: '6px 0' }}>
      <span className="muted" style={{ flex: 1 }}>{label}</span>
      <div className="row" style={{ gap: 8 }}>
        {[1, 2, 3].map((n) => (
          <button
            key={n}
            className={`prof-dot ${count >= n ? cls : ''}`}
            style={{ width: 22, height: 22 }}
            onClick={() => onSet(n)}
            aria-label={`${label} ${n}`}
          />
        ))}
      </div>
    </div>
  )
}

function Attacks() {
  const character = useStore((s) => s.character)
  const rollCheck = useStore((s) => s.rollCheck)
  const rollDamage = useStore((s) => s.rollDamage)
  const attacks = character.actions?.filter((a) => a.actionType === 'attack') || []
  // `null` = closed; an attack object = edit it; 'new' = add a fresh one.
  const [editing, setEditing] = useState(null)

  return (
    <div className="card">
      <div className="card__title">
        Attacks &amp; Actions
        <button className="btn btn--sm" onClick={() => setEditing('new')}>
          + Add
        </button>
      </div>

      {attacks.length === 0 && (
        <p className="muted" style={{ padding: '4px 14px 14px' }}>
          No attacks yet. Tap <b>+ Add</b>, or import a character from D&amp;D Beyond.
        </p>
      )}

      {attacks.map((a) => (
        <div className="attack" key={a.id}>
          <button className="attack__name attack__name--edit" onClick={() => setEditing(a)}>
            <b>
              {a.name} <span className="edit-glyph">✎</span>
            </b>
            <small>
              {a.range}
              {a.damage[0]?.type ? ` • ${a.damage[0].type}` : ''}
            </small>
          </button>
          <button
            className="attack__btn"
            onClick={() => rollCheck({ label: `${a.name} — to hit`, modifier: a.toHitBonus, type: 'attack' })}
          >
            <small>HIT</small>
            <b>{signed(a.toHitBonus)}</b>
          </button>
          <button
            className="attack__btn"
            onClick={() => rollDamage({ label: `${a.name} — damage`, parts: a.damage })}
          >
            <small>DMG</small>
            <b>{formatDamageParts(a.damage)}</b>
          </button>
          <button
            className="attack__btn"
            style={{ minWidth: 40 }}
            title="Critical hit (double dice)"
            onClick={() => rollDamage({ label: `${a.name} — damage`, parts: a.damage, crit: true })}
          >
            <small>CRIT</small>
            <b>⚡</b>
          </button>
        </div>
      ))}

      {editing && (
        <AttackEditor
          attack={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

function AttackEditor({ attack, onClose }) {
  const upsertAttack = useStore((s) => s.upsertAttack)
  const removeAttack = useStore((s) => s.removeAttack)
  const isNew = !attack
  const part = attack?.damage?.[0] || { count: 1, sides: 6, bonus: 0, type: '' }

  const [name, setName] = useState(attack?.name || '')
  const [toHit, setToHit] = useState(String(attack?.toHitBonus ?? 0))
  const [count, setCount] = useState(String(part.count ?? 1))
  const [sides, setSides] = useState(String(part.sides ?? 6))
  const [bonus, setBonus] = useState(String(part.bonus ?? 0))
  const [type, setType] = useState(part.type || '')
  const [range, setRange] = useState(attack?.range || '5 ft')

  const save = () => {
    const c = parseInt(count, 10) || 0
    const s = parseInt(sides, 10) || 0
    const b = parseInt(bonus, 10) || 0
    const damage = c > 0 || b !== 0 ? [{ count: c, sides: c > 0 ? s : 0, type: type.trim(), bonus: b }] : []
    upsertAttack({
      id: attack?.id || cryptoId(),
      name: name.trim() || 'Attack',
      source: attack?.source || 'Custom',
      actionType: 'attack',
      ability: attack?.ability || null,
      range: range.trim() || '—',
      toHitBonus: parseInt(toHit, 10) || 0,
      damage,
      notes: attack?.notes || '',
    })
    onClose()
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet sheet--center" onClick={(e) => e.stopPropagation()}>
        <div className="sheet__head">
          <h3>{isNew ? 'Add attack' : 'Edit attack'}</h3>
          <button className="btn btn--sm btn--ghost" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="sheet__body">
          <div className="field">
            <label>Name</label>
            <input value={name} autoFocus onChange={(e) => setName(e.target.value)} placeholder="e.g. Lantern-Flail" />
          </div>

          <div className="row" style={{ gap: 12 }}>
            <div className="field" style={{ flex: 1 }}>
              <label>To hit</label>
              <IntInput value={toHit} onChange={setToHit} allowNegative />
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label>Range</label>
              <input value={range} onChange={(e) => setRange(e.target.value)} />
            </div>
          </div>

          <label className="field" style={{ marginBottom: 4 }}>
            <span style={{ fontSize: 12, color: 'var(--text-faint)', textTransform: 'uppercase' }}>
              Damage
            </span>
          </label>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <IntInput value={count} onChange={setCount} style={{ width: 52 }} />
            <span className="muted">d</span>
            <IntInput value={sides} onChange={setSides} style={{ width: 56 }} />
            <span className="muted">+</span>
            <IntInput value={bonus} onChange={setBonus} allowNegative style={{ width: 56 }} />
            <input
              value={type}
              onChange={(e) => setType(e.target.value)}
              placeholder="type"
              style={{ flex: 1, minWidth: 0 }}
            />
          </div>
          <p className="faint tiny" style={{ marginTop: 6 }}>
            Tip: set dice count to 0 for a flat hit (e.g. Unarmed Strike → 0 d 0 + 2).
          </p>

          <button className="btn btn--primary btn--block" style={{ marginTop: 14 }} onClick={save}>
            {isNew ? 'Add attack' : 'Save'}
          </button>
          {!isNew && (
            <button
              className="btn btn--ghost btn--block btn--danger"
              style={{ marginTop: 8 }}
              onClick={() => {
                removeAttack(attack.id)
                onClose()
              }}
            >
              Delete attack
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Seg({ options, value, onChange }) {
  return (
    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
      {options.map(([v, label]) => (
        <button
          key={v}
          className={`btn btn--sm ${value === v ? 'btn--primary' : ''}`}
          onClick={() => onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function AcEditor({ onClose }) {
  const character = useStore((s) => s.character)
  const setAcConfig = useStore((s) => s.setAcConfig)
  const setFlatAC = useStore((s) => s.setFlatAC)
  const cfg = character.acConfig || null

  const [mode, setMode] = useState(
    cfg?.mode === 'armor' ? 'armor' : cfg?.mode === 'unarmored' ? 'unarmored' : 'flat'
  )

  // Armor mode
  const [base, setBase] = useState(String(cfg?.mode === 'armor' ? cfg.base ?? 10 : 10))
  const [dexMode, setDexMode] = useState(
    cfg?.mode === 'armor'
      ? cfg.dexApplies === false
        ? 'none'
        : cfg.dexMax === 2
          ? 'cap2'
          : 'full'
      : 'full'
  )
  // Unarmored mode
  const [uBase, setUBase] = useState(String(cfg?.mode === 'unarmored' ? cfg.base ?? 10 : 10))
  const [uAbility, setUAbility] = useState(cfg?.mode === 'unarmored' ? cfg.ability || '' : 'con')

  // Shared extras
  const [shield, setShield] = useState(String(cfg?.shield ?? 0))
  const [misc, setMisc] = useState(String(cfg?.misc ?? 0))

  // Flat mode
  const [flat, setFlat] = useState(String(getAC(character)))

  const dexMod = abilityModifier(character.abilities?.dex)

  const armorCfg = () => ({
    mode: 'armor',
    base: Number(base) || 0,
    dexApplies: dexMode !== 'none',
    dexMax: dexMode === 'cap2' ? 2 : null,
    ability: null,
    shield: Number(shield) || 0,
    misc: Number(misc) || 0,
  })
  const unarmoredCfg = () => ({
    mode: 'unarmored',
    base: Number(uBase) || 0,
    dexApplies: true,
    dexMax: null,
    ability: uAbility || null,
    shield: Number(shield) || 0,
    misc: Number(misc) || 0,
  })

  const previewCfg = mode === 'armor' ? armorCfg() : mode === 'unarmored' ? unarmoredCfg() : null
  const bd = previewCfg ? acBreakdown(character, previewCfg) : null
  const total = mode === 'flat' ? Number(flat) || 0 : bd.total

  // Which armor preset (if any) matches the current base + Dex handling.
  const selectedArmor =
    ARMOR_PRESETS.find(
      (p) =>
        (Number(p.base) || 0) === (Number(base) || 0) &&
        ((p.dexApplies === false && dexMode === 'none') ||
          (p.dexApplies !== false && p.dexMax === 2 && dexMode === 'cap2') ||
          (p.dexApplies !== false && p.dexMax == null && dexMode === 'full'))
    )?.name || '__custom'

  const applyArmor = (name) => {
    if (name === '__custom') return
    const p = ARMOR_PRESETS.find((x) => x.name === name)
    if (!p) return
    setBase(String(p.base))
    setDexMode(p.dexApplies === false ? 'none' : p.dexMax === 2 ? 'cap2' : 'full')
  }

  const matchesUnarmored = (p) => (Number(uBase) || 0) === p.base && (uAbility || '') === (p.ability || '')

  const save = () => {
    if (mode === 'flat') setFlatAC(flat === '' ? '' : Number(flat) || 0)
    else setAcConfig(mode === 'armor' ? armorCfg() : unarmoredCfg())
    onClose()
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet sheet--center" onClick={(e) => e.stopPropagation()}>
        <div className="sheet__head">
          <h3>Armor Class</h3>
          <button className="btn btn--sm btn--ghost" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="sheet__body">
          <Seg
            options={[
              ['armor', 'Armor'],
              ['unarmored', 'Unarmored'],
              ['flat', 'Flat'],
            ]}
            value={mode}
            onChange={setMode}
          />

          {mode === 'armor' && (
            <div style={{ marginTop: 14 }}>
              <div className="field">
                <label>Armor</label>
                <select
                  value={selectedArmor}
                  onChange={(e) => applyArmor(e.target.value)}
                  style={{ width: '100%' }}
                >
                  {ARMOR_PRESETS.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} — AC {p.base}
                      {p.group === 'medium' ? ' + Dex (max 2)' : p.group === 'heavy' ? '' : p.group === 'none' ? ' + Dex' : ' + Dex'}
                    </option>
                  ))}
                  <option value="__custom">Custom…</option>
                </select>
              </div>
              <div className="row" style={{ gap: 12 }}>
                <div className="field" style={{ width: 90 }}>
                  <label>Base AC</label>
                  <IntInput value={base} onChange={setBase} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label>Dexterity ({signed(dexMod)})</label>
                  <Seg
                    options={[
                      ['full', 'Full'],
                      ['cap2', 'Max +2'],
                      ['none', 'None'],
                    ]}
                    value={dexMode}
                    onChange={setDexMode}
                  />
                </div>
              </div>
              <ShieldMisc shield={shield} setShield={setShield} misc={misc} setMisc={setMisc} />
            </div>
          )}

          {mode === 'unarmored' && (
            <div style={{ marginTop: 14 }}>
              <div className="field">
                <label>Unarmored Defense</label>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {UNARMORED_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      className={`btn btn--sm ${matchesUnarmored(p) ? 'btn--primary' : ''}`}
                      onClick={() => {
                        setUBase(String(p.base))
                        setUAbility(p.ability || '')
                      }}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="row" style={{ gap: 12 }}>
                <div className="field" style={{ width: 90 }}>
                  <label>Base</label>
                  <IntInput value={uBase} onChange={setUBase} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label>+ Ability</label>
                  <select value={uAbility} onChange={(e) => setUAbility(e.target.value)} style={{ width: '100%' }}>
                    <option value="">None</option>
                    {Object.entries(ABILITY_NAMES).map(([k, name]) => (
                      <option key={k} value={k}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="faint tiny" style={{ marginTop: 2 }}>
                Adds your Dex mod ({signed(dexMod)}) automatically.
              </p>
              <ShieldMisc shield={shield} setShield={setShield} misc={misc} setMisc={setMisc} />
            </div>
          )}

          {mode === 'flat' && (
            <div style={{ marginTop: 14 }}>
              <div className="field">
                <label>Armor Class</label>
                <IntInput value={flat} onChange={setFlat} style={{ width: 90, fontSize: 20 }} />
              </div>
              <p className="faint tiny">Pins a fixed number and ignores the calculator.</p>
            </div>
          )}

          <div
            style={{
              marginTop: 16,
              padding: '10px 14px',
              background: 'var(--surface-2)',
              border: '1px solid var(--border-soft)',
              borderRadius: 10,
              textAlign: 'center',
            }}
          >
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 34, lineHeight: 1 }}>{total}</div>
            {mode !== 'flat' && (
              <div className="faint tiny" style={{ marginTop: 4 }}>
                {breakdownText(bd)}
              </div>
            )}
          </div>

          <button className="btn btn--primary btn--block" style={{ marginTop: 14 }} onClick={save}>
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

function ShieldMisc({ shield, setShield, misc, setMisc }) {
  const shieldOn = (Number(shield) || 0) === 2
  return (
    <div className="row" style={{ gap: 12, marginTop: 4 }}>
      <div className="field" style={{ flex: 1 }}>
        <label>Shield</label>
        <div className="row" style={{ gap: 6, alignItems: 'center' }}>
          <IntInput value={shield} onChange={setShield} allowNegative style={{ width: 56 }} />
          <button
            className={`btn btn--sm ${shieldOn ? 'btn--primary' : ''}`}
            onClick={() => setShield(shieldOn ? '0' : '2')}
          >
            +2
          </button>
        </div>
      </div>
      <div className="field" style={{ flex: 1 }}>
        <label>Magic / misc</label>
        <IntInput value={misc} onChange={setMisc} allowNegative style={{ width: 56 }} />
      </div>
    </div>
  )
}

// Numeric text input that keeps only digits (and an optional leading minus).
function IntInput({ value, onChange, allowNegative = false, style }) {
  const clean = (raw) => {
    let v = raw.replace(allowNegative ? /[^0-9-]/g : /[^0-9]/g, '')
    if (allowNegative) v = v.replace(/(?!^)-/g, '')
    return v
  }
  return (
    <input
      inputMode={allowNegative ? 'text' : 'numeric'}
      value={value}
      onChange={(e) => onChange(clean(e.target.value))}
      onFocus={(e) => e.target.select()}
      style={{ textAlign: 'center', ...style }}
    />
  )
}
