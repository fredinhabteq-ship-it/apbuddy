<template>
  <div class="gl-codes">
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-semibold">GL Codes Management</h1>
      <div class="flex space-x-2">
        <UButton 
          variant="ghost" 
          color="secondary" 
          icon="i-heroicons-arrow-left"
          @click="goToPrevious"
        >
          Previous
        </UButton>
        <UButton 
          variant="solid" 
          color="secondary" 
          icon="i-heroicons-arrow-right" 
          icon-right
          @click="goToNextStep"
        >
          Next Step
        </UButton>
      </div>
    </div>

    <div class="bg-gray-50 rounded-lg p-6">
      <!-- Company Selection -->
      <div class="mb-6">
        <h2 class="text-base font-medium mb-4">Select Company</h2>
        <div v-for="company in companyStore.companies" :key="company.id" 
             class="location-container mb-4">
          <div class="flex items-center p-3 rounded hover:bg-white bg-gray-100">
            <input 
              type="radio" 
              :id="`company-${company.id}`" 
              name="company" 
              :value="company.id"
              v-model="selectedCompanyId"
              @change="handleCompanyChange"
              class="mr-2"
            />
            <label :for="`company-${company.id}`" class="flex items-center cursor-pointer">
              <span class="company-letter mr-2 w-6 h-6 rounded-full bg-gray-300 flex items-center justify-center text-sm">
                {{ company.name[0] }}
              </span>
              <span class="company-name text-sm font-medium">{{ company.name }}</span>
            </label>
          </div>

          <!-- GL Codes Table -->
          <div v-if="selectedCompanyId === company.id" 
               class="ml-8 border-l-2 pl-4">
            <div class="mb-4">
              <h2 class="text-base font-medium">GL Codes</h2>
            </div>

            <div class="bg-white border border-gray-200 rounded-lg overflow-hidden">
              <!-- Table Header -->
              <div class="grid grid-cols-3 bg-gray-50 border-b border-gray-200 text-sm font-medium text-gray-700">
                <div class="px-4 py-3">GL Code</div>
                <div class="px-4 py-3">Description</div>
                <div class="px-4 py-3">Actions</div>
              </div>

              <!-- Table Body -->
              <template v-if="glCodes.length">
                <div v-for="code in glCodes" :key="code.id" 
                     class="grid grid-cols-3 border-b border-gray-200 last:border-0">
                  <div class="px-4 py-3 flex items-center">
                    <UInput 
                      v-if="editingCode?.id === code.id"
                      v-model="editingCode.code"
                      size="sm"
                    />
                    <span v-else>{{ code.code }}</span>
                  </div>
                  <div class="px-4 py-3 flex items-center">
                    <UInput 
                      v-if="editingCode?.id === code.id"
                      v-model="editingCode.description"
                      size="sm"
                    />
                    <span v-else>{{ code.description }}</span>
                  </div>
                  <div class="px-4 py-3 flex items-center space-x-2">
                    <template v-if="editingCode?.id === code.id">
                      <UButton 
                        variant="ghost" 
                        size="xs" 
                        color="secondary" 
                        icon="i-heroicons-check"
                        @click="saveEdit(code)"
                      />
                      <UButton 
                        variant="ghost" 
                        size="xs" 
                        color="secondary" 
                        icon="i-heroicons-x-mark"
                        @click="cancelEdit"
                      />
                    </template>
                    <template v-else>
                      <UButton 
                        variant="ghost" 
                        size="xs" 
                        color="secondary" 
                        icon="i-heroicons-pencil"
                        @click="startEditing(code)"
                      />
                      <UButton 
                        variant="ghost" 
                        size="xs" 
                        color="secondary" 
                        icon="i-heroicons-trash"
                        @click="confirmDelete(code)"
                      />
                    </template>
                  </div>
                </div>
              </template>
              <div v-else class="p-4 text-center text-gray-500">
                No GL codes found for this company
              </div>
            </div>

            <!-- Add New GL Code Button -->
            <div class="mt-4">
              <UButton
                variant="ghost"
                color="secondary"
                size="sm"
                icon="i-heroicons-plus"
                @click="addNewRow"
              >
                Add GL Code
              </UButton>
            </div>

            <!-- New GL Code Row -->
            <div v-if="isAddingNew" class="mt-4 bg-white border border-gray-200 rounded-lg p-4">
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="block text-sm font-medium mb-1">GL Code</label>
                  <UInput v-model="newGlCode.code" placeholder="Enter GL code" />
                </div>
                <div>
                  <label class="block text-sm font-medium mb-1">Description</label>
                  <UInput v-model="newGlCode.description" placeholder="Enter description" />
                </div>
              </div>
              <div class="flex justify-end mt-4 space-x-2">
                <UButton 
                  variant="ghost" 
                  size="sm" 
                  color="secondary" 
                  @click="cancelAdd"
                >
                  Cancel
                </UButton>
                <UButton 
                  variant="solid" 
                  size="sm" 
                  color="secondary"
                  @click="saveNew"
                >
                  Save
                </UButton>
              </div>
            </div>

            <!-- Save & Next Button -->
            <div class="mt-6 flex justify-end">
              <UButton 
                variant="solid" 
                color="secondary" 
                @click="saveAndNext"
              >
                Save & Next
              </UButton>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Loading State -->
      <div v-if="glStore.loading" class="text-center py-8">
        <UIcon name="i-heroicons-arrow-path" class="animate-spin" />
        <span class="text-gray-500 ml-2">Loading GL codes...</span>
      </div>

      <!-- Error State -->
      <div v-if="glStore.error" class="text-center py-8">
        <p class="text-red-500">{{ glStore.error }}</p>
        <UButton
          class="mt-2"
          variant="ghost"
          color="secondary"
          @click="() => handleCompanyChange()"
        >
          Retry
        </UButton>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <UModal
      v-model:open="showDeleteModal"
      title="Confirm Deletion"
      description="Are you sure you want to delete this GL code? This action cannot be undone."
    >
      <template #body>
        <p class="text-gray-600">
          This will permanently delete the GL code and all associated data.
        </p>
      </template>

      <template #footer>
        <div class="flex justify-end gap-2">
          <UButton
            label="Cancel"
            color="secondary"
            variant="soft"
            @click="showDeleteModal = false"
          />
          <UButton
            label="Delete"
            color="error"
            variant="solid"
            @click="deleteGlCode"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useGlCodesStore } from '../stores/glCodes'
