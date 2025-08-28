<template>
  <div class="bg-white p-6 rounded-lg shadow">
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-semibold">New Vendor Approvals</h1>
      <div class="flex gap-2">
        <button class="px-4 py-2 border border-gray-300 rounded text-gray-700 hover:bg-gray-50 flex items-center gap-2">
          <span>←</span> Previous
        </button>
        <button class="px-4 py-2 bg-black text-white rounded hover:bg-gray-800 flex items-center gap-2">
          Next Step <span>→</span>
        </button>
      </div>
    </div>

    <div class="space-y-4">
      <div v-for="vendor in vendors" :key="vendor.id" class="border-b pb-4">
        <div class="flex items-center mb-4">
          <div 
            class="w-5 h-5 rounded-full border flex items-center justify-center mr-3 cursor-pointer"
            :class="vendor.isSelected ? 'bg-black border-black' : 'border-gray-400'"
            @click="handleSelectVendor(vendor.id)"
          >
            <div v-if="vendor.isSelected" class="w-2 h-2 bg-white rounded-full"></div>
          </div>
          <span class="font-medium">{{ vendor.id }} • {{ vendor.name }}</span>
          <button v-if="!vendor.isSelected" class="ml-auto text-blue-600 hover:text-blue-800">Edit</button>
        </div>

        <div v-if="vendor.isSelected" class="pl-8 space-y-4">
          <!-- Vendor Type Selection -->
          <div class="mb-6">
            <h3 class="font-medium text-gray-900 mb-2">Vendor Type</h3>
            <div class="grid grid-cols-3 gap-4">
              <div v-for="type in vendorTypes" :key="type.id"
                   @click="selectVendorType(vendor, type)"
                   class="border rounded-lg p-4 cursor-pointer"
                   :class="{'border-blue-500 bg-blue-50': vendor.type === type.id}">
                <div class="font-medium mb-1">{{ type.name }}</div>
                <div class="text-sm text-gray-600">{{ type.description }}</div>
              </div>
            </div>
          </div>

          <!-- Required Documentation -->
          <div class="mb-6">
            <h3 class="font-medium text-gray-900 mb-2">Required Documentation</h3>
            <div class="space-y-3">
              <div v-for="doc in requiredDocs" :key="doc.id" 
                   class="flex items-center justify-between p-3 bg-gray-50 rounded">
                <div>
                  <span class="font-medium">{{ doc.name }}</span>
                  <p class="text-sm text-gray-600">{{ doc.description }}</p>
                </div>
                <label class="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" v-model="vendor.requiredDocs[doc.id]" class="sr-only peer">
                  <div class="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            </div>
          </div>

          <!-- Approval Workflow -->
          <div class="mb-6">
            <h3 class="font-medium text-gray-900 mb-2">Approval Workflow</h3>
            <div class="bg-gray-50 p-4 rounded">
              <!-- Level 1: AP Supervisor -->
              <div class="mb-4 border-b pb-4">
                <div class="flex items-center justify-between">
                  <div>
                    <span class="font-medium">Level 1: AP Supervisor</span>
                    <p class="text-sm text-gray-600">Required for initial review</p>
                  </div>
                  <select v-model="vendor.apSupervisor" class="border rounded p-2">
                    <option value="">Select AP Supervisor</option>
                    <option v-for="user in apSupervisors" :key="user.id" :value="user.id">
                      {{ user.name }}
                    </option>
                  </select>
                </div>
              </div>

              <!-- Level 2: Department Supervisor -->
              <div class="mb-4 border-b pb-4">
                <div class="flex items-center justify-between">
                  <div>
                    <span class="font-medium">Level 2: Department Supervisor</span>
                    <p class="text-sm text-gray-600">Required for department approval</p>
                  </div>
                  <select v-model="vendor.supervisor" class="border rounded p-2">
                    <option value="">Select Supervisor</option>
                    <option v-for="user in supervisors" :key="user.id" :value="user.id">
                      {{ user.name }}
                    </option>
                  </select>
                </div>
              </div>

              <!-- Additional Approvers -->
              <div class="mb-4">
                <div class="flex items-center justify-between mb-2">
                  <span class="font-medium">Additional Approvers</span>
                  <button @click="showNewRow = true" 
                          class="text-blue-600 text-sm hover:text-blue-800">
                    + Add Approver
                  </button>
                </div>
                <div v-for="(approver, index) in vendor.approvers" :key="index" class="grid grid-cols-3 gap-4 items-center py-2 border-t border-gray-200">
                  <div class="flex items-center">
                    {{ approver.name }}
                    <button class="ml-2 text-gray-400">
                      <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                  </div>
                  <div>{{ approver.email }}</div>
                  <div class="flex justify-between items-center">
                    <span>{{ approver.role }}</span>
                    <div class="flex items-center gap-2">
                      <span v-if="approver.locked" class="text-gray-500">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </span>
                      <button 
                        class="text-gray-500 hover:text-gray-700"
                        @click="handleDeleteApprover(index)"
                        :disabled="approver.locked"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Approval Rules -->
          <div class="mb-6">
            <h3 class="font-medium text-gray-900 mb-2">Approval Rules</h3>
            <div class="space-y-3">
              <div class="flex items-center gap-4">
                <label class="min-w-[200px]">Amount Threshold</label>
                <input type="number" v-model="vendor.approvalThreshold" 
                       class="border rounded p-2" placeholder="Enter amount">
                <span class="text-sm text-gray-600">
                  Amounts above this threshold require additional approval
                </span>
              </div>
              <div class="flex items-center gap-4">
                <label class="min-w-[200px]">Auto-approve Below</label>
                <input type="number" v-model="vendor.autoApproveThreshold" 
                       class="border rounded p-2" placeholder="Enter amount">
                <span class="text-sm text-gray-600">
                  Amounts below this will be auto-approved
                </span>
              </div>
            </div>
          </div>

          <p class="text-gray-700">
            First level approval is required from AP Supervisor. Additional approvers can be added from User Management.
          </p>
          
          <div class="bg-gray-50 p-4 rounded">
            <div class="grid grid-cols-3 gap-4 mb-2 text-gray-600 font-medium">
              <div>Name</div>
              <div>Email</div>
              <div>Role</div>
            </div>
            
            <!-- First Level - AP Supervisor -->
            <div class="grid grid-cols-3 gap-4 items-center py-2 border-t border-gray-200 bg-blue-50">
              <div class="flex items-center font-medium">
                {{ apSupervisor?.name || 'No AP Supervisor assigned' }}
                <span class="ml-2 text-xs bg-blue-200 text-blue-800 px-2 py-0.5 rounded">Required</span>
              </div>
              <div>{{ apSupervisor?.email }}</div>
              <div>AP Supervisor</div>
            </div>
            
            <!-- Additional Approvers -->
            <div v-for="(approver, index) in vendor.approvers" :key="index" class="grid grid-cols-3 gap-4 items-center py-2 border-t border-gray-200">
              <div class="flex items-center">
                {{ approver.name }}
                <button class="ml-2 text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
              <div>{{ approver.email }}</div>
              <div class="flex justify-between items-center">
                <span>{{ approver.role }}</span>
                <div class="flex items-center gap-2">
                  <span v-if="approver.locked" class="text-gray-500">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </span>
                  <button 
                    class="text-gray-500 hover:text-gray-700"
                    @click="handleDeleteApprover(index)"
                    :disabled="approver.locked"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
            
            <div v-if="showNewRow" class="grid grid-cols-3 gap-4 items-center py-2 border-t border-gray-200">
              <input
                type="text"
                class="border p-2 rounded w-full"
                placeholder="Name"
                v-model="newApprover.name"
              />
              <input
                type="email"
                class="border p-2 rounded w-full"
                placeholder="Email"
                v-model="newApprover.email"
              />
              <div class="flex items-center gap-2">
                <select
                  class="border p-2 rounded w-full"
                  v-model="newApprover.role"
                >
                  <option value="">Select Role</option>
                  <option value="Approver">Approver</option>
                  <option value="AP Supervisor">AP Supervisor</option>
                  <option value="Admin">Admin</option>
                </select>
                <button 
                  class="text-green-600 hover:text-green-800"
                  @click="handleSaveNewApprover"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                  </svg>
                </button>
              </div>
            </div>
            
            <button v-if="!showNewRow"
              class="flex items-center gap-1 text-gray-600 hover:text-gray-800 mt-2"
              @click="handleAddNewRow"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
              </svg>
              Add new
            </button>
          </div>
          
          <div class="flex justify-end">
            <button class="px-4 py-2 bg-black text-white rounded hover:bg-gray-800 flex items-center gap-2">
              Save & Next <span>↓</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useUserManagementStore } from '../stores/userManagement'
