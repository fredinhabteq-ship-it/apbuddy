<template>
  <div class="flex flex-col md:flex-row h-screen relative">
    <!-- PDF Preview -->
    <div class="w-1/2 border-r">
      <PdfViewer v-if="invoice?.pdfUrl" :src="invoice.pdfUrl" />
      <div v-else class="p-4">Loading preview...</div>
    </div>

    <!-- Review Form -->
    <div class="w-full md:w-1/2 p-6 overflow-auto">
      <n-spin :show="loading">
        <h2 class="text-xl font-semibold mb-4">Review Invoice</h2>
        <form @submit.prevent="onSubmit">
          <div class="mb-2">
            <label class="block font-medium">Invoice #</label>
            <input v-model="invoice.invoiceNumber" required class="w-full border p-2" />
          </div>
          <div class="mb-2">
            <label class="block font-medium">Date</label>
            <input type="date" v-model="invoice.date" required class="w-full border p-2" />
          </div>
          <div class="mb-2">
            <label class="block font-medium">Vendor</label>
            <input v-model="invoice.vendorName" class="w-full border p-2" />
          </div>
          <div class="mb-4">
            <label class="block font-medium">PO #</label>
            <input v-model="invoice.purchaseOrderNumber" class="w-full border p-2" />
          </div>

          <h3 class="font-medium mb-2">Line Items</h3>
          <div v-for="(item, idx) in invoice.lineItems" :key="idx" class="mb-4 p-2 border">
            <div class="grid grid-cols-2 gap-2">
              <input v-model="item.sku" placeholder="SKU" class="border p-1" />
              <input v-model="item.description" placeholder="Description" class="border p-1" />
            </div>
            <div class="grid grid-cols-3 gap-2 mt-2">
              <input
                type="number"
                v-model.number="item.quantity"
                @input="recalcTotals"
                placeholder="Qty"
                class="border p-1"
              />
              <input
                type="number"
                v-model.number="item.unitPrice"
                @input="recalcTotals"
                placeholder="Unit Price"
                class="border p-1"
              />
              <button
                type="button"
                @click="removeLine(idx)"
                class="text-red-500"
              >
                Remove
              </button>
            </div>
          </div>
          <button type="button" @click="addLine" class="mb-4 text-blue-600">
            + Add Line Item
          </button>

          <div class="mb-4">
            <div>Subtotal: {{ subtotal.toFixed(2) }}</div>
            <div>
              Tax:
              <input
                type="number"
                v-model.number="invoice.tax"
                @input="recalcTotals"
                class="border p-1 w-24"
              />
            </div>
            <div>Total: {{ total.toFixed(2) }}</div>
          </div>

          <div class="flex space-x-4">
            <button
              type="submit"
              :disabled="loading"
              class="bg-green-600 text-white px-4 py-2"
            >
              Submit Review
            </button>
            <button
              type="button"
              @click="onApprove"
              :disabled="loading"
              class="bg-blue-600 text-white px-4 py-2"
            >
              Approve
            </button>
          </div>
          <div v-if="error" class="text-red-600 mt-2">
            {{ error.message || error }}
          </div>
        </form>
      </n-spin>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useInvoiceReviewStore } from '~/stores/invoiceReview';
import { useRuntimeConfig } from '#imports';

const route = useRoute();
const store = useInvoiceReviewStore();
const config = useRuntimeConfig();
const toast = useToast();
const invoiceId = route.params.invoiceId as string;

onMounted(() => {
  store.loadInvoice(invoiceId);
  // SSE for real-time updates
  const es = new EventSource(`${config.public.apiBase}/invoices/${invoiceId}/stream`);
  es.onmessage = (e) => {
    const payload = JSON.parse(e.data);
    toast.add({ title: `Update for invoice ${payload.invoiceId} at ${payload.timestamp}` });
  };
  es.onerror = () => {
    toast.add({ title: 'Event stream disconnected' });
    es.close();
  };
  onUnmounted(() => es.close());
});

const invoice = store.invoice;
const loading = store.loading;
const error = store.error;
const subtotal = store.subtotal;
const total = store.total;

function addLine() {
  if (invoice.value) {
    invoice.value.lineItems.push({ sku: '', description: '', quantity: 1, unitPrice: 0 });
  }
}

function removeLine(idx: number) {
  if (invoice.value) {
    invoice.value.lineItems.splice(idx, 1);
  }
}

// Totals recomputed automatically via computed properties
function recalcTotals() {}

async function onSubmit() {
  await store.submitReview();
}

async function onApprove() {
  await store.approveInvoice();
}
</script>