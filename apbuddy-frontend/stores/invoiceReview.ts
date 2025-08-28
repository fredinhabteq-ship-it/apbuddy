import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { useRuntimeConfig, useFetch } from '#imports';

/**
 * Store for manual review of invoices.
 */
export const useInvoiceReviewStore = defineStore('invoiceReview', () => {
  const invoice = ref(null as any);
  const loading = ref(false);
  const error = ref(null as any);

  const config = useRuntimeConfig();
  const apiBase = config.public.apiBase;

  const loadInvoice = async (id: string | number) => {
    loading.value = true;
    error.value = null;
    try {
      const { data, error: fetchError } = await useFetch(`/invoices/${id}`, {
        baseURL: apiBase,
        credentials: 'include',
      });
      if (fetchError.value) throw fetchError.value;
      invoice.value = data.value;
    } catch (e) {
      error.value = e;
    } finally {
      loading.value = false;
    }
  };

  const submitReview = async () => {
    if (!invoice.value) return;
    loading.value = true;
    error.value = null;
    try {
      const { error: fetchError } = await useFetch(
        `/invoices/${invoice.value.id}/review`,
        {
          baseURL: apiBase,
          method: 'POST',
          credentials: 'include',
          body: invoice.value,
        }
      );
      if (fetchError.value) throw fetchError.value;
    } catch (e) {
      error.value = e;
    } finally {
      loading.value = false;
    }
  };

  const approveInvoice = async () => {
    if (!invoice.value) return;
    loading.value = true;
    error.value = null;
    try {
      const { error: fetchError } = await useFetch(
        `/invoices/${invoice.value.id}/approve`,
        {
          baseURL: apiBase,
          method: 'POST',
          credentials: 'include',
        }
      );
      if (fetchError.value) throw fetchError.value;
    } catch (e) {
      error.value = e;
    } finally {
      loading.value = false;
    }
  };

  const subtotal = computed(() => {
    if (!invoice.value?.lineItems) return 0;
    return invoice.value.lineItems.reduce(
      (sum: number, item: any) => sum + item.quantity * item.unitPrice,
      0
    );
  });
  const total = computed(() => {
    const tax = invoice.value?.tax || 0;
    return subtotal.value + tax;
  });

  return {
    invoice,
    loading,
    error,
    loadInvoice,
    submitReview,
    approveInvoice,
    subtotal,
    total,
  };
});