/**
 * ResourceBar — a unified segmented bar with inline +/− controls.
 *
 * The player sheet groups both buttons around the value. In compact GM
 * panels they flank the track, with the count above it.
 *
 * In edit mode the buttons are hidden (edit mode is for building the sheet,
 * not playing). An optional `onLabelClick` callback makes the label area
 * clickable (used by HP to open the DamageDialog).
 */

import { Minus, Plus, Sword } from '@/components/ui/icons'
import SegmentedBar from '@/components/ui/SegmentedBar'

export interface ResourceBarProps {
  /** Group the count with its controls on the player sheet. */
  inline?: boolean
  /** Human-readable label shown above the bar. */
  label: string
  /** Current value (filled segments count). */
  value: number
  /** Maximum value (total segments count). */
  max: number
  /** CSS color for filled segments (e.g. a CSS var or hex). */
  color: string
  /** Spend 1 resource (− button). Disabled when value ≤ 0. */
  onSpend?: () => void
  /** Restore 1 resource (+ button). Disabled when value ≥ max. */
  onRestore?: () => void
  /** Optional: make the label area clickable (e.g. HP → DamageDialog). */
  onLabelClick?: () => void
  /** Whether to show +/− buttons (hidden in edit mode). */
  interactive?: boolean
  /** Optional: tooltip for the label area. */
  labelTitle?: string
  /**
   * Render a single continuous fill instead of per-point segments.
   * Use for large pools (e.g. HP > 30) so the bar never overflows.
   */
  continuous?: boolean
}

export default function ResourceBar({
  inline = false,
  label,
  value,
  max,
  color,
  onSpend,
  onRestore,
  onLabelClick,
  interactive = false,
  labelTitle,
  continuous = false,
}: ResourceBarProps) {
  const canSpend = onSpend && value > 0
  const canRestore = onRestore && value < max

  const count = (
    <span className="resource-bar__value" aria-live="polite">
      {value}
      <span className="resource-bar__max"> / {max}</span>
    </span>
  )
  const track = (
    <div className="resource-bar__track-wrap">
      <SegmentedBar
        label=""
        value={value}
        max={max}
        color={color}
        continuous={continuous || (inline && max > 30)}
      />
    </div>
  )
  const name = <span className="resource-bar__label">{label}</span>

  return (
    <div className={'resource-bar' + (inline ? ' resource-bar--inline' : '')}>
      {onLabelClick ? (
        <button
          type="button"
          className="resource-bar__head resource-bar__head--clickable"
          aria-label={inline ? `${label} ${value} / ${max} Damage / Heal` : undefined}
          onClick={onLabelClick}
          title={labelTitle}
        >
          {name}
          {inline ? (
            <span className="resource-bar__damage"><Sword size={16} /> Damage / Heal</span>
          ) : count}
        </button>
      ) : (
        <div className="resource-bar__head" title={labelTitle}>
          {name}
          {!inline && count}
        </div>
      )}
      {inline && track}
      <div className="resource-bar__body">
        {interactive && (
          <button
            type="button"
            className="btn btn--icon resource-bar__btn"
            onClick={onSpend}
            disabled={!canSpend}
            aria-label={`Spend ${label}`}
          >
            {inline ? <Minus size={18} /> : '−'}
          </button>
        )}
        {inline ? count : track}
        {interactive && (
          <button
            type="button"
            className="btn btn--icon resource-bar__btn"
            onClick={onRestore}
            disabled={!canRestore}
            aria-label={`Restore ${label}`}
          >
            {inline ? <Plus size={18} /> : '+'}
          </button>
        )}
      </div>
    </div>
  )
}
