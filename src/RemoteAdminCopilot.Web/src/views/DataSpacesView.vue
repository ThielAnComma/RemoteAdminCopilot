<template>
  <v-container fluid class="pa-4">

    <!-- ── Toolbar ─────────────────────────────────────────────────────────── -->
    <div class="d-flex align-center mb-4">
      <div>
        <h1 class="text-h5 font-weight-medium">Datenräume</h1>
        <p class="text-body-2 text-medium-emphasis mb-0">
          Verwaltung der MultiCube-Datenräume (CubeDefinitions)
        </p>
      </div>
      <v-spacer />
      <v-text-field
        v-model="search"
        prepend-inner-icon="mdi-magnify"
        label="Suchen…"
        variant="outlined"
        density="compact"
        clearable
        hide-details
        style="max-width: 280px"
        class="mr-3"
      />
      <v-btn
        icon="mdi-refresh"
        variant="text"
        :loading="store.loadingDetails"
        :disabled="!store.isLoaded || store.loadingDetails"
        title="Details neu laden"
        class="mr-1"
        @click="store.loadCubeDetails()"
      />
      <v-btn
        color="primary"
        prepend-icon="mdi-plus"
        variant="flat"
        :disabled="store.loading"
        @click="openCreate"
      >
        Neuer Datenraum
      </v-btn>
    </div>

    <!-- ── Error banner ───────────────────────────────────────────────────── -->
    <v-alert
      v-if="store.error"
      type="error"
      variant="tonal"
      closable
      class="mb-4"
      @click:close="clearError"
    >
      {{ store.error }}
    </v-alert>

    <!-- ── Loading skeleton ───────────────────────────────────────────────── -->
    <template v-if="store.loading && !store.isLoaded">
      <v-skeleton-loader type="table-heading, table-row-divider@8" />
    </template>

    <!-- ── Data table ─────────────────────────────────────────────────────── -->
    <v-card v-else variant="outlined">
      <v-data-table
        :items="tableItems"
        :headers="headers"
        :search="search"
        :loading="store.saving"
        loading-text="Änderung wird gespeichert…"
        no-data-text="Keine Datenräume vorhanden"
        item-value="name"
        density="comfortable"
        hover
      >
        <!-- Anzeigename column: Skeleton während Details laden, sonst Wert oder Strich -->
        <template #item.displayName="{ item }">
          <v-skeleton-loader
            v-if="store.loadingDetails"
            type="text"
            width="100"
            class="my-0"
          />
          <span v-else-if="item.displayName" class="text-body-2">{{ item.displayName }}</span>
          <span v-else class="text-medium-emphasis">—</span>
        </template>

        <!-- Beschreibung column: Skeleton während Details laden, sonst Wert oder Strich -->
        <template #item.description="{ item }">
          <v-skeleton-loader
            v-if="store.loadingDetails"
            type="text"
            width="180"
            class="my-0"
          />
          <span
            v-else-if="item.description"
            class="text-body-2 text-truncate d-inline-block"
            style="max-width: 260px"
            :title="item.description"
          >{{ item.description }}</span>
          <span v-else class="text-medium-emphasis">—</span>
        </template>

        <!-- Scope column: colored chip -->
        <template #item.scope="{ item }">
          <v-chip
            :color="scopeColor(item.scope)"
            size="small"
            label
          >
            {{ item.scope }}
          </v-chip>
        </template>

        <!-- Owner column: dash when empty -->
        <template #item.owner="{ item }">
          <span v-if="item.owner" class="text-body-2">{{ item.owner }}</span>
          <span v-else class="text-medium-emphasis">—</span>
        </template>

        <!-- Verzeichnis column: truncated with tooltip -->
        <template #item.directory="{ item }">
          <span
            v-if="item.directory"
            class="text-body-2 text-truncate d-inline-block"
            style="max-width: 220px"
            :title="item.directory"
          >{{ item.directory }}</span>
          <span v-else class="text-medium-emphasis">—</span>
        </template>

        <!-- NonListable column: icon -->
        <template #item.nonListable="{ item }">
          <v-icon
            v-if="item.nonListable"
            color="warning"
            icon="mdi-eye-off-outline"
            size="small"
            title="NonListable"
          />
          <v-icon
            v-else
            color="success"
            icon="mdi-eye-outline"
            size="small"
            title="Listable"
          />
        </template>

        <!-- Actions column -->
        <template #item.actions="{ item }">
          <div class="d-flex ga-1 justify-end">
            <v-btn
              icon="mdi-pencil-outline"
              variant="text"
              size="small"
              density="comfortable"
              title="Bearbeiten"
              @click="openEdit(item)"
            />
            <v-btn
              icon="mdi-delete-outline"
              variant="text"
              size="small"
              density="comfortable"
              color="error"
              title="Löschen"
              @click="confirmDelete(item)"
            />
          </div>
        </template>
      </v-data-table>
    </v-card>

    <!-- ── Create / Edit dialog ───────────────────────────────────────────── -->
    <DataSpaceDialog
      v-model="dialogOpen"
      :cube="editTarget"
      :details="editTarget ? store.cubeDetails[editTarget.name] ?? null : null"
      @saved="onSaved"
    />

    <!-- ── Delete confirmation ────────────────────────────────────────────── -->
    <ConfirmDialog
      ref="confirmDialogRef"
      title="Datenraum löschen"
      :message="`Datenraum '${deleteTarget?.name}' wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.`"
      :confirmLabel="'Löschen'"
      icon="mdi-delete-alert-outline"
      @confirmed="executeDelete"
    />

    <!-- ── Success snackbar ───────────────────────────────────────────────── -->
    <v-snackbar
      v-model="snackbar"
      :timeout="3000"
      color="success"
    >
      <v-icon icon="mdi-check-circle-outline" class="mr-2" />
      {{ snackbarText }}
    </v-snackbar>

  </v-container>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useMultiCubeStore } from '@/stores/multiCubeStore'
