import { defineStore } from 'pinia'
import { useApi } from '@/composables/useApi'

interface MappingStatus {
  status: string;
  lastUpdated: string;
  details?: any;
}

export const useFileMappingStore = defineStore('fileMapping', {
  state: () => ({
    fileTypes: [
      'PURCHASE_ORDER',
      'RECEIVING_FILE',
      'VENDOR_MASTER',
      'INVOICE',
      'OTHER'
    ],
    mappingStatus: {} as Record<string, MappingStatus>,
    loading: false,
    error: null as any
  }),

  actions: {
    async uploadMappingFile(companyId: number, fileType: string, file: File) {
      this.loading = true
      try {
        const $fetch = useApi()
        const formData = new FormData()
        formData.append('file', file)
        formData.append('fileType', fileType)

        const response = await $fetch(`/file-config/${companyId}/mapping`, {
          method: 'POST',
          body: formData,
          // Don't set Content-Type header, let browser set it with boundary
          headers: {
            Accept: 'application/json',
          }
        })
        return response
      } catch (err: any) {
        this.error = err.message || 'Upload failed'
        throw err
      } finally {
        this.loading = false
      }
    },

    async getMappingStatus(companyId: number, fileType: string): Promise<MappingStatus> {
      try {
        const $fetch = useApi()
        const response = await $fetch<MappingStatus>(
          `/file-config/${companyId}/mapping-status/${fileType}`
        )
        this.mappingStatus[`${companyId}-${fileType}`] = response
        return response
      } catch (err: any) {
        this.error = err.message || 'Failed to get mapping status'
        throw err
      }
    }
  }
})
