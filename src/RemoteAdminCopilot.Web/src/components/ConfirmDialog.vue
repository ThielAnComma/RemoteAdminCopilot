<template>
  <v-dialog
    v-model="isOpen"
    max-width="420"
    persistent
  >
    <v-card>
      <v-card-title class="text-h6 d-flex align-center ga-2 pt-4">
        <v-icon :color="color" :icon="icon" />
        {{ title }}
      </v-card-title>

      <v-card-text>{{ message }}</v-card-text>

      <v-card-actions class="pb-4 pr-4">
        <v-spacer />
        <v-btn variant="text" @click="cancel">{{ cancelLabel }}</v-btn>
        <v-btn :color="color" variant="flat" @click="confirm">{{ confirmLabel }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'

interface Props {
  title?:        string
  message?:      string
  confirmLabel?: string
  cancelLabel?:  string
  color?:        string
  icon?:         string
}

withDefaults(defineProps<Props>(), {
  title:        'Bestätigung',
  message:      'Möchten Sie fortfahren?',
  confirmLabel: 'Bestätigen',
  cancelLabel:  'Abbrechen',
  color:        'error',
  icon:         'mdi-alert-circle-outline',
})

const emit = defineEmits<{
  confirmed: []
  cancelled: []
}>()

const isOpen = ref(false)

function open() {
  isOpen.value = true
}

function confirm() {
  isOpen.value = false
  emit('confirmed')
}

function cancel() {
  isOpen.value = false
  emit('cancelled')
}

defineExpose({ open })
</script>
