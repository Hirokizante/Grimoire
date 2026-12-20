import { Star, X } from '@/components/ui/icons'
import { useCharacterStore } from '@/store/characterStore'
import { useListPrefsStore, type ListSortKey } from '@/store/listPrefsStore'
import type { Character } from '@/types'
import SheetLabelPills from './SheetLabelPills'

interface SheetGalleryProps {
  sheets: Character[]
  sortKey: ListSortKey
  viewMode: 'grid' | 'list'
  onDelete: (sheet: Character) => void
}

function formatUpdatedAt(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Both galleries pass only sheets that match their active filters. */
export default function SheetGallery({ sheets, sortKey, viewMode, onDelete }: SheetGalleryProps) {
  const selectCharacter = useCharacterStore((s) => s.selectCharacter)
  const favoriteIds = useListPrefsStore((s) => s.favoriteIds)
  const setFavorite = useListPrefsStore((s) => s.setFavorite)
  const grid = viewMode === 'grid'
  const portraitClass = grid ? 'card-portrait' : 'character-list__portrait'

  const sorted = [...sheets].sort((a, b) => {
    const pinned = Number(favoriteIds.has(b.id)) - Number(favoriteIds.has(a.id))
    if (pinned) return pinned
    switch (sortKey) {
      case 'name':
        return a.name.localeCompare(b.name)
      case 'created':
        return b.createdAt.localeCompare(a.createdAt)
      case 'modified':
        return b.updatedAt.localeCompare(a.updatedAt)
    }
  })

  return (
    <ul className={grid ? 'card-grid' : 'character-list'} role="list">
      {sorted.map((sheet) => {
        const favorite = favoriteIds.has(sheet.id)
        const info = (
          <>
            <span className={grid ? 'card-name' : 'character-list__name'}>{sheet.name}</span>
            <span className={grid ? 'card-meta' : 'character-list__meta'}>
              {sheet.kind === 'npc'
                ? `${sheet.npcStats?.hp ?? 0} HP`
                : `${sheet.milestones} ${sheet.milestones === 1 ? 'milestone' : 'milestones'}`}
              {' · '}{formatUpdatedAt(sheet.updatedAt)}
            </span>
            <SheetLabelPills labels={sheet.labels} size="sm" />
          </>
        )
        return (
          <li key={sheet.id} className={grid ? 'card' : 'character-list__item'}>
            <button
              className={grid ? 'card-main' : 'character-list__main'}
              type="button"
              onClick={() => selectCharacter(sheet.id)}
            >
              {sheet.portrait ? (
                <img className={portraitClass} src={sheet.portrait} alt={sheet.name} />
              ) : (
                <div className={`${portraitClass} ${portraitClass}--empty`} aria-hidden />
              )}
              {grid ? info : <div className="character-list__info">{info}</div>}
            </button>
            <button
              className="sheet-favorite"
              type="button"
              aria-label={`Favorite ${sheet.name}`}
              aria-pressed={favorite}
              title={favorite ? 'Remove from favorites' : 'Add to favorites'}
              onClick={() => setFavorite(sheet.id, !favorite)}
            >
              <Star size={18} aria-hidden />
            </button>
            <button
              className={grid ? 'card-delete' : 'character-list__delete'}
              type="button"
              aria-label={`Delete ${sheet.name}`}
              onClick={() => onDelete(sheet)}
            >
              <X size={14} />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
