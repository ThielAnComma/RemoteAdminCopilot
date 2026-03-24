<template>
  <v-dialog
    v-model="isOpen"
    max-width="520"
    persistent
    scrollable
  >
    <v-card>
      <v-card-title class="text-h6 pt-4">
        {{ isEditMode ? 'Datenraum bearbeiten' : 'Neuer Datenraum' }}
      </v-card-title>

      <v-card-text>
        <v-form ref="formRef" @submit.prevent>
          <v-text-field
            v-model="form.name"
            label="Name"
            :rules="[rules.required, rules.noSpaces]"
            :disabled="isEditMode"
            hint="Eindeutiger Bezeichner (keine Leerzeichen)"
            persistent-hint
            autofocus
            class="mb-2"
          />

          <v-select
            v-model="form.scope"
            label="Scope"
            :items="scopeItems"
            :rules="[rules.required]"
            :disabled="isEditMode"
            :hint="isEditMode ? 'Scope kann nach dem Anlegen nicht geändert werden' : undefined"
            :persistent-hint="isEditMode"
            class="mb-2"
          />

          <v-text-field
            v-model="form.owner"
            label="Owner"
            hint="Optional – Besitzer / zuständige Person"
            persistent-hint
            class="mb-2"
          />

          <v-checkbox
            v-model="form.nonListable"
            label="NonListable"
            :disabled="isEditMode"
            :hint="isEditMode ? 'NonListable kann nach dem Anlegen nicht geändert werden' : 'Datenraum in Auflistungen verbergen'"
            persistent-hint
            density="comfortable"
          />

          <!-- Anzeigename + Beschreibung: nur im Edit-Modus via SetCubeConfiguration -->
          <template v-if="isEditMode">
            <v-divider class="my-4" />
            <p class="text-caption text-medium-emphasis mb-3">
              Anzeigename und Beschreibung werden separat gespeichert (SetCubeConfiguration).
            </p>
            <v-text-field
              v-model="form.displayName"
              label="Anzeigename"
              hint="Optionaler Anzeigename (überschreibt den technischen Namen in der UI)"
              persistent-hint
              class="mb-2"
            />
            <v-textarea
              v-model="form.description"
              label="Beschreibung"
              hint="Optionale Beschreibung des Datenraums"
              persistent-hint
              rows="3"
              auto-grow
            />
          </template>
        </v-form>
      </v-card-text>

      <v-card-actions class="pb-4 pr-4">
        <v-spacer />
        <v-btn variant="text" :disabled="saving" @click="close">Abbrechen</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :loading="saving"
          @click="save"
        >
          {{ isEditMode ? 'Speichern' : 'Anlegen' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useMultiCubeStore } from '@/stores/multiCubeStore'
import type { CubeDefinition, CubeDetails, DefinitionScope } from '@/models'

const SCOPE_OPTIONS: DefinitionScope[] = ['System', 'Private', 'Shared']
const scopeItems = SCOPE_OPTIONS.map(s => ({ title: s, value: s }))

const rules = {
  required: (v: unknown) => !!v || 'Pflichtfeld',
  noSpaces:  (v: string) => !/\s/.test(v) || 'Keine Leerzeichen erlaubt',
}

// ── Props & Emits ───────────────────────────────────────────────────────────

interface Props {
  modelValue: boolean
  cube?:      CubeDefinition | null
  details?:   CubeDetails | null
}

const props = withDefaults(defineProps<Props>(), {
  cube:    null,
  details: null,
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
}>()

// ── State ───────────────────────────────────────────────────────────────────

const formRef = ref<{ validate(): Promise<{ valid: boolean }> } | null>(null)
const saving  = ref(false)

const form = ref(emptyForm())

function emptyForm() {
  return {
    name:        '',
    scope:       'Shared' as DefinitionScope,
    owner:       '',
    nonListable: false,
    displayName: '',
    description: '',
  }
}

// ── Computed ────────────────────────────────────────────────────────────────

const isOpen = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

const isEditMode = computed(() => props.cube != null)

// ── Watchers ─────────────────────────────────────────────────────────────────

// Prefill form when dialog opens or cube changes
watch(
  () => [props.modelValue, props.cube] as const,
  ([open, cube]) => {
    if (open) {
      form.value = cube
        ? {
            name:        cube.name,
            scope:       cube.scope,
            owner:       cube.owner ?? '',
            nonListable: cube.nonListable,
            displayName: props.details?.displayName ?? '',
            description: props.details?.description ?? '',
          }
        : emptyForm()
    }
  },
)

// ── Methods ─────────────────────────────────────────────────────────────────


const store = useMultiCubeStore()

async function save() {
  const result = await formRef.value?.validate()
  if (!result?.valid) return

  saving.value = true
  try {
    if (isEditMode.value) {
      // Im Edit-Modus nur SetCubeConfiguration aufrufen.
      // Scope und NonListable sind read-only (kein Remove+Add!).
      await store.updateCubeDetails(
        form.value.name,
        form.value.owner || null,
        form.value.displayName || null,
        form.value.description || null,
      )
    } else {
      await store.addCube({
        name:        form.value.name,
        scope:       form.value.scope,
        owner:       form.value.owner || null,
        nonListable: form.value.nonListable,
      })
    }
    emit('saved')
    emit('update:modelValue', false)
  } catch (e) {
    // store.error wurde bereits vom Store gesetzt und erscheint als Banner in der View
    console.error('[DataSpaceDialog] save() fehlgeschlagen:', e)
  } finally {
    saving.value = false
  }
}

function close() {
  if (!saving.value) emit('update:modelValue', false)
}
</script>
