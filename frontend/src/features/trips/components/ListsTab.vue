<script setup lang="ts">
/**
 * Packing and to-do lists. Ticking an entry saves at once, so two people can
 * pack together. An entry is moved by its handle, with a mouse, a finger or
 * the arrow keys.
 */
import { nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useConfirm } from 'openvue/useconfirm'

import { addList, deleteList, updateList } from '@/features/trips/api/trips'
import { useTripChanges, useTripStore } from '@/features/trips/tripStore'
import type { ListRequest, TripList } from '@/features/trips/types'

defineProps<{ lists: readonly TripList[]; editable: boolean }>()

const { t } = useI18n()
const confirm = useConfirm()
const store = useTripStore()
const change = useTripChanges()
const drafts = ref<Record<string, string>>({})
const renaming = ref<string | null>(null)

const create = (kind: TripList['kind']) =>
  change((id, version) => addList(id, version, { title: t(`trips.lists.${kind}`), kind, entries: [] }))

/** Changes a list as it is when its turn comes, so quick ticks all count. */
function edit(list: TripList, update: (body: ListRequest) => void) {
  return change((id, version) => {
    const current = store.trip?.lists.find((l) => l.id === list.id) ?? list
    const body: ListRequest = { title: current.title, kind: current.kind, entries: current.entries.map((e) => ({ ...e })) }
    update(body)
    return updateList(id, version, list.id, body)
  })
}

async function add(list: TripList) {
  const text = drafts.value[list.id]?.trim()
  if (!text) return
  drafts.value[list.id] = ''
  // What could not be saved goes back into the field.
  if (!(await edit(list, (body) => body.entries.push({ id: null, text, done: false })))) drafts.value[list.id] = text
}

const tick = (list: TripList, entryId: string, done: boolean) =>
  edit(list, (body) => {
    for (const entry of body.entries) if (entry.id === entryId) entry.done = done
  })
const removeEntry = (list: TripList, entryId: string) =>
  edit(list, (body) => (body.entries = body.entries.filter((e) => e.id !== entryId)))

/** Moves an entry to the index `to` answers for its present one, so quick key presses add up. */
const move = (list: TripList, entryId: string, to: (from: number) => number) =>
  edit(list, ({ entries }) => {
    const from = entries.findIndex((e) => e.id === entryId)
    if (from >= 0) entries.splice(Math.max(0, to(from)), 0, ...entries.splice(from, 1))
  })

const dragged = ref<string | null>(null)
/** The gap the dragged entry would go to, counted from the top of its list. */
const gap = ref<number | null>(null)

// Pointer events instead of the browser's drag and drop, which touch screens do not have.
function startDrag(event: PointerEvent, entryId: string) {
  if (event.button !== 0) return
  const handle = event.currentTarget as HTMLElement
  handle.setPointerCapture(event.pointerId)
  dragged.value = entryId
}

function drag(event: PointerEvent) {
  if (!dragged.value) return
  const rows = [...(event.currentTarget as HTMLElement).closest('ul')!.children]
  gap.value = rows.filter((row) => {
    const box = row.getBoundingClientRect()
    return event.clientY > box.top + box.height / 2
  }).length
}

function endDrag() {
  dragged.value = null
  gap.value = null
}

function drop(list: TripList) {
  const [id, target] = [dragged.value, gap.value]
  endDrag()
  const from = list.entries.findIndex((e) => e.id === id)
  if (id === null || target === null || from < 0) return
  // Taking the entry out first shifts the gaps after it.
  const to = target > from ? target - 1 : target
  if (to !== from) void move(list, id, () => to)
}

async function step(event: KeyboardEvent, list: TripList, entryId: string, by: number) {
  const handle = event.currentTarget as HTMLElement
  await move(list, entryId, (from) => from + by)
  // The row was put elsewhere in the page, which can cost it the focus.
  await nextTick()
  handle.focus()
}

const pencils = new Map<string, HTMLElement | null>()

/** Ends the renaming from the keyboard, which leaves the focus on the pencil again. */
async function endRenaming(list: TripList) {
  renaming.value = null
  await nextTick()
  pencils.get(list.id)?.focus()
}

function rename(list: TripList, event: Event) {
  // Taking the field away blurs it, which must not save what Escape gave up or Enter saved.
  if (renaming.value !== list.id) return
  const title = (event.target as HTMLInputElement).value.trim()
  if (event.type === 'blur') renaming.value = null
  else void endRenaming(list)
  if (title && title !== list.title) void edit(list, (body) => (body.title = title))
}

function remove(list: TripList) {
  confirm.require({
    message: t('trips.lists.deleteConfirm', { title: list.title }),
    header: t('common.confirm'),
    acceptProps: { label: t('common.delete'), severity: 'danger' },
    rejectProps: { label: t('common.cancel'), text: true },
    accept: () => void change((id, version) => deleteList(id, version, list.id)),
  })
}
</script>

