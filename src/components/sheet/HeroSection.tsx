/**
 * HeroSection — the top-of-sheet identity panel.
 */

import { useEffect, useId, useRef, useState } from 'react'
import { Star, Paintbrush, ArrowUpFromLine, MoreVertical } from '@/components/ui/icons'

import PortraitUploader from '@/components/sheet/PortraitUploader'
import AttributesSection from '@/components/sheet/AttributesSection'
import CharacterValues from '@/components/sheet/CharacterValues'
import StatsSection from '@/components/sheet/StatsSection'
import SheetLabelPills from '@/components/sheet/SheetLabelPills'
import EditLabelsModal from '@/components/sheet/EditLabelsModal'
import { useCharacterStore } from '@/store/characterStore'
import type { StatColorKey } from '@/lib/themeUtils'
import type { Character } from '@/types'
import type { SheetMode } from '@/pages/CharacterSheetPage'

export interface HeroSectionProps {
  character: Character
  mode?: SheetMode
  onLevelUp?: () => void
  onCustomize?: () => void
  onExport?: () => void
  /**
   * Combat Stats accents for the embedded {@link StatsSection}. Passed when
   * the sheet follows the app theme (see `characterSheetThemeStore`) so the
   * row reads like an NPC sheet's; omitted on a customized sheet, which keeps
   * its own token colors.
   */
  tokenColors?: Partial<Record<StatColorKey, string>>
}

export default function HeroSection({ character, mode = 'view', onLevelUp, onCustomize, onExport, tokenColors }: HeroSectionProps) {
  const updateCharacter = useCharacterStore((s) => s.updateCharacter)
  const setCharacterLabels = useCharacterStore((s) => s.setCharacterLabels)
  const update = (updater: (c: Character) => Character) =>
    updateCharacter(character.id, updater)
  const setLabels = (labels: Character['labels']) =>
    setCharacterLabels(character.id, labels)
  const isEdit = mode === 'edit'
  const [showLabelEditor, setShowLabelEditor] = useState(false)

  const setName = (value: string) =>
    update((c) => ({ ...c, name: value }))

  const setPortrait = (value: string | null) =>
    update((c) => ({ ...c, portrait: value }))

  return (
    <section className="hero-section hero-section--character sheet-section">
      <div className="hero-section__identity">
        <div className="hero-section__portrait-wrap">
          {character.portrait ? (
            <img
              className="hero-section__portrait"
              src={character.portrait}
              alt={character.name}
            />
          ) : (
            <div
              className="hero-section__portrait hero-section__portrait--empty"
              aria-hidden
            />
          )}
          {isEdit && (
            <PortraitUploader portrait={character.portrait} onUpdate={setPortrait} />
          )}
        </div>

        <div className="hero-section__name-area">
          {isEdit ? (
            <input
              type="text"
              className="sheet-input hero-section__name-input"
              value={character.name}
              onChange={(e) => setName(e.target.value)}
              aria-label="Character name"
              placeholder="Character name"
            />
          ) : (
            <h2 className="hero-section__name">{character.name}</h2>
          )}
          <div className="hero-section__meta">
            {isEdit ? (
              <input
                type="text"
                className="sheet-input hero-section__player-input"
                value={character.playerName}
                onChange={(e) =>
                  update((c) => ({ ...c, playerName: e.target.value }))
                }
                aria-label="Player name"
                placeholder="Player name"
              />
            ) : (
              <span className="hero-section__player">
                {character.playerName || '—'}
              </span>
            )}
            <span className="hero-section__version">
              v{character.version}
            </span>
          </div>
          {(character.labels.length > 0 || isEdit) && (
            <div className="hero-section__labels-row">
              <SheetLabelPills labels={character.labels} />
              {isEdit && (
                <button
                  type="button"
                  className="btn btn--ghost section-add-btn"
                  onClick={() => setShowLabelEditor(true)}
                  aria-label={
                    character.labels.length === 0
                      ? 'Add labels'
                      : 'Edit labels'
                  }
                >
                  {character.labels.length === 0 ? '+ Add Label' : 'Edit Labels'}
                </button>
              )}
            </div>
          )}
        </div>

        <HeroActions onLevelUp={onLevelUp} onCustomize={onCustomize} onExport={onExport} />

        <AttributesSection
          character={character}
          attributes={character.attributes}
          mode={mode}
          variant="strip"
        />
      </div>

      {isEdit && <CharacterValues character={character} />}

      <div className="hero-section__stats-row">
        <StatsSection
          character={character}
          mode={mode}
          variant="hero"
          showCustomAttributes
          tokenColors={tokenColors}
        />
      </div>

      {showLabelEditor && (
        <EditLabelsModal
          labels={character.labels}
          onSave={setLabels}
          onClose={() => setShowLabelEditor(false)}
        />
      )}
    </section>
  )
}

function HeroActions({ onLevelUp, onCustomize, onExport }: Pick<HeroSectionProps, 'onLevelUp' | 'onCustomize' | 'onExport'>) {
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const dismiss = (event: Event) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [open])

  if (!onLevelUp && !onCustomize && !onExport) return null

  const close = () => {
    setOpen(false)
    trigger.current?.focus()
  }

  const actions = [
    { label: 'Level Up', icon: Star, action: onLevelUp, className: 'sheet-levelup-btn', title: 'Increase Milestone and apply bonuses (guided level-up)' },
    { label: 'Customize', icon: Paintbrush, action: onCustomize, className: 'sheet-customize-btn', title: 'Customize sheet appearance (colors, fonts, layout)' },
    { label: 'Export', icon: ArrowUpFromLine, action: onExport, className: 'sheet-export-btn', title: 'Export character sheet as JSON or view version history' },
  ]

  return (
    <div
      ref={container}
      className="hero-section__actions"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') close()
      }}
    >
      <button
        type="button"
        ref={trigger}
        className="btn btn--ghost hero-actions__toggle"
        aria-label="Sheet actions"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <MoreVertical size={20} />
      </button>
      <div id={id} className="hero-actions__list">
        {actions.map(({ label, icon: Icon, action, className, title }) => action && (
          <button
            key={label}
            type="button"
            className={`btn ${className}`}
            onClick={() => {
              if (open) close()
              action()
            }}
            title={title}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
