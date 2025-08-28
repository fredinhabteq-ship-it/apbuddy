<script setup lang="ts">
import { ref, onMounted } from 'vue'

const searchQuery = ref('')
const pendingRequests = ref([
  { id: 'REQ-001', vendor: 'TechSupply Inc.', type: 'New Vendor', date: '2025-05-07', priority: 'High' },
  { id: 'REQ-002', vendor: 'Office Depot', type: 'Contract Renewal', date: '2025-05-06', priority: 'Medium' },
])

const filteredRequests = computed(() => {
  return pendingRequests.value.filter(req =>
    req.id.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
    req.vendor.toLowerCase().includes(searchQuery.value.toLowerCase())
  )
})

const getPriorityClass = (priority: string) => {
  const classes = {
    'High': 'bg-red-100 text-red-800',
    'Medium': 'bg-yellow-100 text-yellow-800',
    'Low': 'bg-green-100 text-green-800'
  }
  return classes[priority] || 'bg-gray-100 text-gray-800'
}

const isClient = ref(false)
onMounted(() => {
  isClient.value = true
})
</script>

<template>
  <div v-if="isClient" class="space-y-6">
    <!-- Search Bar -->
    <div class="flex justify-between items-center">
      <h2 class="text-2xl font-semibold text-gray-800">Pending Approvals</h2>
      <div class="relative">
        <UIcon name="i-heroicons-magnifying-glass" class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          v-model="searchQuery"
          placeholder="Search requests..."
          class="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
      </div>
    </div>

    <!-- Requests Table -->
    <div class="bg-white rounded-lg shadow overflow-hidden">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Request ID</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Vendor</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Priority</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
          </tr>
        </thead>
        <tbody class="bg-white divide-y divide-gray-200">
          <tr v-for="request in filteredRequests" :key="request.id" class="hover:bg-gray-50">
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-purple-600">{{ request.id }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{{ request.vendor }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{{ request.type }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{{ request.date }}</td>
            <td class="px-6 py-4 whitespace-nowrap">
              <span :class="['px-2 py-1 text-xs font-medium rounded-full', getPriorityClass(request.priority)]">
                {{ request.priority }}
              </span>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
              <div class="flex space-x-2">
                <button class="p-2 text-green-600 hover:bg-green-50 rounded-lg">
                  <UIcon name="i-heroicons-check-circle" class="w-5 h-5" />
                </button>
                <button class="p-2 text-red-600 hover:bg-red-50 rounded-lg">
                  <UIcon name="i-heroicons-x-circle" class="w-5 h-5" />
                </button>
                <button class="p-2 text-purple-600 hover:bg-purple-50 rounded-lg">
                  <UIcon name="i-heroicons-eye" class="w-5 h-5" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