import { useCompanyStore } from '../stores/company'
import { useRouter } from 'vue-router'
import type { GlCode } from '@/types/glCode'
import { useNotification } from '@/composables/useNotification'

const notification = useNotification()
// Store & router setup
const glStore = useGlCodesStore()
const companyStore = useCompanyStore()
const router = useRouter()

// State management
const selectedCompanyId = ref<number | null>(null)
const isAddingNew = ref(false)
const showDeleteModal = ref(false)
const codeToDelete = ref<GlCode | null>(null)
const editingCode = ref<GlCode | null>(null)

const newGlCode = ref({
  code: '',
  description: '',
  companyId: 0
})

// Navigation functions
const goToPrevious = () => {
  router.push('/dashboard/user-management')
}

const goToNextStep = () => {
  router.push('/dashboard/next-step')
}

const saveAndNext = async () => {
  // Save any pending changes first
  if (editingCode.value) {
    await saveEdit(editingCode.value)
  }
  goToNextStep()
}

// Row management
const addNewRow = () => {
  isAddingNew.value = true
  newGlCode.value = { 
    code: '', 
    description: '', 
    companyId: selectedCompanyId.value || 0 
  }
}

// Computed
const glCodes = computed(() => glStore.glCodes)

// CRUD operations
const handleCompanyChange = async () => {
  if (selectedCompanyId.value) {
    try {
      await glStore.fetchGlCodes(selectedCompanyId.value)
    } catch (error) {
      notification.error(
        'Load Failed',
        error instanceof Error ? error.message : 'Failed to load GL codes'
      )
    }
  }
}

const startEditing = (code: GlCode) => {
  editingCode.value = { ...code }
}

const saveEdit = async (code: GlCode) => {
  if (!editingCode.value) return
  
  try {
    await glStore.updateGlCode(code.id, {
      code: editingCode.value.code,
      description: editingCode.value.description
    })
    notification.success('GL Code Updated', 'Changes saved successfully')
    editingCode.value = null
  } catch (error) {
    notification.error(
      'Update Failed',
      error instanceof Error ? error.message : 'Failed to update GL code'
    )
  }
}

const saveNew = async () => {
  if (!selectedCompanyId.value) return

  try {
    await glStore.createGlCode(selectedCompanyId.value, newGlCode.value)
    notification.success('GL Code Created', 'New GL code added successfully')
    isAddingNew.value = false
    newGlCode.value = { code: '', description: '', companyId: 0 }
  } catch (error) {
    notification.error(
      'Creation Failed',
      error instanceof Error ? error.message : 'Failed to create GL code'
    )
  }
}

const confirmDelete = (code: GlCode) => {
  codeToDelete.value = code
  showDeleteModal.value = true
}

const deleteGlCode = async () => {
  if (!codeToDelete.value) return

  try {
    await glStore.deleteGlCode(codeToDelete.value.id)
    notification.success('GL Code Deleted', 'GL code removed successfully')
    showDeleteModal.value = false
    codeToDelete.value = null
  } catch (error) {
    notification.error(
      'Deletion Failed',
      error instanceof Error ? error.message : 'Failed to delete GL code'
    )
  }
}

const cancelEdit = () => {
  editingCode.value = null
}

const cancelAdd = () => {
  isAddingNew.value = false
  newGlCode.value = { 
    code: '', 
    description: '', 
    companyId: 0 
  }
}

// Initialize
onMounted(async () => {
  await companyStore.fetchCompanies()
})
</script>

<style scoped>
.gl-codes {
  margin-left: auto;
  margin-right: auto;
}

.company-letter {
  font-size: 0.8rem;
}

.location-container {
  position: relative;
}

.border-l-2 {
  border-color: #e5e7eb;
}
</style>
