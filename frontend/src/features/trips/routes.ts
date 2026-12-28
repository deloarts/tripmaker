import type { RouteRecordRaw } from 'vue-router'

export default [
  {
    path: '/trips',
    name: 'trips',
    component: () => import('@/features/trips/views/TripsView.vue'),
    meta: { title: 'nav.trips' },
  },
  {
    path: '/trips/:id',
    name: 'trip',
    component: () => import('@/features/trips/views/PlannerView.vue'),
    meta: { title: 'nav.trips', layout: 'wide' },
  },
  {
    path: '/trips/:id/print',
    name: 'trip-print',
    component: () => import('@/features/trips/views/PrintView.vue'),
    meta: { title: 'trips.print.title' },
  },
  {
    path: '/bookings',
    name: 'bookings',
    component: () => import('@/features/trips/views/BookingsView.vue'),
    meta: { title: 'nav.bookings' },
  },
  {
    path: '/shared/trips/:token',
    name: 'shared-trip',
    component: () => import('@/features/trips/views/SharedTripView.vue'),
    meta: { title: 'trips.shared.title', layout: 'guest', requiresAuth: false },
  },
] satisfies RouteRecordRaw[]
