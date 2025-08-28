<template>
  <div class="user-management">
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-semibold">User Management</h1>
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
        <div v-for="company in store.availableCompanies" :key="company.id" 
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

          <!-- Users Table - Only show for selected company -->
          <div v-if="selectedCompanyId === company.id && !store.loading" 
               class="ml-8 border-l-2 pl-4">
            <div class="mb-4">
              <h2 class="text-base font-medium">Users & Administrators</h2>
            </div>

            <div class="bg-white border border-gray-200 rounded-lg overflow-hidden">
              <!-- Table Header -->
              <div class="grid grid-cols-5 bg-gray-50 border-b border-gray-200 text-sm font-medium text-gray-700">
                <div class="px-4 py-3">Name</div>
                <div class="px-4 py-3">Email Address</div>
                <div class="px-4 py-3">2FA Phone Number</div>
                <div class="px-4 py-3">Role</div>
                <div class="px-4 py-3">Actions</div>
              </div>

              <!-- Table Body -->
              <template v-if="store.currentCompanyUsers.length">
                <div v-for="user in store.currentCompanyUsers" :key="user.id" 
                     class="grid grid-cols-5 border-b border-gray-200 last:border-0">
                  <div class="px-4 py-3 flex items-center">
                    <UInput 
                      v-if="editingUser?.id === user.id"
                      v-model="editingUser.name"
                      size="sm"
                    />
                    <span v-else>{{ user.name }}</span>
                  </div>
                  <div class="px-4 py-3">{{ user.email }}</div>
                  <div class="px-4 py-3 flex items-center">
                    <UInput 
                      v-if="editingUser?.id === user.id"
                      v-model="editingUser.phone"
                      size="sm"
                    />
                    <span v-else>{{ user.phone }}</span>
                  </div>
                  <div class="px-4 py-3">
                    <UDropdownMenu
                      v-if="editingUser?.id === user.id && canChangeRole(user)"
                      :items="roleItems"
                      :ui="{ content: 'w-48' }"
                    >
                      <UButton 
                        variant="ghost" 
                        size="sm" 
                        color="secondary"
                        :label="getRoleDisplay(editingUser.role || '') || 'Select role'"
                        icon="i-heroicons-chevron-down"
                      />
                    </UDropdownMenu>
                    <span v-else>{{ getRoleDisplay(user.id) }}</span>
                  </div>
                  <div class="px-4 py-3 flex items-center space-x-2">
                    <UButton 
                      v-if="editingUser?.id !== user.id"
                      variant="ghost" 
                      size="xs" 
                      color="secondary" 
                      icon="i-heroicons-pencil"
                      @click="startEditing(user)"
                    />
                    <UButton 
                      variant="ghost" 
                      size="xs" 
                      color="secondary" 
                      icon="i-heroicons-trash"
                      @click="markForDeletion(user)"
                    />
                  </div>
                </div>
              </template>
              <div v-else class="p-4 text-center text-gray-500">
                No users found for this company
              </div>
            </div>

            <!-- Add New User Button -->
            <div class="mt-4 mb-4">
              <UButton
                v-if="!isAddingUser"
                variant="ghost"
                color="secondary"
                size="sm"
                icon="i-heroicons-plus"
                @click="startAddUser"
              >
                Add new user
              </UButton>
            </div>

            <!-- Add New User Form -->
            <div v-if="isAddingUser" class="bg-white border border-gray-200 rounded-lg p-4 mt-4">
              <div class="grid grid-cols-4 gap-4">
                <div>
                  <label class="block text-sm font-medium mb-1">Name</label>
                  <UInput v-model="newUser.name" placeholder="Enter name" size="sm" class="w-full" />
                </div>
                <div>
                  <label class="block text-sm font-medium mb-1">Email</label>
                  <UInput v-model="newUser.email" placeholder="Enter email" size="sm" class="w-full" />
                </div>
                <div>
                  <label class="block text-sm font-medium mb-1">Phone</label>
                  <UInput v-model="newUser.phone" placeholder="Enter phone" size="sm" class="w-full" />
                </div>
                <div>
                  <label class="block text-sm font-medium mb-1">Role</label>
                  <UDropdownMenu
                    :items="roleItems"
                    :ui="{ content: 'w-48' }"
                  >
                    <UButton 
                      variant="ghost" 
                      size="sm" 
                      color="secondary"
                      :label="newUser.role || 'Select role'"
                      icon="i-heroicons-chevron-down"
                      class="w-full justify-between"
                    />
                  </UDropdownMenu>
                </div>
              </div>
              <div class="flex justify-end mt-4 space-x-2">
                <UButton 
                  variant="ghost" 
                  size="sm" 
                  color="secondary" 
                  @click="cancelAddUser"
                >
                  Cancel
                </UButton>
                <UButton 
                  variant="solid" 
                  size="sm" 
                  color="secondary"
                  @click="handleNewUserSubmit"
                >
                  Save User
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
      <div v-if="store.loading" class="text-center py-8">
        <span class="text-gray-500">Loading users...</span>
      </div>
    </div>

    <!-- Delete Confirmation Dialog -->
    <UModal
      v-model:open="showDeleteModal"
      title="Confirm Deletion"
      description="Are you sure you want to delete this user? This action cannot be undone."
    >
      <template #body>
        <p class="text-gray-600">
          This will permanently delete the user and all associated data.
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
            @click="deleteUser"
          />
        </div>
      </template>
    </UModal>

    <!-- Changes Summary Modal -->
    <UModal
      v-model:open="showSummaryModal"
      title="Review Changes"
      :ui="{ wrapper: 'max-w-2xl' }"
    >
      <template #body>
        <div class="space-y-4">
          <div v-if="pendingChanges.newUsers.length">
            <h3 class="font-medium mb-2">New Users to Add</h3>
            <ul class="list-disc list-inside">
              <li v-for="user in pendingChanges.newUsers" :key="user.email">
                {{ user.name }} ({{ user.email }}) - {{ getRoleDisplay(user.role) }}
              </li>
            </ul>
          </div>

          <div v-if="pendingChanges.editedUsers.length">
            <h3 class="font-medium mb-2">Users to Update</h3>
            <ul class="list-disc list-inside">
              <li v-for="user in pendingChanges.editedUsers" :key="user.id">
                {{ user.name }} - Changes: {{ getChangeSummary(user) }}
              </li>
            </ul>
          </div>

          <div v-if="pendingChanges.deletedUsers.length">
            <h3 class="font-medium mb-2 text-red-600">Users to Delete</h3>
            <ul class="list-disc list-inside">
              <li v-for="user in pendingChanges.deletedUsers" :key="user.id">
                {{ user.name }} ({{ user.email }})
              </li>
            </ul>
          </div>
        </div>
      </template>

      <template #footer>
        <div class="flex justify-end gap-2">
          <UButton
            label="Cancel"
            color="secondary"
            variant="soft"
            @click="showSummaryModal = false"
          />
          <UButton
            label="Confirm Changes"
            style="background-color: black; color: white;"
            variant="solid"
            @click="applyChanges"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { NavigationFailure, Router } from 'vue-router'
