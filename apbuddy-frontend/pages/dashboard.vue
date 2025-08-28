<script setup lang="ts">
import { useAuthStore } from '@/stores/auth'
import { onClickOutside } from '@vueuse/core'
import { ref } from 'vue'
import FileMapping from '../components/FileMaping.vue'
import UserManagement from '~/components/UserManagement.vue'
import FilesAndTechSetup from '~/components/FilesAndTechSetup.vue'
import CompanyStructure from '~/components/CompanyStructure.vue'
import GlCodes from '~/components/GlCodes.vue'
import ApprovalMatrices from '~/components/ApprovalMatrices.vue'
import VendorPolicies from '~/components/VendorPolicies.vue'
import VendorApprovals from '~/components/VendorApprovals.vue'
import EmailTemplates from '~/components/EmailTemplates.vue'
import MatchingRules1 from '~/components/MatchingRules1.vue'
import MatchingRules2 from '~/components/MatchingRules2.vue'
import { useFileMappingStore } from '@/stores/fileMapping'
import { useFileConfigStore } from '@/stores/fileConfig'
import { useToast } from '@/composables/useToast'

const auth = useAuthStore()
const activeTab = ref('company-structure')

const menuItems = [
  { id: 'company-structure', label: 'Company Structure', icon: 'i-heroicons-building-office' },
  { id: 'files-tech', label: 'Files & Tech Setup', icon: 'i-heroicons-document-duplicate' },
  { id: 'file-mapping', label: 'File Mapping', icon: 'i-heroicons-document-arrow-up' },
  { id: 'user-management', label: 'User Management', icon: 'i-heroicons-users' },
  { id: 'gl-codes', label: 'GL Codes', icon: 'i-heroicons-document-text' },
  { id: 'approval-matrices', label: 'Approval Matrices', icon: 'i-heroicons-adjustments-vertical' },
  { id: 'vendor-policies', label: 'New Vendor Policies', icon: 'i-heroicons-clipboard-document-list' },
  { id: 'vendor-approvals', label: 'New Vendor Approvals', icon: 'i-heroicons-clipboard-document-check' },
  { id: 'email-templates', label: 'Email Templates', icon: 'i-heroicons-envelope' },
  { id: 'matching-rules-1', label: 'Matching Rules 1', icon: 'i-heroicons-puzzle-piece' },
  { id: 'matching-rules-2', label: 'Matching Rules 2', icon: 'i-heroicons-puzzle-piece' }
]

const logout = async () => {
  await auth.logout()
  await navigateTo('/auth/login')
}

const isDropdownOpen = ref(false)

const toggleDropdown = () => {
  isDropdownOpen.value = !isDropdownOpen.value
}

// Close dropdown when clicking outside
const dropdownRef = ref(null)
onClickOutside(dropdownRef, () => {
  isDropdownOpen.value = false
})

// Add error handling for component loading
const handleComponentError = (err: Error) => {
  console.error('Component error:', err)
  // You could show a toast or error message here
}
</script>

<template>
  <div class="flex h-screen bg-gray-100">
    <!-- Sidebar -->
    <aside class="w-64 bg-white shadow-lg flex flex-col">
      <div class="p-4 border-b border-gray-200">
        <div class="flex items-center gap-2">
          <span class="text-xl"><span class="text-xl font-bold">AP</span>BUDDY</span>
          <span class="px-2 py-0.5 text-xs bg-gray-500 text-white rounded">
            ADMIN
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
          <div></div> <!-- Placeholder for balance -->
          <div class="relative" ref="dropdownRef">
            <button 
              @click="toggleDropdown"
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

            <!-- Dropdown Menu -->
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
        <Suspense>
          <template #default>
            <component
              :is="activeTab === 'company-structure' ? CompanyStructure
                : activeTab === 'files-tech' ? FilesAndTechSetup
                : activeTab === 'file-mapping' ? FileMapping
                : activeTab === 'user-management' ? UserManagement
                : activeTab === 'gl-codes' ? GlCodes
                : activeTab === 'approval-matrices' ? ApprovalMatrices
                : activeTab === 'vendor-policies' ? VendorPolicies
                : activeTab === 'vendor-approvals' ? VendorApprovals
                : activeTab === 'email-templates' ? EmailTemplates
                : activeTab === 'matching-rules-1' ? MatchingRules1
                : activeTab === 'matching-rules-2' ? MatchingRules2
                : null"
              v-if="activeTab"
              @error="handleComponentError"
            />
          </template>
          <template #fallback>
            <div>Loading...</div>
          </template>
        </Suspense>
      </div>
    </main>
  </div>
</template>

<style scoped>
/* Custom radio button styling */
input[type="radio"] {
  appearance: none;
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border: 1px solid #d1d5db;
  border-radius: 50%;
  outline: none;
  background-color: white;
  position: relative;
}

input[type="radio"]:checked {
  background-color: white;
  border-color: black;
}

input[type="radio"]:checked:after {
  content: "";
  position: absolute;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: black;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

/* Active tab styling */
label.bg-gray-100 {
  font-weight: 500;
}
</style>