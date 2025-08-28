import { defineStore } from 'pinia'
import { useApi } from '@/composables/useApi'
import type { Company, ApprovalMatrix } from '@/types/company'

export const useCompanyStore = defineStore('company', {
  state: () => ({
    companies: [] as Company[],
    loading: false,
    error: null as string | null,
  }),

  actions: {
    async fetchCompanies() {
      this.loading = true
      this.error = null
      try {
        const $fetch = useApi()
        const response = await $fetch<Company[]>('/company')
        this.companies = response
      } catch (err) {
        console.error('Failed to fetch companies:', err)
        this.error = 'Failed to load companies'
        this.companies = []
      } finally {
        this.loading = false
      }
    },

    async createCompany(companyData: Partial<Company>) {
      this.loading = true
      try {
        if (!companyData.name || !companyData.entity || !companyData.tid) {
          throw new Error('Missing required fields')
        }

        // Validate parent company if specified
        if (companyData.parentId) {
          const parentExists = this.companies.some(c => c.id === companyData.parentId)
          if (!parentExists) {
            throw new Error('Invalid parent company')
          }
        }

        const payload = {
          ...companyData,
          addresses: companyData.addresses || [],
          name: companyData.name.trim(),
          entity: companyData.entity.trim(),
          tid: companyData.tid.trim(),
          locationCode: companyData.postalCode?.trim() || '', // Use postalCode as locationCode
          parentId: companyData.parentId || null,
        }

        const $fetch = useApi()
        const newCompany = await $fetch<Company>('/company', {
          method: 'POST',
          body: JSON.stringify(payload),
        })

        // Update parent company's children if needed
        if (newCompany.parentId) {
          const parentCompany = this.companies.find(c => c.id === newCompany.parentId)
          if (parentCompany) {
            if (!parentCompany.children) parentCompany.children = []
            parentCompany.children.push(newCompany)
          }
        }
        
        this.companies.push(newCompany)
        return newCompany
      } catch (err: any) {
        console.error('Failed to create company:', err)
        throw new Error(err.message || 'Failed to create company')
      } finally {
        this.loading = false
      }
    },

    async deleteCompany(id: number) {
      const $fetch = useApi()
      await $fetch(`/company/${id}`, { method: 'DELETE' })
      this.companies = this.companies.filter(c => c.id !== id)
    },

    async addAddress(companyId: number, address: string) {
      if (!address || typeof address !== 'string') {
        throw new Error('Address must be a non-empty string')
      }

      try {
        const $fetch = useApi()
        const response = await $fetch(`/company/${companyId}/addresses`, {
          method: 'POST',
          body: JSON.stringify({
            address: address.trim()
          })
        })
        
        const company = this.companies.find(c => c.id === companyId)
        if (company && company.addresses) {
          company.addresses.push(address.trim())
        }
        return response
      } catch (err: any) {
        console.error('Failed to add address:', err)
        throw new Error(err.message || 'Failed to add address')
      }
    },

    async removeAddress(companyId: number, index: number) {
      try {
        const company = this.companies.find(c => c.id === companyId)
        if (!company || !company.addresses[index]) return

        const $fetch = useApi()
        await $fetch(`/company/${companyId}/addresses/${index}`, {
          method: 'DELETE'
        })
        
        company.addresses = company.addresses.filter((_, i) => i !== index)
      } catch (err: any) {
        console.error('Failed to remove address:', err)
        throw new Error(err.message || 'Failed to remove address')
      }
    },

    async updateApprovalMatrix(companyId: number, matrix: Partial<ApprovalMatrix>) {
      try {
        const matrixData = {
          companyId,
          minAmount: String(matrix.minAmount || '0'),
          maxAmount: String(matrix.maxAmount || '0'),
          roleRequired: matrix.roleRequired || ''
        }

        const $fetch = useApi()
        if (matrix.id) {
          // Update existing matrix
          const response = await $fetch<ApprovalMatrix>(`/company/${companyId}/approval-matrices/${matrix.id}`, {
            method: 'PUT',
            body: JSON.stringify(matrixData)
          })
          
          const company = this.companies.find(c => c.id === companyId)
          if (company && company.approvalMatrices) {
            const index = company.approvalMatrices.findIndex(m => m.id === matrix.id)
            if (index !== -1) {
              company.approvalMatrices[index] = response
            }
          }
          return response
        } else {
          // Create new matrix
          const response = await $fetch<ApprovalMatrix>(`/company/${companyId}/approval-matrices`, {
            method: 'POST',
            body: JSON.stringify(matrixData)
          })
          
          const company = this.companies.find(c => c.id === companyId)
          if (company) {
            if (!company.approvalMatrices) company.approvalMatrices = []
            company.approvalMatrices.push(response)
          }
          return response
        }
      } catch (err: any) {
        console.error('Failed to update approval matrix:', err)
        throw new Error(err.message || 'Failed to update approval matrix')
      }
    },

    async deleteApprovalMatrix(companyId: number, matrixId: number) {
      try {
        const $fetch = useApi()
        await $fetch(`/company/${companyId}/approval-matrices/${matrixId}`, {
          method: 'DELETE'
        })
        
        const company = this.companies.find(c => c.id === companyId)
        if (company && company.approvalMatrices) {
          company.approvalMatrices = company.approvalMatrices.filter(m => m.id !== matrixId)
        }
      } catch (err: any) {
        console.error('Failed to delete approval matrix:', err)
        const message = err.response?.statusText || err.message || 'Failed to delete approval matrix'
        throw new Error(message)
      }
    }
  }
})
