import { defineStore } from 'pinia'
import { useApi } from '@/composables/useApi'

interface GlCode {
  id: number
  code: string
  description: string
  companyId: number
}

export const useGlCodesStore = defineStore('glCodes', {
  state: () => ({
    glCodes: [] as GlCode[],
    loading: false,
    error: null as string | null
  }),

  actions: {
    async fetchGlCodes(companyId: number) {
      this.loading = true
      this.error = null
      try {
        const $fetch = useApi()
        const response = await $fetch<GlCode[]>(`/gl-codes?company=${companyId}`)
        this.glCodes = response
      } catch (err: any) {
        console.error('Failed to fetch GL codes:', err)
        this.error = err.message || 'Failed to load GL codes'
        this.glCodes = []
      } finally {
        this.loading = false
      }
    },

    async createGlCode(companyId: number, data: Omit<GlCode, 'id'>) {
      this.loading = true
      this.error = null
      try {
        const $fetch = useApi()
        const newGlCode = await $fetch<GlCode>('/gl-codes', {
          method: 'POST',
          body: { ...data, companyId }
        })
        this.glCodes.push(newGlCode)
        return newGlCode
      } catch (err: any) {
        console.error('Failed to create GL code:', err)
        this.error = err.message || 'Failed to create GL code'
        throw err
      } finally {
        this.loading = false
      }
    },

    async updateGlCode(id: number, data: Partial<GlCode>) {
      this.loading = true
      this.error = null
      try {
        const $fetch = useApi()
        const updatedGlCode = await $fetch<GlCode>(`/gl-codes/${id}`, {
          method: 'PATCH',
          body: data
        })
        const index = this.glCodes.findIndex(code => code.id === id)
        if (index !== -1) {
          this.glCodes[index] = updatedGlCode
        }
        return updatedGlCode
      } catch (err: any) {
        console.error('Failed to update GL code:', err)
        this.error = err.message || 'Failed to update GL code'
        throw err
      } finally {
        this.loading = false
      }
    },

    async deleteGlCode(id: number) {
      this.loading = true
      this.error = null
      try {
        const $fetch = useApi()
        await $fetch(`/gl-codes/${id}`, { method: 'DELETE' })
        this.glCodes = this.glCodes.filter(code => code.id !== id)
      } catch (err: any) {
        console.error('Failed to delete GL code:', err)
        this.error = err.message || 'Failed to delete GL code'
        throw err
      } finally {
        this.loading = false
      }
    }
  }
})
