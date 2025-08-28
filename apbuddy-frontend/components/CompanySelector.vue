<template>
  <div class="company-selector mb-6">
    <div class="flex items-center justify-between p-3 bg-gray-50 rounded">
      <div class="flex items-center">
        <label class="mr-3 text-sm font-medium">Selected Company:</label>
        <select 
          v-model="selectedId" 
          @change="handleCompanyChange"
          class="border rounded p-2 bg-white"
        >
          <option v-for="company in companies" :key="company.id" :value="company.id">
            {{ company.name }}
          </option>
        </select>
      </div>
      <button 
        @click="$emit('refresh')" 
        class="text-sm text-gray-600 hover:text-gray-900"
      >
        ↻ Refresh
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useCompanyStore } from '@/stores/company'

const auth = useAuthStore()
const companyStore = useCompanyStore()
const selectedId = ref(auth.selectedCompanyId)

const emit = defineEmits(['change', 'refresh'])

const companies = computed(() => companyStore.companies)

const handleCompanyChange = () => {
  const selectedCompany = companies.value.find(c => c.id === selectedId.value)
  auth.setSelectedCompany(selectedId.value)
  emit('change', selectedCompany) // Emit the full company object
}

watch(() => auth.selectedCompanyId, (newVal) => {
  selectedId.value = newVal
})

onMounted(async () => {
  await companyStore.fetchCompanies()
  if (!selectedId.value && companies.value.length) {
    selectedId.value = companies.value[0].id
    handleCompanyChange()
  }
})
</script>
