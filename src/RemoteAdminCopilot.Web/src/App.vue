<template>
  <v-app>
    <v-navigation-drawer permanent>
      <v-list-item
        title="RemoteAdmin Copilot"
        subtitle="Infonea Cube Server"
        prepend-icon="mdi-server-network"
        nav
      />
      <v-divider />
      <v-list density="compact" nav>
        <v-list-item
          prepend-icon="mdi-database"
          title="Datenräume"
          value="dataspaces"
          :to="{ name: 'dataspaces' }"
        />
        <v-list-item
          prepend-icon="mdi-connection"
          title="Verbindungen"
          value="connections"
          :to="{ name: 'connections' }"
        />
      </v-list>
    </v-navigation-drawer>

    <v-main>
      <v-container fluid>
        <router-view />
      </v-container>
    </v-main>
  </v-app>
</template>

<script setup lang="ts">
// Leer – App.vue ist nur das Shell-Layout
</script>
