/**
 * TabBar — folder-tab navigation rendered above the HeroSection inside the
 * CharacterSheet.
 *
 * The first tab ("Main") is implicit and always present — it shows the default
 * sheet layout (Hero, Core Ability, Slotted Abilities, etc.). Additional tabs
 * are user-created via the "+" button and fully editable (reorder, rename, delete).
 *
 * In edit mode, each custom tab shows inline rename and delete controls. The
 * tab bar is hidden entirely in view mode when there are no custom tabs.
 */

import { useState, type ReactNode } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Plus, X, Check, Pencil, GripVertical } from '@/components/ui/icons'
import { useCharacterStore } from '@/store/characterStore'
import ConfirmModal from '@/components/sheet/ConfirmModal'
import type { CustomTab } from '@/types'
import type { SheetMode } from '@/pages/CharacterSheetPage'

export interface TabBarProps {
  /** Currently active tab id ('main' for the built-in tab). */
  activeTab: string
  /** Switch to a different tab. */
  onTabChange: (tabId: string) => void
  mode?: SheetMode
}

// Releasing over Main, the add button or outside the bar cancels the move.
// Keyboard drags have no pointer, so match the tab at the new coordinates.
const tabCollision: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : closestCorners(args)

interface CustomTabItemProps {
  tab: CustomTab
  selected: boolean
  children: ReactNode
}

function CustomTabItem({ tab, selected, children }: CustomTabItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
    activeIndex,
    index,
  } = useSortable({ id: tab.id })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={
        'tab-bar__tab' +
        (selected ? ' tab-bar__tab--active' : '') +
        (listeners ? ' tab-bar__tab--movable' : '') +
        (isDragging ? ' tab-bar__tab--dragging' : '')
      }
      data-drop={isOver && !isDragging ? (activeIndex < index ? 'after' : 'before') : undefined}
      onPointerDown={(e) => listeners?.onPointerDown(e)}
    >
      {listeners && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          onKeyDown={(e) => listeners.onKeyDown(e)}
          className="tab-bar__grip"
          aria-label={`Move ${tab.name} tab`}
          title="Drag to reorder"
        >
          <GripVertical size={14} />
        </button>
      )}
      {children}
    </div>
  )
}

