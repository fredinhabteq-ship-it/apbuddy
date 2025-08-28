<script setup lang="ts">
import { ref } from 'vue'

const selectedPeriod = ref('month')
const periods = ['week', 'month', 'quarter', 'year']

const statistics = ref({
  totalRequests: 150,
  approvalRate: 75,
  avgResponseTime: 1.2,
  requestsByType: [
    { type: 'New Vendor', count: 45, percentage: 30 },
    { type: 'Contract Renewal', count: 60, percentage: 40 },
    { type: 'Price Change', count: 45, percentage: 30 }
  ],
  recentActivity: [
    { date: '2025-05-07', action: 'Approved', request: 'REQ-001', vendor: 'TechSupply Inc.' },
    { date: '2025-05-06', action: 'Rejected', request: 'REQ-002', vendor: 'Office Depot' },
    { date: '2025-05-05', action: 'Approved', request: 'REQ-003', vendor: 'GlobalShip' }
  ]
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex justify-between items-center">
      <h2 class="text-2xl font-semibold text-gray-800">Approval Analytics</h2>
      <select 
        v-model="selectedPeriod"
        class="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
      >
        <option v-for="period in periods" :key="period" :value="period">
          Last {{ period }}
        </option>
      </select>
    </div>

    <!-- Statistics Grid -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      <!-- Approval Rate -->
      <div class="bg-white p-6 rounded-lg shadow">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-medium text-gray-900">Approval Rate</h3>
          <span class="text-green-600 bg-green-100 px-2 py-1 rounded-full text-sm">
            +5% vs last {{ selectedPeriod }}
          </span>
        </div>
        <div class="relative h-32 flex items-center justify-center">
          <div class="text-3xl font-bold text-purple-600">{{ statistics.approvalRate }}%</div>
        </div>
      </div>

      <!-- Average Response Time -->
      <div class="bg-white p-6 rounded-lg shadow">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-medium text-gray-900">Avg. Response Time</h3>
          <span class="text-green-600 bg-green-100 px-2 py-1 rounded-full text-sm">
            -0.3 days
          </span>
        </div>
        <div class="relative h-32 flex items-center justify-center">
          <div class="text-center">
            <div class="text-3xl font-bold text-purple-600">{{ statistics.avgResponseTime }}</div>
            <div class="text-sm text-gray-500">days</div>
          </div>
        </div>
      </div>

      <!-- Total Requests -->
      <div class="bg-white p-6 rounded-lg shadow">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-medium text-gray-900">Total Requests</h3>
          <span class="text-green-600 bg-green-100 px-2 py-1 rounded-full text-sm">
            +12 requests
          </span>
        </div>
        <div class="relative h-32 flex items-center justify-center">
          <div class="text-3xl font-bold text-purple-600">{{ statistics.totalRequests }}</div>
        </div>
      </div>
    </div>

    <!-- Request Types & Recent Activity -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <!-- Request Types -->
      <div class="bg-white p-6 rounded-lg shadow">
        <h3 class="text-lg font-medium text-gray-900 mb-4">Requests by Type</h3>
        <div class="space-y-4">
          <div v-for="type in statistics.requestsByType" :key="type.type" class="space-y-2">
            <div class="flex justify-between text-sm">
              <span class="text-gray-600">{{ type.type }}</span>
              <span class="text-gray-900">{{ type.count }} ({{ type.percentage }}%)</span>
            </div>
            <div class="h-2 bg-gray-100 rounded-full">
              <div 
                class="h-full bg-purple-600 rounded-full"
                :style="{ width: `${type.percentage}%` }"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Recent Activity -->
      <div class="bg-white p-6 rounded-lg shadow">
        <h3 class="text-lg font-medium text-gray-900 mb-4">Recent Activity</h3>
        <div class="space-y-4">
          <div v-for="activity in statistics.recentActivity" :key="activity.request" 
               class="flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg">
            <div class="flex items-center space-x-3">
              <div :class="[
                'w-2 h-2 rounded-full',
                activity.action === 'Approved' ? 'bg-green-500' : 'bg-red-500'
              ]"></div>
              <div>
                <div class="text-sm font-medium text-gray-900">{{ activity.vendor }}</div>
                <div class="text-xs text-gray-500">{{ activity.request }} - {{ activity.date }}</div>
              </div>
            </div>
            <span :class="[
              'text-xs font-medium px-2 py-1 rounded-full',
              activity.action === 'Approved' ? 'text-green-600 bg-green-100' : 'text-red-600 bg-red-100'
            ]">
              {{ activity.action }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
