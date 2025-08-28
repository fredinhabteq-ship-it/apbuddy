<template>


  <div class="file-mapping-container">
    <div class="file-mapping-header flex justify-between items-center mb-8">
      <h1 class="text-2xl font-semibold">File Mapping</h1>
      <div class="flex space-x-2">
        <button class="btn-secondary px-4 py-2 flex items-center" @click="goBack">
          <span class="mr-1">←</span> Previous
        </button>
        <button class="btn-primary px-4 py-2 flex items-center" @click="goNext">
          Next Step <span class="ml-1">→</span>
        </button>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="store.loading" class="text-center py-8">
      <div class="spinner"></div>
      <p class="mt-2">Loading...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="store.error" class="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
      {{ store.error }}
    </div>

    <div v-else class="location-sections">
      <div v-for="location in fileLocations" :key="location.id" 
           class="location-section mb-6 bg-gray-100 rounded-md p-4">
        <div class="flex items-center mb-4">
          <input 
            type="radio" 
            :id="`location-${location.id}`" 
            name="location" 
            :checked="selectedLocation?.id === location.id"
            @change="selectLocation(location)"
            class="mr-2"
          />
          <label :for="`location-${location.id}`" class="flex items-center cursor-pointer">
            <span class="font-medium mr-2">{{ location.category.charAt(0) }}</span>
            <span>{{ formatLocationName(location.category) }}</span>
          </label>
        </div>

        <!-- File type selection -->
        <div v-if="selectedLocation?.id === location.id" class="file-types mb-6">
          <div class="flex flex-wrap gap-2">
            <div v-for="(fileType, index) in store.fileTypes" :key="index" class="file-type">
              <input 
                type="radio" 
                :id="`file-type-${index}`" 
                name="fileType" 
                :checked="selectedFileType === fileType"
                @change="selectFileType(fileType)"
                class="mr-1"
              />
              <label :for="`file-type-${index}`">{{ fileType }}</label>
            </div>
          </div>
        </div>

        <!-- File upload area -->
        <div v-if="selectedLocation?.id === location.id && selectedFileType" 
             class="file-upload-area border-2 border-dashed border-gray-300 rounded-lg p-8"
             @drop.prevent="handleFileDrop"
             @dragover.prevent
             @dragenter.prevent="dragCounter++"
             @dragleave.prevent="dragCounter--">
          <div class="flex flex-col items-center justify-center">
            <input 
              type="file" 
              ref="fileInput"
              @change="handleFileSelect" 
              class="hidden"
              accept=".csv,.xlsx,.xls,.pdf"
            />
            <div 
              class="upload-area-content cursor-pointer"
              @click="triggerFileInput"
            >
              <div class="upload-icon-wrapper mb-4">
                <svg class="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12">
                  </path>
                </svg>
              </div>
              <p class="text-sm text-gray-600">
                Click to upload or drag and drop
                <br>
                <span class="text-gray-400">
                  {{ selectedFileType }}
                  <br>
                  Supported formats: CSV, Excel, PDF
                </span>
              </p>
            </div>
          </div>
        </div>

        <!-- Mapping Status -->
        <div v-if="mappingStatus" class="mt-4 p-4 bg-white rounded">
          <h3 class="font-medium mb-2">Mapping Status</h3>
          <div class="text-sm">
            <p>Last Updated: {{ formatDate(mappingStatus.lastUpdated) }}</p>
            <p>Status: {{ mappingStatus.status }}</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch, nextTick } from 'vue'
import { useFileMappingStore } from '@/stores/fileMapping'
import { useFileConfigStore } from '@/stores/fileConfig'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'vue-router'
import { useToast } from '@/composables/useToast'
import type { FileLocation } from '@/types/fileConfig'
defineEmits(['error'])

// Get toast instance with correct typing
const { $toast } = useNuxtApp()

const store = useFileMappingStore()
const fileConfigStore = useFileConfigStore()
const auth = useAuthStore()
const router = useRouter()
const toast = useToast()

const goBack = () => {
  router.back()
}

const goNext = () => {
  router.push('/next-step') // Replace with actual next route
}

// Add null checks for computed properties
const currentCompany = computed(() => {
  const companies = auth.user?.companies || []
  return companies[0] || null
})

const currentCompanyId = computed(() => currentCompany.value?.companyId || null)

const fileLocations = ref<FileLocation[]>([])
const selectedLocation = ref(null)
const selectedFileType = ref(null)
const mappingStatus = ref(null)
const fileInput = ref<HTMLInputElement | null>(null)

const dragCounter = ref(0)

const triggerFileInput = () => {
  // Use nextTick to ensure DOM is updated
  nextTick(() => {
    try {
      const input = document.querySelector<HTMLInputElement>('input[type="file"]')
      if (input) {
        input.click()
      } else {
        toast.error('File input not found', {
          title: 'Error',
          icon: 'i-heroicons-exclamation-circle'
        })
      }
    } catch (err) {
      console.error('Error triggering file input:', err)
      toast.error('Failed to open file selector', {
        title: 'Error',
        icon: 'i-heroicons-exclamation-circle'
      })
    }
  })
}

