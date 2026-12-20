/**
 * CharacterSheet — the full character sheet layout.
 *
 * The sheet uses a **vertical flex layout** with a fixed section hierarchy.
 * Sections never shift position when abilities are added or removed — dynamic
 * content is contained within bounded sections (Core Ability, Slotted
 * Abilities, Ability Pool).
 *
 * Layout order (top → bottom):
 *   1. Hero Section — portrait, name, Attributes strip, Combat Stats
 *   2. Core Ability — innate, basic attack, fatebreaker
 *   3. Slotted Abilities — draggable card grid (max 3 per row)
 *   4. Ability Pool — draggable card grid (max 3 per row)
 *   5. Skills — skill list
 *   6. Bio — physical description, backstory
 *
 * The `mode` prop controls editability: "edit" makes fields editable,
 * "view" makes them read-only (for live sessions).
 */

import { useState } from 'react'

import { useCharacterStore } from '@/store/characterStore'
import { useAppThemeStore } from '@/store/appThemeStore'
import { useCharacterSheetThemeStore } from '@/store/characterSheetThemeStore'
import {
  appThemeSheetVars,
  appThemeStatColors,
  colorVars,
} from '@/lib/themeUtils'
import { useImportedFonts } from '@/hooks/useImportedFonts'
import type { Character, SheetColors } from '@/types'
import type { SheetMode } from '@/pages/CharacterSheetPage'

import AbilitiesDndContext from '@/components/sheet/AbilitiesDndContext'
import AbilityPoolSection from '@/components/sheet/AbilityPoolSection'
import CoreAbilitySection from '@/components/sheet/CoreAbilitySection'
import CustomTabContent from '@/components/sheet/CustomTabContent'
import ExportDialog from '@/components/sheet/ExportDialog'
import HeroSection from '@/components/sheet/HeroSection'
import MilestoneDialog from '@/components/sheet/MilestoneDialog'
import ProfileSection from '@/components/sheet/ProfileSection'
import SkillsSection from '@/components/sheet/SkillsSection'
import SlottedAbilitiesSection from '@/components/sheet/SlottedAbilitiesSection'
import TabBar from '@/components/sheet/TabBar'

import '@/components/sheet/sheet.css'
import '@/components/sheet/player-hero.css'

export interface CharacterSheetProps {
  character?: Character
  mode?: SheetMode
  onModeChange?: (mode: SheetMode) => void
  /** Toggles the customization drawer (rendered by the page, not the sheet). */
  onCustomizeToggle?: () => void
}

/**
 * Lighten or darken a hex color by `amt` (0-255 each channel cap). Positive
 * lightens toward white, negative darkens toward black.
 */
function shift(hex: string, amt: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const num = parseInt(m[1], 16)
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + amt))
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amt))
  const b = Math.min(255, Math.max(0, (num & 0xff) + amt))
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

/**
 * Extended color vars for the character sheet — adds `--danger-hover` and
 * `--sheet-bg` on top of the shared base mapping.
 */
function sheetColorVars(colors: SheetColors): Record<string, string> {
  return {
    ...colorVars(colors),
    '--danger-hover': shift(colors.danger, 16),
  }
}