import type { CubeDefinition, DefinitionScope } from '@/models'
import DataSpaceDialog from '@/components/DataSpaceDialog.vue'
import ConfirmDialog   from '@/components/ConfirmDialog.vue'

// ── Store ────────────────────────────────────────────────────────────────────

const store = useMultiCubeStore()

onMounted(() => {
  if (!store.isLoaded) store.load()
})

// ── Suche + kombinierte Tabellenzeilen ───────────────────────────────────────

const search = ref('')

const tableItems = computed(() =>
  store.cubes.map(cube => ({
    ...cube,
    displayName: store.cubeDetails[cube.name]?.displayName ?? null,
    description: store.cubeDetails[cube.name]?.description ?? null,
  })),
)

// ── Table headers ─────────────────────────────────────────────────────────────

const headers = [
  { title: 'Name',         key: 'name',        sortable: true  },
  { title: 'Anzeigename',  key: 'displayName', sortable: true  },
  { title: 'Beschreibung', key: 'description', sortable: true  },
  { title: 'Scope',        key: 'scope',       sortable: true,  width: '120px' },
  { title: 'Owner',        key: 'owner',       sortable: true  },
  { title: 'Verzeichnis',  key: 'directory',   sortable: true  },
  { title: 'NonListable',  key: 'nonListable', sortable: true,  width: '120px', align: 'center' as const },
  { title: '',             key: 'actions',     sortable: false, width: '96px',  align: 'end'    as const },
]

// ── Scope color helper ────────────────────────────────────────────────────────

function scopeColor(scope: DefinitionScope): string {
  switch (scope) {
    case 'System':  return 'blue-grey'
    case 'Private': return 'deep-purple'
    case 'Shared':  return 'teal'
    default:        return 'grey'
  }
}

// ── Create / Edit dialog ──────────────────────────────────────────────────────

const dialogOpen = ref(false)
const editTarget = ref<CubeDefinition | null>(null)

function openCreate() {
  editTarget.value = null
  dialogOpen.value = true
}

function openEdit(cube: CubeDefinition) {
  editTarget.value = cube
  dialogOpen.value = true
}

function onSaved() {
  showSnackbar(editTarget.value ? 'Datenraum gespeichert.' : 'Datenraum angelegt.')
}

// ── Delete ────────────────────────────────────────────────────────────────────

const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null)
const deleteTarget     = ref<CubeDefinition | null>(null)

function confirmDelete(cube: CubeDefinition) {
  deleteTarget.value = cube
  confirmDialogRef.value?.open()
}

async function executeDelete() {
  if (!deleteTarget.value) return
  const name = deleteTarget.value.name
  await store.removeCube(name)
  if (!store.error) showSnackbar(`Datenraum „${name}" gelöscht.`)
  deleteTarget.value = null
}

// ── Error handling ────────────────────────────────────────────────────────────

function clearError() {
  store.clearError()
}

// ── Snackbar ─────────────────────────────────────────────────────────────────

const snackbar     = ref(false)
const snackbarText = ref('')

function showSnackbar(text: string) {
  snackbarText.value = text
  snackbar.value     = true
}
</script>
