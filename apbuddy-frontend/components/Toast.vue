<template>
  <div class="fixed z-50" :class="[positionClasses]">
    <TransitionGroup name="toast">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        v-show="toast.open"
        class="mb-2 p-4 flex items-center gap-3 rounded-lg shadow-lg max-w-sm transform transition-all duration-300"
        :class="[
          toast.color === 'success' && 'bg-green-50 text-green-900',
          toast.color === 'error' && 'bg-red-50 text-red-900',
          toast.color === 'warning' && 'bg-yellow-50 text-yellow-900',
          toast.color === 'info' && 'bg-blue-50 text-blue-900',
          !toast.color && 'bg-gray-50 text-gray-900'
        ]"
      >
        <div v-if="toast.icon" :class="[
          'text-xl',
          toast.color === 'success' && 'text-green-500',
          toast.color === 'error' && 'text-red-500',
          toast.color === 'warning' && 'text-yellow-500',
          toast.color === 'info' && 'text-blue-500',
          !toast.color && 'text-gray-500'
        ]">
          <UIcon :name="toast.icon" />
        </div>
        
        <div class="flex-1">
          <div v-if="toast.title" class="font-medium mb-1">{{ toast.title }}</div>
          <div class="text-sm">{{ toast.description }}</div>
        </div>

        <button 
          @click="() => remove(toast.id)"
          class="text-gray-400 hover:text-gray-600"
        >
          <UIcon name="i-heroicons-x-mark" class="w-5 h-5" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useToast } from '@/composables/useToast'

const props = withDefaults(defineProps<{
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
}>(), {
  position: 'top-right'
})

const { toasts, remove } = useToast()

const positionClasses = computed(() => ({
  'top-4 right-4': props.position === 'top-right',
  'top-4 left-4': props.position === 'top-left',
  'bottom-4 right-4': props.position === 'bottom-right',
  'bottom-4 left-4': props.position === 'bottom-left'
}))
</script>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(30px);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(30px);
}
</style>
