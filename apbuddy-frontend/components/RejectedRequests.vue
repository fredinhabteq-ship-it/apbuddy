<script setup lang="ts">
import { ref } from 'vue'

const searchQuery = ref('')
const rejectedRequests = ref([
  { 
    id: 'REQ-007', 
    vendor: 'QuickPrint Services', 
    type: 'Price Change', 
    requestedDate: '2025-05-01', 
    rejectedDate: '2025-05-02', 
    reason: 'Insufficient documentation',
    rejectedBy: 'John Doe'
  },
  { 
    id: 'REQ-008', 
    vendor: 'Security Systems Ltd', 
    type: 'New Vendor', 
    requestedDate: '2025-04-30', 
    rejectedDate: '2025-05-01', 
    reason: 'Budget constraints',
    rejectedBy: 'Jane Smith'
  }
])

const filteredRequests = computed(() => {
  return rejectedRequests.value.filter(req =>
    req.id.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
    req.vendor.toLowerCase().includes(searchQuery.value.toLowerCase())
  )
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex justify-between items-center">
      <h2 class="text-2xl font-semibold text-gray-800">Rejected Requests</h2>
      <div class="relative">
        <UIcon name="i-heroicons-magnifying-glass" class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          v-model="searchQuery"
          placeholder="Search rejected requests..."
          class="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
      </div>
    </div>

    <div class="bg-white rounded-lg shadow overflow-hidden">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Request ID</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Vendor</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Requested Date</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Rejected Date</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reason</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Rejected By</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
          </tr>
        </thead>
        <tbody class="bg-white divide-y divide-gray-200">
          <tr v-for="request in filteredRequests" :key="request.id" class="hover:bg-gray-50">
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-purple-600">{{ request.id }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{{ request.vendor }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{{ request.type }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{{ request.requestedDate }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{{ request.rejectedDate }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-red-500">{{ request.reason }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{{ request.rejectedBy }}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
              <button class="p-2 text-purple-600 hover:bg-purple-50 rounded-lg">
                <UIcon name="i-heroicons-eye" class="w-5 h-5" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