import { useUserManagementStore } from '../stores/userManagement'
import { useCompanyStore } from '../stores/company'
import { UserRole } from '../types/enums'
import type { User, CreateUserDto, UpdateUserDto } from '../types/user'
import type { DropdownMenuItem } from '#ui/types'
import { useNotification } from '@/composables/useNotification'

// Interfaces
interface EditingUser extends User {
  role?: UserRole;
}

interface PendingChanges {
  newUsers: CreateUserDto[];
  editedUsers: Array<{
    id: number;
    changes: UpdateUserDto;
    name: string;
  }>;
  deletedUsers: User[];
}

// Store & Router setup
const store = useUserManagementStore()
const companyStore = useCompanyStore()
const router = useRouter()
const notification = useNotification()

// State management
const selectedCompanyId = ref<number | null>(null)
const userIdToDelete = ref<number | null>(null)
const showDeleteModal = ref(false)
const showSummaryModal = ref(false)
const isAddingUser = ref(false)
const editingUser = ref<EditingUser | null>(null)
const pendingChanges = ref<PendingChanges>({
  newUsers: [],
  editedUsers: [],
  deletedUsers: []
})

// Form state
const newUser = ref({
  name: '',
  email: '',
  phone: '',
  role: undefined as UserRole | undefined,
  phone2FAVerified: false
})

