import { defineStore } from 'pinia';
import { ref } from 'vue';
import { useRuntimeConfig, useFetch } from '#imports';

/** Store for approval queue (invoices ready for approval). */
export const useApprovalsStore = defineStore('approvals', () => {
  const approvals = ref([] as any[]);
  const loading = ref(false);
  const error = ref(null as any);
  const config = useRuntimeConfig();
  const apiBase = config.public.apiBase;

  /** Load invoices ready for approval (needsReview=false). */
  const loadApprovals = async () => {
    loading.value = true;
    error.value = null;
    try {
      const { data, error: fetchError } = await useFetch('/invoices', {
        baseURL: apiBase,
        params: { needsReview: 'false' },
        credentials: 'include',
      });
      if (fetchError.value) throw fetchError.value;
      approvals.value = data.value || [];
    } catch (e) {
      error.value = e;
    } finally {
      loading.value = false;
    }
  };

  return { approvals, loading, error, loadApprovals };
});