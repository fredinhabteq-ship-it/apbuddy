<template>
  <div class="approval-matrices">
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-semibold">Approval Matrices</h1>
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
          @click="goToNext"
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
              @change="handleCompanyChange(company)"
              class="mr-2"
            />
            <label :for="`company-${company.id}`" class="flex items-center cursor-pointer">
              <span class="company-letter mr-2 w-6 h-6 rounded-full bg-gray-300 flex items-center justify-center text-sm">
                {{ company.name[0] }}
              </span>
              <span class="company-name text-sm font-medium">{{ company.name }}</span>
            </label>
          </div>

          <!-- Matrices Table - Only show for selected company -->
          <div v-if="selectedCompanyId === company.id" 
               class="ml-8 border-l-2 pl-4">
            <div class="bg-white border border-gray-200 rounded-lg overflow-hidden">
              <div class="grid grid-cols-5 bg-gray-50 border-b border-gray-200 text-sm font-medium text-gray-700">
                <div class="px-4 py-3">Min Amount</div>
                <div class="px-4 py-3">Max Amount</div>
                <div class="px-4 py-3">Role Required</div>
                <div class="px-4 py-3">Status</div>
                <div class="px-4 py-3">Actions</div>
              </div>

              <template v-if="currentMatrices.length">
                <div v-for="matrix in currentMatrices" :key="matrix.id"
                     class="grid grid-cols-5 border-b border-gray-200 last:border-0">
                  <div class="px-4 py-3">
                    <UInput 
                      v-if="editingMatrix?.id === matrix.id"
                      v-model="editingMatrix.minAmount"
                      size="sm"
                      type="number"
                    />
                    <span v-else>{{ formatAmount(matrix.minAmount) }}</span>
                  </div>
                  <div class="px-4 py-3">
                    <UInput 
                      v-if="editingMatrix?.id === matrix.id"
                      v-model="editingMatrix.maxAmount"
                      size="sm"
                      type="number"
                    />
                    <span v-else>{{ formatAmount(matrix.maxAmount) }}</span>
                  </div>
                  <div class="px-4 py-3">
                    <UDropdownMenu
                      v-if="editingMatrix?.id === matrix.id"
                      :items="roleMenuItems"
                      :ui="{ content: 'w-48' }"
                    >
                      <UButton 
                        variant="ghost" 
                        size="sm" 
                        color="secondary"
                        :label="editingMatrix.roleRequired || 'Select role'"
                        icon="i-heroicons-chevron-down"
                      />
                    </UDropdownMenu>
                    <span v-else>{{ matrix.roleRequired }}</span>
                  </div>
                  <div class="px-4 py-3">
                    <UBadge color="success">Active</UBadge>
                  </div>
                  <div class="px-4 py-3 flex items-center space-x-2">
                    <template v-if="editingMatrix?.id === matrix.id">
                      <UButton
                        variant="ghost"
                        size="xs"
                        color="success"
                        icon="i-heroicons-check"
                        @click="saveMatrix(matrix.id)"
                      />
                      <UButton
                        variant="ghost"
                        size="xs"
                        color="error"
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
                        @click="startEditing(matrix)"
                      />
                      <UButton
                        variant="ghost"
                        size="xs"
                        color="error"
                        icon="i-heroicons-trash"
                        @click="confirmDelete(matrix)"
                      />
                    </template>
                  </div>
                </div>
              </template>
              <div v-else class="p-4 text-center text-gray-500">
                No approval matrices defined for this company
              </div>
            </div>

            <!-- Add New Matrix Button and Form -->
            <div class="mt-4">
              <UButton
                v-if="!isAddingMatrix"
                variant="ghost"
                color="secondary"
                icon="i-heroicons-plus"
                @click="startAddMatrix"
              >
                Add New Matrix
              </UButton>

              <!-- New Matrix Form -->
              <div v-if="isAddingMatrix" class="mt-4 bg-white border border-gray-200 rounded-lg p-4">
                <div class="grid grid-cols-3 gap-4">
                  <div>
                    <label class="block text-sm font-medium mb-1">Min Amount</label>
                    <UInput
                      v-model="newMatrix.minAmount"
                      type="number"
                      placeholder="Enter min amount"
                      size="sm"
                    />
                  </div>
                  <div>
                    <label class="block text-sm font-medium mb-1">Max Amount</label>
                    <UInput
                      v-model="newMatrix.maxAmount"
                      type="number"
                      placeholder="Enter max amount"
                      size="sm"
                    />
                  </div>
                  <div>
                    <label class="block text-sm font-medium mb-1">Role Required</label>
                    <div class="relative w-full">
                      <UDropdownMenu
                        :items="roleOptions"
                        :ui="{ 
                          item: 'flex items-center gap-2 w-full p-2 cursor-pointer hover:bg-gray-100 rounded'
                        }"
                      >
                        <UButton
                          :label="newMatrix.roleRequired || 'Select role'"
                          color="secondary"
                          variant="outline"
                          class="w-full justify-between text-left"
                          trailing-icon="i-heroicons-chevron-down"
                        />
                      </UDropdownMenu>
                    </div>
                  </div>
                </div>
                <div class="flex justify-end mt-4 space-x-2">
                  <UButton
                    variant="ghost"
                    color="secondary"
                    @click="cancelAddMatrix"
                  >
                    Cancel
                  </UButton>
                  <UButton
                    variant="solid"
                    color="secondary"
                    @click="saveNewMatrix"
                  >
                    Save Matrix
                  </UButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <UModal
      v-model:open="showDeleteModal"
      title="Delete Approval Matrix"
      :ui="{ footer: 'justify-end gap-2' }"
    >
      <template #body>
        <p class="text-sm text-gray-600">
          Are you sure you want to delete this matrix? This action cannot be undone.
          <br/><br/>
          Matrix details:
          <br/>
          Min Amount: {{ matrixToDelete?.minAmount ? formatAmount(matrixToDelete.minAmount) : '' }}
          <br/>
          Max Amount: {{ matrixToDelete?.maxAmount ? formatAmount(matrixToDelete.maxAmount) : '' }}
          <br/>
          Role: {{ matrixToDelete?.roleRequired }}
        </p>
      </template>

      <template #footer>
        <UButton
          label="Cancel"
          color="secondary"
          variant="soft"
          @click="closeDeleteModal"
        />
        <UButton
          label="Delete"
          color="error"
          @click="handleDelete"
        />
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCompanyStore } from '@/stores/company'
import type { Company, ApprovalMatrix } from '@/types/company'
import type { DropdownMenuItem } from '#ui/types'
import { UserRole } from '@/types/enums'
import { useNotification } from '@/composables/useNotification'

