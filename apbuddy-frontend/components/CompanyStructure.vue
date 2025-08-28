<script setup lang="ts">
defineEmits(['error'])

import { ref, onMounted, computed } from 'vue'
import { useCompanyStore } from '@/stores/company'
import VueDraggable from 'vuedraggable'
import type { ApprovalMatrix, Company, CompanyAddress } from '@/types/company'
import { UserRole } from '@/types/enums'
import type { DropdownMenuItem } from '#ui/types'
import { useNotification } from '@/composables/useNotification'

const companyStore = useCompanyStore()
const newAddresses = ref<{ [key: number]: string }>({})
const showNewAddressInput = ref<{ [key: number]: boolean }>({})
const notification = useNotification()

const newCompany = ref<Partial<Company>>({
  name: '',
  entity: '',
  tid: '',
  country: '',
  administrativeArea: '',
  locality: '',
  postalCode: '',
  locationCode: '', // Add this field
  parentId: null,
  addresses: [],
  approvalMatrices: []
})

const isModalOpen = ref(false)
const formErrors = ref<Record<string, string>>({})

const validateForm = () => {
  formErrors.value = {}
  if (!newCompany.value.name) formErrors.value.name = 'Name is required'
  if (!newCompany.value.entity) formErrors.value.entity = 'Entity is required'
  if (!newCompany.value.country) formErrors.value.country = 'Country is required'
  if (newCompany.value.parentId) {
    const parentExists = companyStore.companies.some(c => c.id === newCompany.value.parentId)
    if (!parentExists) formErrors.value.parentId = 'Invalid parent company'
  }
  return Object.keys(formErrors.value).length === 0
}

const handleAddCompany = async () => {
  if (!validateForm()) return

  try {
    await companyStore.createCompany(newCompany.value)
    notification.success(
      'Company Created',
      `${newCompany.value.name} has been successfully created`
    )
    isModalOpen.value = false
    newCompany.value = {
      name: '',
      entity: '',
      tid: '',
      country: '',
      administrativeArea: '',
      locality: '',
      postalCode: '',
      locationCode: '',
      parentId: null,
      addresses: [],
      approvalMatrices: []
    }
  } catch (error) {
    notification.error(
      'Failed to Create Company',
      error instanceof Error ? error.message : 'An unexpected error occurred'
    )
  }
}

const addNewAddress = async (companyId: number) => {
  const address = newAddresses.value[companyId]?.trim()
  if (!address) {
    notification.warning('Invalid Address', 'Address cannot be empty')
    return
  }

  try {
    await companyStore.addAddress(companyId, address)
    notification.success('Address Added', 'New address has been added successfully')
    newAddresses.value[companyId] = ''
    showNewAddressInput.value[companyId] = false
  } catch (error) {
    notification.error(
      'Failed to Add Address',
      error instanceof Error ? error.message : 'An unexpected error occurred'
    )
  }
}

const removeAddress = async (companyId: number, index: number) => {
  if (confirm('Are you sure you want to remove this address?')) {
    try {
      await companyStore.removeAddress(companyId, index)
      notification.success('Address Removed', 'Address has been removed successfully')
    } catch (error) {
      notification.error(
        'Failed to Remove Address',
        error instanceof Error ? error.message : 'An unexpected error occurred'
      )
    }
  }
}

const handleDeleteCompany = async (id: number) => {
  if (confirm('Are you sure you want to delete this company?')) {
    try {
      await companyStore.deleteCompany(id)
      notification.success('Company Deleted', 'Company has been deleted successfully')
    } catch (error) {
      notification.error(
        'Failed to Delete Company',
        error instanceof Error ? error.message : 'An unexpected error occurred'
      )
    }
  }
}

onMounted(async () => {
  await companyStore.fetchCompanies()
})

