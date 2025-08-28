<template>
  <div class="users-page p-4">
    <CompanySelector @change="handleCompanyChange" />
    
    <div v-if="selectedCompany" class="mt-6">
      <div class="flex justify-between items-center mb-6">
        <h1 class="text-2xl font-semibold">Users & Administrators</h1>
        <button class="px-4 py-2 bg-black text-white rounded">
          Add User
        </button>
      </div>

      <div v-if="userStore.loading" class="text-center py-4">
        Loading users...
      </div>
      
      <div v-else-if="userStore.currentCompanyUsers.length" class="users-table border rounded">
        <table class="w-full">
          <thead>
            <tr class="bg-gray-50">
              <th class="text-left p-3">Name</th>
              <th class="text-left p-3">Email</th>
              <th class="text-left p-3">Role</th>
              <th class="text-left p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in userStore.currentCompanyUsers" :key="user.id" class="border-t">
              <td class="p-3">{{ user.name }}</td>
              <td class="p-3">{{ user.email }}</td>
              <td class="p-3">{{ userStore.getUserRoleForCompany(user.id, selectedCompany.id) }}</td>
              <td class="p-3">
                <button class="text-blue-600 hover:underline mr-2">Edit</button>
                <button class="text-red-600 hover:underline">Delete</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div v-else class="text-center py-4 text-gray-500">
        No users found for this company
      </div>
    </div>
    
    <div v-else class="text-center py-4 text-gray-500">
      Please select a company to view its users
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useUserManagementStore } from '@/stores/userManagement'
import CompanySelector from '@/components/CompanySelector.vue'

const userStore = useUserManagementStore()
const selectedCompany = ref(null)

const handleCompanyChange = (company) => {
  selectedCompany.value = company
  userStore.setSelectedCompany(company.id)
}
</script>
