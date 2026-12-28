<script setup lang="ts">
/** A list of items in groups: the bookings by status, or the ideas by stop. */
import ItemCard from '@/features/trips/components/ItemCard.vue'
import type { ItemGroup } from '@/features/trips/itemGroups'
import type { Item } from '@/features/trips/types'

const selected = defineModel<string | null>('selected', { required: true })
defineProps<{ groups: readonly ItemGroup[]; editable: boolean; returnable?: boolean }>()
const emit = defineEmits<{ editItem: [item: Item]; removeItem: [item: Item]; acceptItem: [item: Item]; addReturn: [item: Item] }>()
</script>

<template>
  <section v-for="group in groups" :key="group.key" class="item-group">
    <h3 class="panel-title">{{ group.title }}</h3>
    <ItemCard
      v-for="item in group.items"
      :key="item.id"
      :item="item"
      :editable="editable"
      :selected="selected === item.id"
      @select="selected = selected === item.id ? null : item.id"
      @edit="emit('editItem', item)"
      :returnable="returnable"
      @remove="emit('removeItem', item)"
      @accept="emit('acceptItem', item)"
      @add-return="emit('addReturn', item)"
    />
  </section>
</template>

<style scoped lang="scss">
.item-group {
  display: grid;
  gap: var(--space-1);
}
</style>