// Debug logging
const fetchLocations = async () => {
  if (!currentCompanyId.value) {
    console.error('No company ID available')
    return
  }

  try {
    console.log('Fetching locations for company:', currentCompanyId.value)
    await fileConfigStore.fetchLocations(currentCompanyId.value)
    fileLocations.value = fileConfigStore.locations
  } catch (err) {
    console.error('Error fetching locations:', err)
    toast.error('Failed to load locations', {
      title: 'Error',
      icon: 'i-heroicons-exclamation-circle',
      duration: 5000
    })
  }
}

const selectLocation = (location) => {
  selectedLocation.value = location
  selectedFileType.value = null
  mappingStatus.value = null
}

const selectFileType = async (fileType) => {
  selectedFileType.value = fileType
  if (selectedLocation.value && currentCompanyId.value) {
    try {
      mappingStatus.value = await store.getMappingStatus(
        currentCompanyId.value, // Use company ID instead of location ID
        fileType
      )
    } catch (err) {
      toast.error('Failed to get mapping status', {
        title: 'Status Error',
        icon: 'i-heroicons-exclamation-circle'
      })
    }
  }
}

const handleFileSelect = async (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    await uploadFile(file)
  }
}

const handleFileDrop = async (event) => {
  const file = event.dataTransfer.files[0]
  if (file) {
    await uploadFile(file)
  }
}

const uploadFile = async (file: any) => {
  // Add PDF mime type check
  const allowedTypes = [
    'application/pdf',                     
    'text/csv',                           
    'application/vnd.ms-excel',           
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
  ]

  if (!allowedTypes.includes(file.type)) {
    toast.error('Invalid file type. Please upload a CSV, Excel, or PDF file', {
      title: 'File Error',
      icon: 'i-heroicons-exclamation-triangle'
    })
    return
  }

  if (!selectedLocation.value?.id || !selectedFileType.value || !file) {
    toast.error('Please select a location, file type, and file', {
      title: 'Validation Error',
      icon: 'i-heroicons-exclamation-triangle'
    })
    return
  }

  try {
    toast.info('Uploading file...', {
      title: 'Upload Started',
      icon: 'i-heroicons-arrow-up-circle',
      duration: null
    })

    await store.uploadMappingFile(
      selectedLocation.value.companyId,
      selectedFileType.value,
      file
    )

    toast.success('File uploaded successfully', {
      title: 'Success',
      icon: 'i-heroicons-check-circle',
      duration: 3000
    })

    await selectFileType(selectedFileType.value)
  } catch (err) {
    console.error('Upload error:', err)
    toast.error('Failed to upload file', {
      title: 'Upload Error',
      icon: 'i-heroicons-x-circle',
      duration: 5000
    })
  }
}

const formatDate = (date) => {
  return new Date(date).toLocaleString()
}

// Add helper function to format location name
const formatLocationName = (category: string) => {
  return category.toLowerCase().replace(/_/g, ' ')
}

// Add watchers for debugging
watch(() => auth.user, (newUser) => {
  console.log('Auth user changed:', newUser)
  if (newUser?.companies?.length > 0) {
    fetchLocations()
  }
})

watch(fileLocations, (newLocations) => {
  console.log('Locations updated:', newLocations)
})

onMounted(async () => {
  console.log('Component mounted')
  if (!currentCompanyId.value) {
    console.log('Company ID not available yet')
    return
  }
  if (currentCompanyId.value) {
    await fetchLocations()
  }
})
</script>

<style scoped>
.file-mapping-container {

  margin: 0 auto;
  padding: 1rem;
}

.btn-primary {
  background-color: #d1d1d1;
  color: #333;
  border-radius: 4px;
  font-weight: 500;
  transition: background-color 0.2s;
}

.btn-primary:hover {
  background-color: #c0c0c0;
}

.btn-secondary {
  background-color: white;
  color: #333;
  border: 1px solid #d1d1d1;
  border-radius: 4px;
  font-weight: 500;
  transition: background-color 0.2s;
}

.btn-secondary:hover {
  background-color: #f5f5f5;
}

.file-type {
  padding: 0.5rem 1rem;
  border-radius: 4px;
  background-color: white;
  border: 1px solid #d1d1d1;
}

.spinner {
  border: 3px solid #f3f3f3;
  border-top: 3px solid #3498db;
  border-radius: 50%;
  width: 24px;
  height: 24px;
  animation: spin 1s linear infinite;
  margin: 0 auto;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.file-upload-area {
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
}

.file-upload-area:hover {
  border-color: #6b7280;
  background-color: rgb(249, 250, 251);
}

.upload-area-content {
  cursor: pointer;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.upload-area-content:hover {
  opacity: 0.8;
}

.upload-icon-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background-color: rgb(249, 250, 251);
  transition: all 0.2s ease;
}

.file-upload-area:hover .upload-icon-wrapper {
  background-color: rgb(243, 244, 246);
}
</style>