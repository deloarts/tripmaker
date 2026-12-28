<script setup lang="ts">
import { drawTopo } from '@/app/layouts/topo'

/**
 * The drawing behind the sign-in card: the contour lines of a mountain
 * landscape, a new one on every visit. It is decoration only, so assistive
 * technology skips it. Its colours come from the layout around it.
 */
const WIDTH = 1440
const HEIGHT = 900
const topo = drawTopo(Math.floor(Math.random() * 2 ** 32), WIDTH, HEIGHT)
</script>

<template>
  <svg
    class="topo-backdrop"
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    data-testid="topo-backdrop"
  >
    <path class="contour" :d="topo.contours" />
    <path class="contour index" :d="topo.indexContours" />
  </svg>
</template>

<style scoped lang="scss">
.topo-backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.contour {
  fill: none;
  stroke: var(--auth-contour);
  stroke-width: 1;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;

  &.index {
    stroke: var(--auth-contour-index);
    stroke-width: 1.5;
  }
}
</style>
