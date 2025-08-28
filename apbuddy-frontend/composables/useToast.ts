import { ref } from 'vue'

interface Toast {
  id: string
  title?: string
  description?: string
  color?: 'success' | 'error' | 'warning' | 'info'
  icon?: string
  duration?: number
  open?: boolean
}

export function useToast() {
  // Change from useState to ref
  const toasts = ref<Toast[]>([])
  const maxToasts = 5

  const generateId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`

  function add(toast: Partial<Toast>) {
    const newToast = {
      id: generateId(),
      open: true,
      duration: 5000,
      ...toast
    }

    // Add appropriate icons if not provided
    if (!newToast.icon && newToast.color) {
      newToast.icon = {
        success: 'i-heroicons-check-circle',
        error: 'i-heroicons-x-circle',
        warning: 'i-heroicons-exclamation-triangle',
        info: 'i-heroicons-information-circle'
      }[newToast.color]
    }

    toasts.value = [...toasts.value, newToast].slice(-maxToasts)

    if (newToast.duration) {
      setTimeout(() => remove(newToast.id), newToast.duration)
    }

    return newToast
  }

  function update(id: string, toast: Partial<Toast>) {
    const index = toasts.value.findIndex(t => t.id === id)
    if (index !== -1) {
      toasts.value[index] = { ...toasts.value[index], ...toast }
    }
  }

  function remove(id: string) {
    const index = toasts.value.findIndex(t => t.id === id)
    if (index !== -1) {
      update(id, { open: false })
      setTimeout(() => {
        toasts.value = toasts.value.filter(t => t.id !== id)
      }, 200)
    }
  }

  function clear() {
    toasts.value = []
  }

  // Helper methods
  const success = (description: string, options?: Partial<Toast>) => 
    add({ description, color: 'success', ...options })

  const error = (description: string, options?: Partial<Toast>) => 
    add({ description, color: 'error', ...options })

  const warning = (description: string, options?: Partial<Toast>) => 
    add({ description, color: 'warning', ...options })

  const info = (description: string, options?: Partial<Toast>) => 
    add({ description, color: 'info', ...options })

  return {
    toasts,
    add,
    update,
    remove,
    clear,
    success,
    error,
    warning,
    info
  }
}
