<template>
  <div class="p-6">
    <h1 class="text-2xl font-semibold mb-4">Approval Queue</h1>
    <div v-if="store.loading" class="mb-4">Loading invoices...</div>
    <div v-else>
      <table class="min-w-full border-collapse">
        <thead>
          <tr class="border-b">
            <th class="px-4 py-2 text-left">ID</th>
            <th class="px-4 py-2 text-left">Invoice #</th>
            <th class="px-4 py-2 text-left">Vendor</th>
            <th class="px-4 py-2 text-left">Date</th>
            <th class="px-4 py-2 text-left">Total</th>
            <th class="px-4 py-2"></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="inv in store.approvals"
            :key="inv.id"
            class="hover:bg-gray-50"
          >
            <td class="px-4 py-2">{{ inv.id }}</td>
            <td class="px-4 py-2">{{ inv.invoiceNumber }}</td>
            <td class="px-4 py-2">{{ inv.vendorName }}</td>
            <td class="px-4 py-2">{{ inv.invoiceDate }}</td>
            <td class="px-4 py-2">{{ inv.totalAmount.toFixed(2) }}</td>
            <td class="px-4 py-2">
              <NuxtLink
                :to="`/review/${inv.id}`"
                class="text-blue-600 hover:underline"
              >
                Review
              </NuxtLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="store.error" class="text-red-600 mt-4">
      Error loading approvals: {{ store.error.message || store.error }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useApprovalsStore } from '~/stores/approvals';

const store = useApprovalsStore();
onMounted(() => {
  store.loadApprovals();
});
</script>