const isAddingNew = ref(false)
const handleSaveNewCompany = async () => {
  try {
    // Set locationCode from postalCode before saving
    newCompany.value.locationCode = newCompany.value.postalCode || ''
    await companyStore.createCompany(newCompany.value)
    isAddingNew.value = false
    newCompany.value = {
      name: '',
      entity: '',
      tid: '',
      country: '',
      administrativeArea: '',
      locality: '',
      postalCode: '',
      locationCode: '',
      parentId: null,
      addresses: [],
      approvalMatrices: []
    }
  } catch (error) {
    console.error('Failed to create company:', error)
    alert('Failed to create company')
  }
}

const showMatrixModal = ref(false)
const selectedCompany = ref<Company | null>(null)
const newMatrix = ref<Partial<ApprovalMatrix>>({
  minAmount: '',
  maxAmount: '',
  roleRequired: UserRole.Approver
})

const openMatrixModal = (company: Company) => {
  selectedCompany.value = company
  showMatrixModal.value = true
}

const roleMenuItems = computed<DropdownMenuItem[][]>(() => [[
  {
    label: 'AP Staff',
    icon: 'i-heroicons-users',
    onClick: () => {
      newMatrix.value.roleRequired = UserRole.APStaff
    }
  },
  {
    label: 'Supervisor',
    icon: 'i-heroicons-user',
    onClick: () => {
      newMatrix.value.roleRequired = UserRole.Supervisor
    }
  },
  {
    label: 'Approver',
    icon: 'i-heroicons-briefcase',
    onClick: () => {
      newMatrix.value.roleRequired = UserRole.Approver
    }
  }
]] as DropdownMenuItem[][])

const handleSaveMatrix = async () => {
  if (!selectedCompany.value) return
  
  try {
    const matrixData = {
      ...newMatrix.value,
      minAmount: String(newMatrix.value.minAmount),
      maxAmount: String(newMatrix.value.maxAmount),
      roleRequired: newMatrix.value.roleRequired || UserRole.Approver,
      companyId: selectedCompany.value.id
    }

    await companyStore.updateApprovalMatrix(selectedCompany.value.id, matrixData)
    notification.success('Matrix Updated', 'Approval matrix has been updated successfully')
    showMatrixModal.value = false
    newMatrix.value = {
      minAmount: '',
      maxAmount: '',
      roleRequired: UserRole.Approver  
    }
  } catch (error) {
    notification.error(
      'Failed to Save Matrix',
      error instanceof Error ? error.message : 'An unexpected error occurred'
    )
  }
}

const handleDeleteMatrix = async (companyId: number, matrixId: number) => {
  if (confirm('Are you sure you want to delete this approval matrix?')) {
    try {
      await companyStore.deleteApprovalMatrix(companyId, matrixId)
      notification.success('Matrix Deleted', 'Approval matrix has been deleted successfully')
    } catch (error) {
      notification.error(
        'Failed to Delete Matrix',
        error instanceof Error ? error.message : 'An unexpected error occurred'
      )
    }
  }
}

// Add new computed property for parent company options
const parentCompanyOptions = computed(() => {
  return companyStore.companies.map(company => ({
    label: `${company.entity} - ${company.name}`,
    value: company.id
  }))
})

</script>