<template>
  <div class="lists">
    <p v-if="!lists.length" class="empty-note">{{ t('trips.lists.empty') }}</p>
    <section v-for="list in lists" :key="list.id" class="list">
      <header>
        <InputText
          v-if="renaming === list.id"
          :default-value="list.title"
          :aria-label="t('trips.lists.name')"
          maxlength="200"
          autofocus
          @blur="rename(list, $event)"
          @keydown.enter="rename(list, $event)"
          @keydown.esc="endRenaming(list)"
        />
        <h3 v-else class="panel-title">{{ list.title }}</h3>
        <small
          class="text-muted"
        >
          {{ t('trips.lists.progress', { done: list.entries.filter((e) => e.done).length, total: list.entries.length }) }}
        </small>
        <span v-if="editable" class="list-actions">
          <Button
            :ref="(button) => pencils.set(list.id, (button as { $el?: HTMLElement } | null)?.$el ?? null)"
            icon="mdi mdi-pencil"
            text
            rounded
            size="small"
            :aria-label="t('trips.lists.rename')"
            @click="renaming = list.id"
          />
          <Button
            icon="mdi mdi-delete-outline"
            text
            rounded
            size="small"
            severity="danger"
            :aria-label="t('trips.lists.delete')"
            @click="remove(list)"
          />
        </span>
      </header>
      <ul>
        <li
          v-for="(entry, index) in list.entries"
          :key="entry.id"
          :class="{
            dragged: dragged === entry.id,
            before: gap === index && list.entries.some((e) => e.id === dragged),
            behind: gap === list.entries.length && index === gap - 1 && list.entries.some((e) => e.id === dragged),
          }"
        >
          <button
            v-if="editable && list.entries.length > 1"
            type="button"
            class="handle"
            :aria-label="t('trips.lists.move', { text: entry.text })"
            :title="t('trips.lists.drag')"
            @pointerdown="startDrag($event, entry.id)"
            @pointermove="drag"
            @pointerup="drop(list)"
            @pointercancel="endDrag"
            @keydown.esc="endDrag"
            @keydown.up.prevent="step($event, list, entry.id, -1)"
            @keydown.down.prevent="step($event, list, entry.id, 1)"
          >
            <span class="mdi mdi-drag-vertical" aria-hidden="true" />
          </button>
          <Checkbox
            :model-value="entry.done"
            binary
            :input-id="`entry-${entry.id}`"
            :disabled="!editable"
            @update:model-value="tick(list, entry.id, $event)"
          />
          <label :for="`entry-${entry.id}`" :class="{ done: entry.done }">{{ entry.text }}</label>
          <Button
            v-if="editable"
            icon="mdi mdi-close"
            text
            rounded
            size="small"
            severity="secondary"
            :aria-label="t('trips.lists.remove', { text: entry.text })"
            @click="removeEntry(list, entry.id)"
          />
        </li>
      </ul>
      <form v-if="editable" class="list-add" @submit.prevent="add(list)">
        <InputText
          v-model="drafts[list.id]"
          :placeholder="t('trips.lists.entry')"
          :aria-label="t('trips.lists.entry')"
          maxlength="500"
          fluid
        />
        <Button type="submit" icon="mdi mdi-plus" text :aria-label="t('trips.lists.add')" />
      </form>
    </section>
    <div v-if="editable" class="list-actions">
      <Button
        size="small"
        outlined
        icon="mdi mdi-bag-suitcase-outline"
        :label="t('trips.lists.addPacking')"
        @click="create('packing')"
      />
      <Button size="small" outlined icon="mdi mdi-format-list-checks" :label="t('trips.lists.addTodo')" @click="create('todo')" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.lists,
.list {
  display: grid;
  gap: var(--space-3);
}

.list {
  gap: var(--space-1);

  header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  ul {
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 2.5rem;
    border-block: 2px solid transparent;

    &.dragged {
      opacity: 0.5;
    }

    &.before {
      border-top-color: var(--p-primary-500);
    }

    &.behind {
      border-bottom-color: var(--p-primary-500);
    }
  }

  label {
    flex: 1;
    overflow-wrap: anywhere;
  }
}

.handle {
  align-self: stretch;
  padding: 0 var(--space-1);
  color: var(--p-text-muted-color);
  font-size: var(--font-size-lg);
  background: none;
  border: 0;
  cursor: grab;
  // A finger on the handle moves the entry and not the page.
  touch-action: none;

  &:focus-visible {
    outline: 2px solid var(--p-focus-ring-color);
    outline-offset: -2px;
  }
}

.done {
  color: var(--p-text-muted-color);
  text-decoration: line-through;
}

.list header .list-actions {
  margin-inline-start: auto;
}

.list-actions,
.list-add {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.list-add {
  flex-wrap: nowrap;
}
</style>