// Computed properties
const roleItems = computed(() => Object.values(UserRole).map(role => ({
  label: role.replace(/([A-Z])/g, ' $1').trim(),
  value: role,
  onSelect: () => {
    if (isAddingUser.value) {
      newUser.value.role = role
    } else if (editingUser.value) {
      editingUser.value.role = role
      trackUserEdit(editingUser.value)
    }
  }
})) as DropdownMenuItem[])

// Helper functions
const getRoleDisplay = (userOrRole: number | UserRole | ''): string => {
  if (typeof userOrRole === 'number') {
    if (!selectedCompanyId.value) return ''
    const role = store.getUserRoleForCompany(userOrRole, selectedCompanyId.value)
    return role ? role.replace(/([A-Z])/g, ' $1').trim() : 'No Role'
  }
  return userOrRole ? userOrRole.toString().replace(/([A-Z])/g, ' $1').trim() : 'Select role'
}

const validateNewUser = (): boolean => {
  if (!newUser.value.name || !newUser.value.email || !newUser.value.phone || !newUser.value.role) {
    alert('Please fill all required fields')
    return false
  }
  return true
}

// Form handlers
const resetForm = () => {
  newUser.value = {
    name: '',
    email: '',
    phone: '',
    role: undefined,
    phone2FAVerified: false
  }
  isAddingUser.value = false
}

const handleCompanyChange = async () => {
  if (selectedCompanyId.value) {
    try {
      isAddingUser.value = false
      await store.setSelectedCompany(selectedCompanyId.value)
      notification.info('Company Selected', 'User list updated for selected company')
    } catch (error) {
      notification.error(
        'Load Failed',
        error instanceof Error ? error.message : 'Failed to load company users'
      )
    }
  }
}

const cancelAddUser = () => {
  isAddingUser.value = false
  resetForm()
}

// CRUD operations
const deleteUser = async () => {
  if (userIdToDelete.value) {
    try {
      await store.deleteUser(userIdToDelete.value)
      notification.success('User Deleted', 'User has been removed successfully')
      showDeleteModal.value = false
      userIdToDelete.value = null
    } catch (error) {
      notification.error(
        'Deletion Failed',
        error instanceof Error ? error.message : 'Failed to delete user'
      )
    }
  }
}

const applyChanges = async () => {
  try {
    for (const user of pendingChanges.value.deletedUsers) {
      await store.deleteUser(user.id)
    }

    for (const { id, changes } of pendingChanges.value.editedUsers) {
      await store.updateUser(id, changes)
    }

    for (const userData of pendingChanges.value.newUsers) {
      await store.createUser(userData)
    }

    notification.success('Changes Applied', 'All changes have been saved successfully')

    pendingChanges.value = {
      newUsers: [],
      editedUsers: [],
      deletedUsers: []
    }

    showSummaryModal.value = false
    await store.setSelectedCompany(selectedCompanyId.value!)

    const companies = store.availableCompanies
    const currentIndex = companies.findIndex(c => c.id === selectedCompanyId.value)
    if (currentIndex < companies.length - 1) {
      selectedCompanyId.value = companies[currentIndex + 1].id
      await handleCompanyChange()
    } else {
      // Create a mock event since we're calling programmatically
      await goToNextStep({ preventDefault: () => {} } as MouseEvent)
    }
  } catch (error) {
    notification.error(
      'Changes Failed',
      error instanceof Error ? error.message : 'Failed to apply some changes'
    )
  }
}