export default function TabBar({
  activeTab,
  onTabChange,
  mode = 'view',
}: TabBarProps) {
  const isEdit = mode === 'edit'
  const customTabs = useCharacterStore((s) => s.currentCharacter?.customTabs ?? [])
  const reorderCustomTab = useCharacterStore((s) => s.reorderCustomTab)
  const addCustomTab = useCharacterStore((s) => s.addCustomTab)
  const renameCustomTab = useCharacterStore((s) => s.renameCustomTab)
  const removeCustomTab = useCharacterStore((s) => s.removeCustomTab)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')
  const [tabToDelete, setTabToDelete] = useState<{ id: string; name: string } | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  // Hide tab bar entirely when there are no custom tabs and not in edit mode.
  if (customTabs.length === 0 && !isEdit) return null

  const canReorder = isEdit && customTabs.length > 1 && editingId === null
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Picked up ${customTabs.find((tab) => tab.id === active.id)?.name}.`,
    onDragOver: ({ over }) => {
      if (!over) return 'Outside the custom tabs.'
      const position = customTabs.findIndex((tab) => tab.id === over.id) + 1
      return `Custom tab position ${position} of ${customTabs.length}.`
    },
    onDragEnd: ({ over }) => over ? 'Tab dropped.' : 'Move cancelled.',
    onDragCancel: () => 'Move cancelled.',
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!canReorder || !over || active.id === over.id) return
    const from = customTabs.findIndex((tab) => tab.id === active.id)
    const to = customTabs.findIndex((tab) => tab.id === over.id)
    if (from !== -1 && to !== -1) reorderCustomTab(from, to)
  }

  const startRename = (id: string, currentName: string) => {
    setEditingId(id)
    setDraftName(currentName)
  }

  const commitRename = () => {
    if (editingId && draftName.trim()) {
      renameCustomTab(editingId, draftName.trim())
    }
    setEditingId(null)
    setDraftName('')
  }

  const cancelRename = () => {
    setEditingId(null)
    setDraftName('')
  }

  const handleAddTab = () => {
    const newId = addCustomTab()
    if (!newId) return // at MAX_CUSTOM_TABS limit
    onTabChange(newId)
    // Auto-enter rename mode for the new tab.
    setEditingId(newId)
    setDraftName('New Tab')
  }

  const handleRemoveTab = (tabId: string) => {
    const tab = customTabs.find((t) => t.id === tabId)
    if (!tab) return
    setTabToDelete({ id: tabId, name: tab.name })
  }

  const handleConfirmDeleteTab = () => {
    if (!tabToDelete) return
    removeCustomTab(tabToDelete.id)
    if (activeTab === tabToDelete.id) {
      onTabChange('main')
    }
    setTabToDelete(null)
  }

  return (
    <div className="tab-bar" role="tablist" aria-label="Character sheet tabs">
      {/* Main tab — always present */}
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'main'}
        className={
          'tab-bar__tab' + (activeTab === 'main' ? ' tab-bar__tab--active' : '')
        }
        onClick={() => onTabChange('main')}
      >
        Main
      </button>

      <DndContext
        sensors={sensors}
        collisionDetection={tabCollision}
        onDragEnd={handleDragEnd}
        accessibility={{ announcements }}
      >
        {/* Tabs vary in width and wrap. Mark the destination without stretching neighbors. */}
        <SortableContext items={customTabs} disabled={!canReorder} strategy={() => null}>
          {customTabs.map((tab) => (
            <CustomTabItem key={tab.id} tab={tab} selected={activeTab === tab.id}>
              {isEdit && editingId === tab.id ? (
                <span className="tab-bar__rename">
                  <input
                    type="text"
                    className="sheet-input tab-bar__rename-input"
                    value={draftName}
                    autoFocus
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename()
                      if (e.key === 'Escape') cancelRename()
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn--icon tab-bar__rename-btn"
                    onClick={commitRename}
                    aria-label="Confirm rename"
                  >
                    <Check size={14} />
                  </button>
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className="tab-bar__tab-label"
                    onClick={() => onTabChange(tab.id)}
                  >
                    {tab.name}
                  </button>
                  {isEdit && (
                    <span
                      className="tab-bar__tab-actions"
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="btn btn--icon tab-bar__tab-action-btn"
                        onClick={() => startRename(tab.id, tab.name)}
                        aria-label="Rename tab"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        className="btn btn--icon tab-bar__tab-action-btn tab-bar__tab-action-btn--danger"
                        onClick={() => handleRemoveTab(tab.id)}
                        aria-label="Delete tab"
                      >
                        <X size={14} />
                      </button>
                    </span>
                  )}
                </>
              )}
            </CustomTabItem>
          ))}
        </SortableContext>
      </DndContext>

      {/* Add tab button — edit mode only */}
      {isEdit && (
        <button
          type="button"
          className="tab-bar__add-btn"
          onClick={handleAddTab}
          disabled={customTabs.length >= 6}
          aria-label="Add new tab"
          title={customTabs.length >= 6 ? 'Maximum of 6 custom tabs' : 'Add new tab'}
        >
          <Plus size={16} />
        </button>
      )}

      {tabToDelete && (
        <ConfirmModal
          title="Delete Tab?"
          message={
            <>
              Are you sure you want to delete{' '}
              <strong>"{tabToDelete.name}"</strong>? This removes the tab and
              all its content. This cannot be undone.
            </>
          }
          confirmLabel="Delete"
          cancelLabel="Cancel"
          variant="danger"
          onConfirm={handleConfirmDeleteTab}
          onClose={() => setTabToDelete(null)}
        />
      )}
    </div>
  )
}