import { UserRole } from '../types/enums'

const userStore = useUserManagementStore()
const apSupervisor = ref(null)

const vendorTypes = [
  { id: 'regular', name: 'Regular Vendor', description: 'Standard business vendor' },
  { id: 'employee', name: 'Employee Vendor', description: 'For employee reimbursements' },
  { id: 'contractor', name: 'Contractor', description: 'Independent contractors' }
]

const requiredDocs = [
  { id: 'w9', name: 'W-9 Form', description: 'Required for tax purposes' },
  { id: 'insurance', name: 'Insurance Certificate', description: 'Proof of insurance' },
  { id: 'agreement', name: 'Vendor Agreement', description: 'Signed contract' },
  { id: 'bankInfo', name: 'Banking Information', description: 'For payment processing' }
]

const initialVendors = [
  {
    id: 'A',
    name: 'Ikea NY',
    isSelected: false,
    type: null,
    requiredDocs: {},
    apSupervisor: null,
    supervisor: null,
    approvers: [],
    approvalThreshold: 5000,
    autoApproveThreshold: 1000
  },
  {
    id: 'B',
    name: 'Ikea DC',
    isSelected: true,
    type: null,
    requiredDocs: {},
    apSupervisor: null,
    supervisor: null,
    approvers: [
      { name: 'James Anderson', email: 'james.anderson@ny.ikea.com', role: 'Approver', locked: true },
      { name: 'Wesley Gates', email: 'wesley.gates@ny.ikea.com', role: 'AP Supervisor', locked: false },
      { name: 'Amanda Allen', email: 'amanda.allen@ny.ikea.com', role: 'Admin', locked: false }
    ],
    approvalThreshold: 5000,
    autoApproveThreshold: 1000
  },
  {
    id: 'C',
    name: 'Ikea FL',
    isSelected: false,
    type: null,
    requiredDocs: {},
    apSupervisor: null,
    supervisor: null,
    approvers: [],
    approvalThreshold: 5000,
    autoApproveThreshold: 1000
  },
  {
    id: 'D',
    name: 'Ikea IL',
    isSelected: false,
    type: null,
    requiredDocs: {},
    apSupervisor: null,
    supervisor: null,
    approvers: [],
    approvalThreshold: 5000,
    autoApproveThreshold: 1000
  }
]