export default function CharacterSheet({
  character,
  mode = 'view',
  onModeChange,
  onCustomizeToggle,
}: CharacterSheetProps) {
  const storeCharacter = useCharacterStore((s) => s.currentCharacter)
  const updateSectionViewMode = useCharacterStore((s) => s.updateSectionViewMode)
  const setSlottedViewMode = (m: 'grid' | 'list') => updateSectionViewMode('slottedAbilities', m)
  const setPoolViewMode = (m: 'grid' | 'list') => updateSectionViewMode('abilityPool', m)

  // Settings → Character Sheets → "Match app theme" turns the sheet into the
  // same presentation an NPC sheet always uses: the app theme's palette and
  // default card background, the app chrome's fonts (inherited, like every
  // other menu), no custom CSS, no flat-section layout override, and no
  // Customize button. Cosmetic and read-only — the character's config is only
  // read, never written, so turning the switch back off restores every custom
  // value.
  const matchAppTheme = useCharacterSheetThemeStore((s) => s.matchAppTheme)
  const appTheme = useAppThemeStore((s) => s.theme)

  const EMPTY_FONTS: never[] = []
  const importedFonts = useCharacterStore((s) => s.currentCharacter?.config.importedFonts ?? EMPTY_FONTS)
  useImportedFonts(matchAppTheme ? EMPTY_FONTS : importedFonts)

  const char = character ?? storeCharacter
  const [showMilestoneDialog, setShowMilestoneDialog] = useState(false)
  const [showExport, setShowExport] = useState(false)
  const [activeTab, setActiveTab] = useState('main')

  if (!char) return null

  const slottedViewMode = char.viewModes.slottedAbilities
  const poolViewMode = char.viewModes.abilityPool

  const { config } = char
  const c = config.colors
  const styleVars = matchAppTheme
    ? appThemeSheetVars(appTheme)
    : ({
        '--sheet-bg': config.backgroundColor,
        '--sheet-heading-font': config.sectionHeadingFontFamily,
        '--sheet-heading-weight': config.sectionHeadingFontWeight,
        '--sheet-label-font': config.labelFontFamily,
        '--sheet-text-font': config.textFontFamily,
        '--sheet-helper-font': config.helperTextFontFamily,
        ...sheetColorVars(c),
      } as React.CSSProperties)

  return (
    <div
      className={
        'character-sheet' +
        (!matchAppTheme && config.hideSectionBackground
          ? ' character-sheet--flat'
          : '') +
        (mode === 'edit' ? ' character-sheet--edit' : ' character-sheet--view')
      }
      style={styleVars}
    >
      {!matchAppTheme && config.customCss && (
        <style
          dangerouslySetInnerHTML={{ __html: config.customCss }}
        />
      )}

      {onModeChange && (
        <div className="mode-toggle mode-toggle--floating" role="tablist" aria-label="Sheet mode">
          <button
            className={'mode-toggle__btn' + (mode === 'view' ? ' mode-toggle__btn--active' : '')}
            type="button"
            role="tab"
            aria-selected={mode === 'view'}
            onClick={() => onModeChange('view')}
          >
            View
          </button>
          <button
            className={'mode-toggle__btn' + (mode === 'edit' ? ' mode-toggle__btn--active' : '')}
            type="button"
            role="tab"
            aria-selected={mode === 'edit'}
            onClick={() => onModeChange('edit')}
          >
            Edit
          </button>
        </div>
      )}

      <TabBar activeTab={activeTab} onTabChange={setActiveTab} mode={mode} />

      {activeTab === 'main' ? (
        <>
          <HeroSection
            character={char}
            mode={mode}
            onLevelUp={() => setShowMilestoneDialog(true)}
            onCustomize={matchAppTheme ? undefined : onCustomizeToggle}
            onExport={() => setShowExport(true)}
            tokenColors={matchAppTheme ? appThemeStatColors(appTheme) : undefined}
          />

          <CoreAbilitySection
            innateDescription={char.innateDescription}
            innateAbilities={char.innateAbilities}
            basicAttack={char.basicAttack}
            fatebreaker={char.fatebreaker}
            mode={mode}
          />

          <AbilitiesDndContext
            maxSlots={char.maxAbilitySlots}
            slottedAbilities={char.slottedAbilities}
          >
            <SlottedAbilitiesSection
              abilities={char.slottedAbilities}
              maxSlots={char.maxAbilitySlots}
              mode={mode}
              viewMode={slottedViewMode}
              onViewModeChange={setSlottedViewMode}
            />

            <AbilityPoolSection
              abilities={char.abilityPool}
              mode={mode}
              viewMode={poolViewMode}
              onViewModeChange={setPoolViewMode}
            />
          </AbilitiesDndContext>

          <div className="character-sheet__bottom">
            <SkillsSection character={char} skills={char.skills} mode={mode} />
            <ProfileSection
              physicalDescription={char.physicalDescription}
              backstory={char.backstory}
              characterId={char.id}
              mode={mode}
            />
          </div>
        </>
      ) : (
        (() => {
          const tab = char.customTabs.find((t) => t.id === activeTab)
          if (!tab) {
            // Tab was deleted — fall back to main.
            return (
              <p className="sheet-section__empty muted">
                Tab not found.
              </p>
            )
          }
          return <CustomTabContent tab={tab} mode={mode} />
        })()
      )}

      {showMilestoneDialog && (
        <MilestoneDialog onClose={() => setShowMilestoneDialog(false)} />
      )}

      {showExport && (
        <ExportDialog open={showExport} onClose={() => setShowExport(false)} />
      )}
    </div>
  )
}