<template>
  <div>
    <div class="mb-6 flex justify-between items-center">
      <h1 class="text-2xl font-bold text-gray-800">New Company Structure</h1>
      <button class="btn" @click="$router.push('/next-step')">Next Step <span class="ml-1">→</span></button>
    </div>

    <div v-if="companyStore.loading" class="text-center py-4">
      Loading...
    </div>

    <div v-else-if="companyStore.error" class="text-red-600 py-4">
      {{ companyStore.error }}
    </div>

    <div v-else class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th class="w-16"></th>
            <th>Entity</th>
            <th>Name</th>
            <th>TID #</th>
            <th>Addresses</th>
            <th>Location Code</th>
            <th>Parent Entity</th>
            <th>Approval Matrix</th>
            <th></th>
          </tr>
        </thead>
        
        <!-- New Entity Row -->
        <tbody v-if="isAddingNew">
          <tr class="bg-gray-50">
            <td></td>
            <td>
              <UInput v-model="newCompany.entity" placeholder="Entity" class="w-full" />
            </td>
            <td>
              <UInput v-model="newCompany.name" placeholder="Name" class="w-full" />
            </td>
            <td>
              <UInput v-model="newCompany.tid" placeholder="TID #" class="w-full" />
            </td>
            <td>
              <!-- Will be added after creation -->
              <span class="text-gray-400">Add addresses after creation</span>
            </td>
            <td>
              <UInput v-model="newCompany.postalCode" placeholder="Postal Code" class="w-full" />
            </td>
            <td>
              <USelect
                v-model="newCompany.parentId"
                :options="parentCompanyOptions"
                placeholder="Select parent company"
                :clearable="true"
                class="w-full"
              />
            </td>
            <td>
              <!-- Will be configured after creation -->
              <span class="text-gray-400">Configure after creation</span>
            </td>
            <td>
              <div class="flex gap-2">
                <UButton
                  color="primary"
                  size="sm"
                  @click="handleSaveNewCompany"
                >
                  Save
                </UButton>
                <UButton
                  color="secondary"
                  size="sm"
                  @click="isAddingNew = false"
                >
                  Cancel
                </UButton>
              </div>
            </td>
          </tr>
        </tbody>

        <!-- Existing Companies -->
        <VueDraggable 
          v-model="companyStore.companies" 
          tag="tbody"
          :animation="200"
          ghost-class="ghost"
          drag-class="drag"
          :item-key="'id'"
        >
          <template #item="{ element: company, index }">
            <tr :key="company.id">
              <td class="text-center cursor-move">
                <div class="drag-handle">
                  <div class="dot"></div>
                  <div class="dot"></div>
                  <div class="dot"></div>
                  <div class="dot"></div>
                  <div class="dot"></div>
                  <div class="dot"></div>
                </div>
              </td>
              <td>{{ company.entity }}</td>
              <td>{{ company.name }}</td>
              <td>{{ company.tid }}</td>
              <td>
                <div class="flex flex-col gap-1">
                  <!-- Update address display to use proper CompanyAddress type -->
                  <div v-for="(address, index) in company.addresses" 
                       :key="index" 
                       class="flex items-center justify-between py-1 address-row">
                    <span>{{ address }}</span>
                    <button @click="removeAddress(company.id, index)" 
                            class="text-gray-500 hover:text-red-600 ml-2">
                      ✕
                    </button>
                  </div>
                  <div v-if="showNewAddressInput[company.id]" class="flex items-center gap-2 mt-2">
                    <input
                      v-model="newAddresses[company.id]"
                      placeholder="Enter new address"
                      class="px-2 py-1 border border-gray-300 rounded text-sm flex-grow"
                      @keyup.enter="addNewAddress(company.id)"
                    />
                    <button
                      @click="addNewAddress(company.id)"
                      class="text-sm text-blue-600 hover:text-blue-800"
                    >
                      Save
                    </button>
                    <button
                      @click="showNewAddressInput[company.id] = false"
                      class="text-sm text-gray-600 hover:text-gray-800"
                    >
                      Cancel
                    </button>
                  </div>
                  <button 
                    v-else
                    @click="showNewAddressInput[company.id] = true" 
                    class="text-blue-600 text-sm hover:text-blue-800 mt-2 flex items-center"
                  >
                    <span class="mr-1">+</span> New address
                  </button>
                </div>
              </td>
              <td>{{ company.postalCode }}</td> <!-- Changed from locationCode -->
              <td>{{ company.parentEntity }}</td>
              <td>
                <div class="flex flex-col gap-2">
                  <div v-for="matrix in company.approvalMatrices" 
                       :key="matrix.id" 
                       class="flex items-center justify-between bg-gray-50 p-2 rounded">
                    <div class="text-sm">
                      <span class="font-medium">{{ matrix.roleRequired }}</span>
                      <span class="mx-1">|</span>
                      <span>${{ matrix.minAmount }} - ${{ matrix.maxAmount }}</span>
                    </div>
                    <button @click="handleDeleteMatrix(company.id, matrix.id)"
                            class="text-red-600 hover:text-red-800">
                      ✕
                    </button>
                  </div>
                  <button @click="openMatrixModal(company)"
                          class="text-blue-600 text-sm hover:text-blue-800">
                    + Add Matrix
                  </button>
                </div>
              </td>
              <td>
                <div class="flex justify-center">
                  <button
                    @click="handleDeleteCompany(company.id)"
                    class="text-gray-500 hover:text-red-600"
                    title="Delete"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          </template>
        </VueDraggable>
        <tfoot>
          <tr>
            <td colspan="9" class="text-left py-2">
              <button 
                @click="isAddingNew = true"
                class="text-blue-600 text-sm hover:text-blue-800 flex items-center"
              >
                <span class="mr-1">+</span> Add new entity
              </button>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>

  <!-- Approval Matrix Modal -->
  <UModal
    v-model:open="showMatrixModal"
    :title="`Add Approval Matrix for ${selectedCompany?.name || 'Company'}`"
    description="Configure approval matrix settings for this company"
    :ui="{ footer: 'justify-end' }"
  >
    <UButton
      label="Add Matrix"
      color="primary"
      class = 'hidden'
      @click="showMatrixModal = true"
    />

    <template #body>
      <div class="space-y-4">
        <div>
          <label class="block mb-1 text-sm font-medium">Min Amount</label>
          <UInput 
            v-model="newMatrix.minAmount" 
            placeholder="Enter min amount"
            type="text"
          />
        </div>

        <div>
          <label class="block mb-1 text-sm font-medium">Max Amount</label>
          <UInput 
            v-model="newMatrix.maxAmount" 
            placeholder="Enter max amount"
            type="text" 
          />
        </div>

        <div>
          <label class="block mb-1 text-sm font-medium">Role Required</label>
          <div class="relative w-full">
            <UDropdownMenu
              :items="roleMenuItems"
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
    </template>

    <template #footer>
      <div class="flex justify-end gap-2">
        <UButton
          label="Cancel" 
          color="secondary" 
          variant="soft" 
          @click="showMatrixModal = false"
        />
        <UButton
          label="Save Matrix"
          color="primary"
          @click="handleSaveMatrix"
        />
      </div>
    </template>
  </UModal>