const vendors = ref(initialVendors)
const showNewRow = ref(false)
const newApprover = ref({ name: '', email: '', role: '' })

const apSupervisors = ref([])
const supervisors = ref([])

const handleSelectVendor = (id) => {
  vendors.value = vendors.value.map(vendor => ({
    ...vendor,
    isSelected: vendor.id === id
  }))
  showNewRow.value = false
}

const handleAddNewRow = () => {
  showNewRow.value = true
}

const handleSaveNewApprover = () => {
  if (!apSupervisor.value) {
    alert('An AP Supervisor must be assigned first')
    return
  }
  if (newApprover.value.name && newApprover.value.email && newApprover.value.role) {
    vendors.value = vendors.value.map(vendor => {
      if (vendor.isSelected) {
        return {
          ...vendor,
          approvers: [...vendor.approvers, { ...newApprover.value, locked: false }]
        }
      }
      return vendor
    })
    newApprover.value = { name: '', email: '', role: '' }
    showNewRow.value = false
  }
}

const handleDeleteApprover = (index) => {
  vendors.value = vendors.value.map(vendor => {
    if (vendor.isSelected) {
      return {
        ...vendor,
        approvers: vendor.approvers.filter((_, i) => i !== index)
      }
    }
    return vendor
  })
}

const selectVendorType = (vendor, type) => {
  vendor.type = type.id
}

const validateVendorSetup = (vendor) => {
  if (!vendor.type) return 'Please select a vendor type'
  if (!vendor.apSupervisor) return 'AP Supervisor is required'
  if (!vendor.supervisor) return 'Department Supervisor is required'
  if (vendor.approvers.length === 0) return 'At least one approver is required'
  return null
}

const handleSaveVendor = async (vendor) => {
  const error = validateVendorSetup(vendor)
  if (error) {
    alert(error)
    return
  }
  // Save implementation...
}

onMounted(async () => {
  const users = await userStore.fetchUsers()
  apSupervisors.value = users.filter(u => u.role === UserRole.APStaff)
  supervisors.value = users.filter(u => u.role === UserRole.Supervisor)

  const apUsers = await userStore.fetchUsersByRole(UserRole.APSupervisor)
  if (apUsers.length > 0) {
    apSupervisor.value = apUsers[0]
  }
})
</script>