const notification = useNotification()
const router = useRouter()
const companyStore = useCompanyStore()

// State
const selectedCompany = ref<Company | null>(null)
const isAddingMatrix = ref(false)
const editingMatrix = ref<ApprovalMatrix | null>(null)
const showDeleteModal = ref(false)
const matrixToDelete = ref<ApprovalMatrix | null>(null)
const selectedCompanyId = ref<number | null>(null)

const roleOptions = ref([
  { label: 'AP Staff', value: UserRole.APStaff },
  { label: 'Supervisor', value: UserRole.Supervisor },
  { label: 'Approver', value: UserRole.Approver }
])

const newMatrix = ref({
  minAmount: '',
  maxAmount: '',
  roleRequired: UserRole.Approver // Set default value to UserRole enum
})

// Update role options to use DropdownMenu format
const roleMenuItems = computed<DropdownMenuItem[][]>(() => [[
  {
    label: 'AP Staff',
    value: UserRole.APStaff,
    icon: 'i-heroicons-users',
    onSelect: () => {
      if (editingMatrix.value) {
        editingMatrix.value.roleRequired = UserRole.APStaff
      }
    }
  },
  {
    label: 'Supervisor',
    value: UserRole.Supervisor,
    icon: 'i-heroicons-user',
    onSelect: () => {
      if (editingMatrix.value) {
        editingMatrix.value.roleRequired = UserRole.Supervisor
      }
    }
  },
  {
    label: 'Approver',
    value: UserRole.Approver,
    icon: 'i-heroicons-briefcase',
    onSelect: () => {
      if (editingMatrix.value) {
        editingMatrix.value.roleRequired = UserRole.Approver
      }
    }
  }
]])

// Update computed properties
const currentCompany = computed(() => {
  if (!selectedCompanyId.value) return null
  return companyStore.companies.find(c => c.id === selectedCompanyId.value) || null
})

