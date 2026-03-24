<template>
  <v-app>

    <!-- ── App-Bar (INFONEA® Horizon Navy-Header) ─────────────────────────── -->
    <v-app-bar
      elevation="0"
      :color="horizonColors.headerBg"
      height="40"
      class="ra-appbar"
    >
      <v-app-bar-title>
        <span class="text-white font-weight-medium text-body-1">
          RemoteAdmin Copilot
        </span>
        <span
          class="text-caption ml-2"
          style="color: rgba(255,255,255,0.55); font-weight: 400"
        >
          Infonea Cube Server
        </span>
      </v-app-bar-title>
    </v-app-bar>

    <!-- ── Navigation Drawer (Horizon Anthrazit-Sidebar) ─────────────────── -->
    <v-navigation-drawer
      permanent
      theme="infoneaDark"
      :color="horizonColors.sidebarBg"
      width="220"
    >
      <!-- Drawer-Kopf: App-Icon + Name -->
      <v-list-item
        prepend-icon="mdi-server-network"
        title="RemoteAdmin"
        subtitle="Cube Server"
        nav
        class="py-3"
      />

      <v-divider style="border-color: rgba(255,255,255,0.12)" />

      <!-- Navigation -->
      <v-list density="compact" nav class="mt-1">
        <v-list-item
          prepend-icon="mdi-database"
          title="Datenräume"
          value="dataspaces"
          :to="{ name: 'dataspaces' }"
          :active-color="horizonColors.accent"
          rounded="lg"
        />
        <v-list-item
          prepend-icon="mdi-connection"
          title="Verbindungen"
          value="connections"
          :to="{ name: 'connections' }"
          :active-color="horizonColors.accent"
          rounded="lg"
        />
      </v-list>
    </v-navigation-drawer>

    <!-- ── Haupt-Content (heller Bereich) ────────────────────────────────── -->
    <v-main>
      <v-container fluid class="pa-0">
        <router-view />
      </v-container>
    </v-main>

  </v-app>
</template>

<script setup lang="ts">
import { horizonColors } from '@/plugins/vuetify'
</script>

<style>
/* ── Horizon-Logo als Hintergrundbild rechts in der App-Bar ─────────────── */
.ra-appbar .v-toolbar__content {
  background-image: url('/applicationHeaderBackgroundRight.png');
  background-position: right top;
  background-size: auto 100%; /* responsiv: Breite proportional zur 40px-Höhe */
  background-repeat: no-repeat;
}
</style>
