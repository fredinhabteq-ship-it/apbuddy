import { defineStore } from 'pinia'
import { useApi } from '@/composables/useApi'
import { useAuthStore } from '@/stores/auth'
import { useCompanyStore } from '@/stores/company'
import type { User, CreateUserDto, UpdateUserDto } from '@/types/user'

export const useUserManagementStore = defineStore('userManagement', {
  state: () => ({
    users: [] as User[],
    selectedCompanyId: null as number | null,
    loading: false,
    error: null as string | null
  }),

  getters: {
    availableCompanies() {
      const companyStore = useCompanyStore()
      return companyStore.companies
    },
    
    currentCompanyUsers(): User[] {
      if (!this.selectedCompanyId) return []
      // Only return users for the selected company
      return this.users.filter(user => 
        user.companies?.some(c => c.companyId === this.selectedCompanyId)
      )
    },
    // Add getter to get role for a specific company
    getUserRoleForCompany: (state) => (userId: number, companyId: number) => {
      const user = state.users.find(u => u.id === userId);
      if (!user) return null;
      const companyUser = user.companies.find(c => c.companyId === companyId);
      return companyUser?.role;
    }
  },

  actions: {
    async setSelectedCompany(companyId: number) {
      this.selectedCompanyId = companyId;
      this.loading = true;
      this.error = null;
      
      try {
        await this.fetchUsers(companyId);
      } catch (error) {
        console.error('Error setting company:', error);
      } finally {
        this.loading = false;
      }
    },

    async fetchUsers(companyId: number) {
      this.loading = true
      this.error = null
      try {
        const $fetch = useApi()
        const users = await $fetch<User[]>(`/users/company/${companyId}`)
        this.users = users
      } catch (err: any) {
        console.error('Failed to fetch users:', err)
        this.error = err.message
      } finally {
        this.loading = false
      }
    },

    async createUser(userData: CreateUserDto) {
      const $fetch = useApi()
      try {
        // Ensure we're sending a proper JSON payload
        const payload = JSON.stringify({
          email: userData.email,
          password: userData.password,
          name: userData.name,
          role: userData.role,
          companyId: userData.companyId
        })
        
        const newUser = await $fetch<User>('/users', {
          method: 'POST',
          body: payload
        })
        this.users.push(newUser)
        return newUser
      } catch (error: any) {
        console.error('Failed to create user:', error)
        throw new Error(error.message || 'Failed to create user')
      }
    },

    async updateUser(userId: number, data: UpdateUserDto) {
      const $fetch = useApi()
      try {
        const updatedUser = await $fetch<User>(`/users/${userId}`, {
          method: 'PATCH',
          body: data
        })
        const index = this.users.findIndex(u => u.id === userId)
        if (index !== -1) {
          this.users[index] = updatedUser
        }
        return updatedUser
      } catch (error: any) {
        console.error('Failed to update user:', error)
        throw new Error(error.message || 'Failed to update user')
      }
    },

    async deleteUser(userId: number) {
      const $fetch = useApi()
      try {
        await $fetch(`/users/${userId}`, {
          method: 'DELETE'
        })
        this.users = this.users.filter(u => u.id !== userId)
      } catch (error: any) {
        console.error('Failed to delete user:', error)
        throw new Error(error.message || 'Failed to delete user')
      }
    }
  }
})
