import { useState } from 'react'

import { MAX_AP, MAX_END } from '@/constants/gameData'
import { useNotification } from '@/context/NotificationContext'
import { effectiveCombatStats } from '@/lib/abilityModifiers'
import { formatSlots, slotsUsed } from '@/lib/slotLogic'
import { useCharacterStore } from '@/store/characterStore'
import type { Character } from '@/types'

interface CountFieldProps {
  label: string
  value: number
  max?: number
  onCommit: (value: number) => void
}

/** Commit the whole number at once. Typing "12" must not cap current FP at 1. */
function CountField({ label, value, max, onCommit }: CountFieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const { notify } = useNotification()
  return (
    <label>
      <span>{label}{max != null && <small> / {max}</small>}</span>
      <input
        type="number"
        inputMode="numeric"
        className="sheet-input"
        aria-label={label}
        min={0}
        max={max ?? Number.MAX_SAFE_INTEGER}
        required
        value={draft ?? String(value)}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={(event) => {
          const input = event.currentTarget
          const next = input.valueAsNumber
          if (draft === null) return
          if (!input.validity.valid || !Number.isSafeInteger(next)) {
            const range = max == null ? 'of 0 or more' : `from 0 to ${max}`
            notify(`${label} unchanged. Enter a whole number ${range}.`, 'warning')
          } else if (next !== value) {
            onCommit(next)
          }
          setDraft(null)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape') setDraft(null)
        }}
      />
    </label>
  )
}

/** Manual sheet corrections bypass guided level-up, damage and recovery effects. */
export default function CharacterValues({ character }: { character: Character }) {
  const updateCharacter = useCharacterStore((s) => s.updateCharacter)
  const update = (updater: (c: Character) => Character) =>
    updateCharacter(character.id, updater)
  const used = slotsUsed(character.slottedAbilities)

  return (
    <section className="character-values">
      <h3 className="stat-block__heading">Progression</h3>
      <div className="character-values__fields">
        <CountField
          label="Milestones"
          value={character.milestones}
          onCommit={(milestones) => update((c) => ({ ...c, milestones }))}
        />
        <CountField
          label="Ability Slots"
          value={character.maxAbilitySlots}
          onCommit={(maxAbilitySlots) => update((c) => ({ ...c, maxAbilitySlots }))}
        />
        <CountField
          label="Max Fate Points"
          value={character.maxFP}
          onCommit={(maxFP) => update((c) => ({
            ...c,
            maxFP,
            currentFP: Math.min(c.currentFP, maxFP),
          }))}
        />
      </div>
      <p>Use Level Up to apply attribute and skill bonuses.</p>
      {used > character.maxAbilitySlots && (
        <p role="status">
          {formatSlots(used)} slots in use. Move abilities to the pool or increase Ability Slots.
        </p>
      )}
      <details>
        <summary>Resources and death saves</summary>
        <div className="character-values__fields">
          <CountField
            label="Current HP"
            value={character.currentHP}
            max={effectiveCombatStats(character).maxHP}
            onCommit={(currentHP) => update((c) => ({ ...c, currentHP }))}
          />
          <CountField
            label="Temp HP"
            value={character.tempHP}
            onCommit={(tempHP) => update((c) => ({ ...c, tempHP }))}
          />
          <CountField
            label="Current Endurance"
            value={character.currentEND}
            max={MAX_END}
            onCommit={(currentEND) => update((c) => ({ ...c, currentEND }))}
          />
          <CountField
            label="Current Action Points"
            value={character.currentAP}
            max={MAX_AP}
            onCommit={(currentAP) => update((c) => ({ ...c, currentAP }))}
          />
          <CountField
            label="Current Fate Points"
            value={character.currentFP}
            max={character.maxFP}
            onCommit={(currentFP) => update((c) => ({ ...c, currentFP }))}
          />
          {character.customResourceBars.map((bar) => (
            <CountField
              key={bar.id}
              label={bar.name}
              value={bar.current}
              max={bar.max}
              onCommit={(current) => update((c) => ({
                ...c,
                customResourceBars: c.customResourceBars.map((b) =>
                  b.id === bar.id ? { ...b, current } : b,
                ),
              }))}
            />
          ))}
          {(['successes', 'failures'] as const).map((key) => (
            <CountField
              key={key}
              label={`Death save ${key}`}
              value={character.deathSaves[key]}
              max={3}
              onCommit={(count) => update((c) => ({
                ...c,
                deathSaves: { ...c.deathSaves, [key]: count },
              }))}
            />
          ))}
        </div>
        <p>These edits leave wounds unchanged. Use Damage / Heal in View mode to apply damage.</p>
      </details>
    </section>
  )
}