// Navigation
const goToNextStep = (e: MouseEvent): void => {
  e.preventDefault()
  router.push('/dashboard/gl-codes')
}

const goToPrevious = (e: MouseEvent): void => {
  e.preventDefault()
  router.push('/dashboard/company-setup')
}

// Add missing function definitions before the navigation functions
const startAddUser = () => {
  isAddingUser.value = true
  if (selectedCompanyId.value) {
    const company = store.availableCompanies.find(c => c.id === selectedCompanyId.value)
    if (company) {
      newUser.value.email = `@${company.name.toLowerCase()}.com`
    }
  }
}

const markForDeletion = (user: User) => {
  if (!pendingChanges.value.deletedUsers.some(u => u.id === user.id)) {
    pendingChanges.value.deletedUsers.push(user)
    showDeleteModal.value = true
    userIdToDelete.value = user.id
  }
}

const saveAndNext = async (e: MouseEvent) => {
  e.preventDefault()
  const hasChanges = 
    pendingChanges.value.newUsers.length > 0 ||
    pendingChanges.value.editedUsers.length > 0 ||
    pendingChanges.value.deletedUsers.length > 0

  if (hasChanges) {
    showSummaryModal.value = true
  } else {
    const companies = store.availableCompanies
    const currentIndex = companies.findIndex(c => c.id === selectedCompanyId.value)
    if (currentIndex < companies.length - 1) {
      selectedCompanyId.value = companies[currentIndex + 1].id
      await handleCompanyChange()
    } else {
      await router.push('/dashboard/gl-codes')
    }
  }
}

// Add trackUserEdit function if it doesn't exist
const trackUserEdit = (user: EditingUser) => {
  if (!user.id || !selectedCompanyId.value) return

  const changes: UpdateUserDto = {
    name: user.name,
    role: user.role,
    companyId: selectedCompanyId.value
  }

  const existingEdit = pendingChanges.value.editedUsers.find(e => e.id === user.id)
  if (existingEdit) {
    existingEdit.changes = changes
  } else {
    pendingChanges.value.editedUsers.push({
      id: user.id,
      changes,
      name: user.name || ''
    })
  }
}

// Initialize
onMounted(async () => {
  await companyStore.fetchCompanies()
})

// Watch for changes
watch(editingUser, (newVal) => {
  if (newVal) {
    trackUserEdit(newVal)
  }
}, { deep: true })

// Add these functions at the top level before they're used in the template
const startEditing = (user: User): void => {
  editingUser.value = { 
    ...user,
    role: store.getUserRoleForCompany(user.id, selectedCompanyId.value!)
  }
}

const canChangeRole = (user: User): boolean => {
  const currentUserRole = store.getUserRoleForCompany(user.id, selectedCompanyId.value!)
  return currentUserRole !== UserRole.Supervisor
}

const getChangeSummary = (editedUser: { changes: UpdateUserDto }): string => {
  const changes: string[] = []
  if (editedUser.changes.name) changes.push('name')
  if (editedUser.changes.role) changes.push('role')
  if (editedUser.changes.companyId) changes.push('company')
  return changes.join(', ')
}

const handleNewUserSubmit = async (): Promise<void> => {
  if (!validateNewUser()) {
    notification.warning('Validation Error', 'Please fill all required fields')
    return
  }
  
  const userData: CreateUserDto = {
    name: newUser.value.name.trim(),
    email: newUser.value.email.trim(),
    password: 'DefaultPassword123',
    role: newUser.value.role!,
    companyId: selectedCompanyId.value!
  }
  
  pendingChanges.value.newUsers.push(userData)
  notification.success('User Added', 'New user has been queued for creation')
  resetForm()
}
</script>

<style scoped>
.user-management {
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

<style>
.user-management {
  margin: 0 auto;
}
</style>