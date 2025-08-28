<script setup lang="ts">
import { useAuthStore } from '@/stores/auth'
import { onClickOutside } from '@vueuse/core'
import { ref } from 'vue'
import InvoiceReview from '~/components/InvoiceReview.vue'

const auth = useAuthStore()
const activeTab = ref('invoice-review')

const menuItems = [
  { id: 'invoice-review', label: 'Invoice Review', icon: 'i-heroicons-document-text' },
  { id: 'dispute', label: 'Dispute', icon: 'i-heroicons-exclamation-circle' },
]

const logout = async () => {
  await auth.logout()
  await navigateTo('/auth/login')
}

const isDropdownOpen = ref(false)
const dropdownRef = ref(null)

onClickOutside(dropdownRef, () => {
  isDropdownOpen.value = false
})
</script>

<template>
  <div class="flex h-screen bg-gray-100">
    <!-- Sidebar -->
    <aside class="w-64 bg-white shadow-lg flex flex-col">
      <div class="p-4 border-b border-gray-200">
        <div class="flex items-center gap-2">
          <span class="text-xl"><span class="text-xl font-bold">AP</span>BUDDY</span>
          <span class="px-2 py-0.5 text-xs bg-blue-500 text-white rounded">
            STAFF
          </span>
        </div>
      </div>
      
      <nav class="flex-1 p-4 overflow-y-auto">
        <div v-for="item in menuItems" :key="item.id" class="mb-2">
          <label 
            class="flex items-center p-2 rounded-lg cursor-pointer hover:bg-gray-50"
            :class="{ 'bg-gray-100': activeTab === item.id }"
          >
            <input 
              type="radio" 
              :value="item.id" 
              v-model="activeTab"
              class="w-4 h-4 text-black border-gray-300"
            >
            <span class="ml-3 text-sm">{{ item.label }}</span>
          </label>
        </div>
      </nav>

      <div class="p-4 mt-auto text-xs text-gray-500">
        © 2025 APBuddy
      </div>
    </aside>

    <!-- Main Content -->
    <main class="flex-1 flex flex-col overflow-hidden">
      <!-- Top Navigation -->
      <header class="bg-white shadow-sm border-b">
        <div class="flex justify-between items-center px-6 h-16">
          <div></div>
          <div class="relative" ref="dropdownRef">
            <button 
              @click="isDropdownOpen = !isDropdownOpen"
              class="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50"
            >
              <div class="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
                {{ auth.user?.email.charAt(0).toUpperCase() }}
              </div>
              <span class="text-sm">{{ auth.user?.email }}</span>
              <UIcon
                name="i-heroicons-chevron-down"
                :class="{ 'rotate-180': isDropdownOpen }"
                class="transition-transform"
              />
            </button>

            <div v-if="isDropdownOpen" 
                 class="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg py-2 z-50">
              <button 
                @click="logout"
                class="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
              >
                <UIcon name="i-heroicons-arrow-left-on-rectangle" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <!-- Content Area -->
      <div class="flex-1 overflow-auto p-6">
        <InvoiceReview v-if="activeTab === 'invoice-review'" />
        <InvoiceDispute v-else-if="activeTab === 'dispute'" />
      </div>
    </main>
  </div>
</template>

<style scoped>
/* ...existing code... */
</style>