</template>

<style scoped>
.table-container {
  overflow-x: auto;
  border-radius: 4px;
}

.data-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
}

thead > tr {
  background-color: #F3F3F3;
  color: rgba(0, 0, 0, 0.762);
}

th {
  font-weight: 500;
  text-align: left;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #e5e7eb;
  font-size: 0.875rem;
}

td {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #e5e7eb;
  font-size: 0.875rem;
}

.data-table tbody tr:hover {
  background-color: rgb(249, 250, 251);
}

.btn {
  background-color: black;
  color: white;
  padding: 0.5rem 1rem;
  border-radius: 0.25rem;
  font-size: 0.875rem;
  font-weight: 500;
  display: flex;
  align-items: center;
}

.ghost {
  opacity: 0.5;
  background: #c8ebfb;
}

.drag {
  cursor: move;
}

.drag-handle {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 2px;
  width: 12px;
  margin: 0 auto;
}

.dot {
  width: 4px;
  height: 4px;
  background-color: #9ca3af;
  border-radius: 50%;
}

tr:hover .dot {
  background-color: #6b7280;
}

.address-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.25rem 0;
}

.approval-box {
  width: 24px;
  height: 24px;
  border: 1px solid #ccc;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  border-radius: 4px;
}

.approval-selected {
  background-color: black;
  color: white;
}

.bg-gray-50 {
  background-color: rgb(249, 250, 251);
}
:deep(.modal-container) {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 50;
}

:deep(.modal-overlay) {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 40;
}

:deep(.modal-content) {
  position: relative;
  z-index: 50;
  max-width: 500px;
  width: 90%;
  margin: 2rem auto;
}

.modal-content {
  max-width: 500px;
  margin: 0 auto;
  width: 100%;
}
</style>