const currentMatrices = computed(() => {
  return currentCompany.value?.approvalMatrices || []
})

// Handlers
const handleCompanyChange = (company: Company) => {
  if (!company) return
  selectedCompanyId.value = company.id
  selectedCompany.value = company
  resetForm()
}

const refreshData = async () => {
  await companyStore.fetchCompanies()
}

const startAddMatrix = () => {
  isAddingMatrix.value = true
  newMatrix.value = {
    minAmount: '',
    maxAmount: '',
    roleRequired: UserRole.Approver // Initialize with proper enum value
  }
}

const cancelAddMatrix = () => {
  isAddingMatrix.value = false
  resetForm()
}

const startEditing = (matrix: ApprovalMatrix) => {
  editingMatrix.value = { ...matrix }
}

const cancelEdit = () => {
  editingMatrix.value = null
}

const saveMatrix = async (id: number) => {
  if (!editingMatrix.value || !currentCompany.value) return
  
  if (!editingMatrix.value.minAmount || !editingMatrix.value.maxAmount || !editingMatrix.value.roleRequired) {
    notification.warning('Validation Error', 'Please fill all fields')
    return
  }

  try {
    await companyStore.updateApprovalMatrix(
      currentCompany.value.id,
      {
        id,
        minAmount: String(editingMatrix.value.minAmount),
        maxAmount: String(editingMatrix.value.maxAmount),
        roleRequired: editingMatrix.value.roleRequired
      }
    )
    notification.success('Matrix Updated', 'Approval matrix updated successfully')
    editingMatrix.value = null
    await refreshData()
  } catch (error) {
    notification.error(
      'Update Failed',
      error instanceof Error ? error.message : 'Failed to update matrix'
    )
  }
}

const saveNewMatrix = async () => {
  if (!currentCompany.value) return
  
  if (!newMatrix.value.minAmount || !newMatrix.value.maxAmount || !newMatrix.value.roleRequired) {
    notification.warning('Validation Error', 'Please fill all fields')
    return
  }

  try {
    const matrixData = {
      minAmount: String(newMatrix.value.minAmount),
      maxAmount: String(newMatrix.value.maxAmount),
      roleRequired: newMatrix.value.roleRequired
    }

    await companyStore.updateApprovalMatrix(
      currentCompany.value.id,
      matrixData
    )
    notification.success('Matrix Created', 'New approval matrix added successfully')
    isAddingMatrix.value = false
    resetForm()
    await refreshData()
  } catch (error) {
    notification.error(
      'Creation Failed',
      error instanceof Error ? error.message : 'Failed to create matrix'
    )
  }
}

const confirmDelete = (matrix: ApprovalMatrix) => {
  matrixToDelete.value = matrix
  showDeleteModal.value = true
}

const closeDeleteModal = () => {
  showDeleteModal.value = false
  matrixToDelete.value = null
}

const handleDelete = async () => {
  if (!matrixToDelete.value || !currentCompany.value) {
    closeDeleteModal()
    return
  }
  
  try {
    await companyStore.deleteApprovalMatrix(
      currentCompany.value.id,
      matrixToDelete.value.id
    )
    notification.success('Matrix Deleted', 'Approval matrix removed successfully')
    await refreshData()
    closeDeleteModal()
  } catch (error) {
    notification.error(
      'Deletion Failed',
      error instanceof Error ? error.message : 'Failed to delete matrix'
    )
  }
}

const resetForm = () => {
  newMatrix.value = {
    minAmount: '',
    maxAmount: '',
    roleRequired: UserRole.Approver // Reset with proper enum value
  }
  editingMatrix.value = null
  isAddingMatrix.value = false
}

const formatAmount = (amount: string): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(Number(amount))
}

// Navigation
const goToPrevious = () => {
  router.push('/dashboard/user-management')
}

const goToNext = () => {
  router.push('/dashboard/gl-codes')
}

// Add mounted hook to fetch initial data
onMounted(async () => {
  await companyStore.fetchCompanies()
  // Set initial company if available
  if (companyStore.companies.length > 0) {
    handleCompanyChange(companyStore.companies[0])
  }
})
</script>

<style scoped>
.location-container {
  position: relative;
}

.company-letter {
  font-size: 0.8rem;
}

.border-l-2 {
  border-color: #e5e7eb;
}
</style>
