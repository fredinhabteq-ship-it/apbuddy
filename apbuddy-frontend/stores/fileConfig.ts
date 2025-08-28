import { defineStore } from 'pinia'
import { useApi } from '@/composables/useApi'
import type { FileLocation, PushMapping, PullMapping } from '@/types/fileConfig'

interface DocumentResponse {
  id: number;
  category: string;
  status: string;
  filePath: string;
  metadata: {
    fileSize?: number;
    mimeType?: string;
    uploadedBy?: string;
    processedAt?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export const useFileConfigStore = defineStore('fileConfig', {
  state: () => ({
    locations: [] as FileLocation[],
    pushMappings: [] as PushMapping[],
    pullMappings: [] as PullMapping[],
    loading: false,
    error: null as Error | null
  }),

  actions: {
    async fetchLocations(companyId: number) {
      this.loading = true
      try {
        const $fetch = useApi()
        const response = await $fetch<FileLocation[]>(`/file-config/${companyId}/locations`)
        this.locations = response
        console.log('Fetched locations:', this.locations)
      } catch (err) {
        console.error('Error fetching locations:', err)
        this.error = err as Error
        throw err
      } finally {
        this.loading = false
      }
    },

    async fetchMappings(companyId: number) {
      this.loading = true
      try {
        const $fetch = useApi()
        const [pushResponse, pullResponse] = await Promise.all([
          $fetch<{ data: PushMapping[] }>(`/file-config/${companyId}/push-mappings`),
          $fetch<{ data: PullMapping[] }>(`/file-config/${companyId}/pull-mappings`)
        ])
        
        this.pushMappings = pushResponse.data || []
        this.pullMappings = pullResponse.data || []
      } catch (err) {
        console.error('Error fetching mappings:', err)
        throw err
      } finally {
        this.loading = false
      }
    },

    async savePushMapping(companyId: number, mapping: Partial<PushMapping>) {
      const $fetch = useApi()
      return $fetch(`/file-config/${companyId}/push-mappings`, {
        method: 'POST',
        body: JSON.stringify(mapping)
      })
    },

    async savePullMapping(companyId: number, mapping: Partial<PullMapping>) {
      const $fetch = useApi()
      return $fetch(`/file-config/${companyId}/pull-mappings`, {
        method: 'POST',
        body: JSON.stringify(mapping)
      })
    },

    async uploadMapping(companyId: number, fileType: string, file: File) {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('fileType', fileType)

      const $fetch = useApi()
      return $fetch(`/file-config/${companyId}/mapping`, {
        method: 'POST',
        body: formData
      })
    }
  }
})
