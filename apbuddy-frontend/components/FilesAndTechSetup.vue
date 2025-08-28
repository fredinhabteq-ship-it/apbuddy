<template>
  <div class="files-tech-setup">
    <div class="header-container flex justify-between items-center mb-6">
      <h1 class="text-2xl font-semibold">Files & Tech Setup</h1>
      <div class="navigation-buttons flex flex-row">
        <button class="btn-previous px-3 py-2 border rounded mr-2 flex items-center">
          <span class="mr-1">←</span> Previous
        </button>
        <button class="btn-next px-3 py-2 bg-black text-white rounded flex items-center">
          Next Step <span class="ml-1">→</span>
        </button>
      </div>
    </div>

    <!-- Location Tabs with Inline Menus -->
    <div class="location-tabs mb-6">
      <div 
        v-for="(location, index) in locations" 
        :key="index"
        class="location-container"
      >
        <div 
          :class="['location-tab p-3 mb-2 flex items-center justify-between rounded', 
                   activeLocationIndex === index ? 'bg-gray-100' : 'bg-white']"
        >
          <div class="flex items-center">
            <input 
              type="radio" 
              :id="`location-${index}`" 
              :name="'location'" 
              :value="location.letter" 
              v-model="activeLocation" 
              class="mr-2"
              @change="selectLocation(index)"
            />
            <label :for="`location-${index}`" class="flex items-center cursor-pointer">
              <span class="location-letter mr-2 w-6 h-6 rounded-full bg-gray-300 flex items-center justify-center">
                {{ location.letter }}
              </span>
              <span class="location-name text-sm font-medium">{{ location.name }}</span>
            </label>
          </div>
          <button class="edit-btn text-sm text-gray-600">Edit</button>
        </div>

        <!-- Inline Menu for Selected Location -->
        <div v-if="activeLocationIndex === index" class="location-menu ml-8 border-l-2 pl-4 mb-6">
          <!-- Push Section -->
          <div class="push-section mb-6">
            <h2 class="text-lg font-medium mb-4">Push</h2>
            <div class="push-table border rounded">
              <table class="w-full">
                <thead>
                  <tr class="bg-gray-50">
                    <th class="text-left p-3 text-sm font-medium">Category</th>
                    <th class="text-left p-3 text-sm font-medium">Base Name</th>
                    <th class="text-left p-3 text-sm font-medium">File Mapping</th>
                    <th class="text-left p-3 text-sm font-medium">Last Accessed</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, index) in pushItems" :key="index" class="border-t">
                    <td class="p-3 text-sm">{{ item.category }}</td>
                    <td class="p-3 text-sm">
                      <div class="flex items-center">
                        <span class="prefix mr-1">{{ getCurrentPrefix() }}-</span>
                        <input 
                          v-if="!item.na" 
                          type="text" 
                          placeholder="Type here" 
                          class="border p-1 rounded text-sm" 
                        />
                      </div>
                    </td>
                    <td class="p-3 text-sm">
                      <div v-if="item.na"></div>
                      <div v-else class="mapping-status flex items-center">
                        <span v-if="item.mapped" class="mapped-icon mr-1">✓</span>
                        <span v-else class="map-icon mr-1">↔</span>
                        <span>{{ item.mapped ? 'Mapped' : 'Map' }}</span>
                      </div>
                    </td>
                    <td class="p-3 text-sm">{{ item.lastAccessed }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Pull Section -->
          <div class="pull-section mb-6">
            <h2 class="text-lg font-medium mb-4">Pull</h2>
            <div class="pull-table border rounded">
              <table class="w-full">
                <thead>
                  <tr class="bg-gray-50">
                    <th class="text-left p-3 text-sm font-medium">Category</th>
                    <th class="text-left p-3 text-sm font-medium">Name Preferred</th>
                    <th class="text-left p-3 text-sm font-medium">File Mapping</th>
                    <th class="text-left p-3 text-sm font-medium">Last Accessed</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, index) in pullItems" :key="index" class="border-t">
                    <td class="p-3 text-sm">{{ item.category }}</td>
                    <td class="p-3 text-sm">
                      <input type="text" placeholder="Type here" class="border p-1 rounded text-sm w-full" />
                    </td>
                    <td class="p-3 text-sm">
                      <div class="mapping-status flex items-center">
                        <span class="map-icon mr-1">↔</span>
                        <span>Map</span>
                      </div>
                    </td>
                    <td class="p-3 text-sm">{{ item.lastAccessed }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Action Buttons -->
          <div class="action-buttons flex justify-end mt-6">
            <button class="btn-previous px-4 py-2 border rounded mr-2 flex items-center">
              <span class="mr-1">↑</span> Previous
            </button>
            <button 
              class="btn-save px-4 py-2 bg-black text-white rounded flex items-center"
              :disabled="isSaving"
              @click="saveMappings"
            >
              <span v-if="isSaving">Saving...</span>
              <span v-else>Save</span>
              <span v-if="showCheckIcon" class="ml-1">✓</span>
            </button>
          </div>
        </div>
      </div>
    </div>
    <div v-if="locations.length === 0" class="text-center py-8">
      <p class="text-gray-500">No file locations found.</p>
      <button 
        @click="fetchLocations"
        class="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
      >
        Refresh
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed, watch } from 'vue'
import { useFileConfigStore } from '@/stores/fileConfig'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import { useNotification } from '@/composables/useNotification'

const store = useFileConfigStore()
const auth = useAuthStore()
const toast = useToast()
const notification = useNotification()

// Computed properties for current company with null checks
const currentCompany = computed(() => {
  const companies = auth.user?.companies || []
  return companies[0] || null
})

const currentCompanyId = computed(() => currentCompany.value?.companyId || null)

// Reactive refs
const locations = ref([])
const activeLocationIndex = ref(null)
const activeLocation = ref(null)
const pushItems = ref([])
const pullItems = ref([])
const showCheckIcon = ref(false)
const isSaving = ref(false)

// Get company name prefix
const getCurrentPrefix = () => {
  if (!activeLocation.value) return ''
  const company = currentCompany.value?.name?.toLowerCase() || 'company'
  return `${company}-${activeLocation.value.toLowerCase()}`
}

// Add error handling to fetchLocations
const fetchLocations = async () => {
  if (!currentCompanyId.value) {
    notification.warning('No Company', 'No company ID available yet')
    return
  }

  try {
    console.log('Fetching locations for company:', currentCompanyId.value)
    await store.fetchLocations(currentCompanyId.value)
    locations.value = store.locations
    
    if (locations.value.length > 0) {
      // Set first location as active by default
      activeLocationIndex.value = 0
      activeLocation.value = locations.value[0].letter
      await fetchMappings()
    }
    
    console.log('Fetched locations:', locations.value)
  } catch (err) {
    notification.error(
      'Load Failed',
      'Failed to load locations'
    )
    locations.value = []
  }
}

const fetchMappings = async () => {
  if (!currentCompanyId.value || !activeLocation.value) return
  
  try {
    await store.fetchMappings(currentCompanyId.value)
    
    // Transform push mappings
    pushItems.value = store.pushMappings.map(item => ({
      ...item,
      na: false,
      mapped: Boolean(item.pattern),
      lastAccessed: new Date(item.updatedAt || item.createdAt).toLocaleString()
    }))
    
    // Transform pull mappings
    pullItems.value = store.pullMappings.map(item => ({
      ...item,
      lastAccessed: new Date(item.updatedAt || item.createdAt).toLocaleString()
    }))
    
    console.log('Processed mappings:', { push: pushItems.value, pull: pullItems.value })
  } catch (err) {
    console.error('Error fetching mappings:', err)
    toast.error('Failed to load mappings')
  }
}

const selectLocation = async (index) => {
  activeLocationIndex.value = index
  activeLocation.value = locations.value[index].letter
  await fetchMappings()
}

const saveMappings = async () => {
  if (!currentCompanyId.value || !activeLocation.value) {
    notification.warning('Selection Required', 'Please select a location first')
    return
  }

  try {
    isSaving.value = true

    // Transform push mappings
    const pushMappingPromises = pushItems.value.map(item => {
      if (!item.na) {
        return store.savePushMapping(currentCompanyId.value, {
          category: item.category,
          pattern: item.pattern || '*.{pdf,xml}',
          targetPath: `/outbound/company-${currentCompanyId.value}/${item.category}/`,
          baseName: item.baseName || `${getCurrentPrefix()}-${item.category}`,
          fileType: 'push',
          headers: ['category', 'fileName', 'path']
        })
      }
      return null
    }).filter(Boolean)

    // Transform pull mappings
    const pullMappingPromises = pullItems.value.map(item => {
      return store.savePullMapping(currentCompanyId.value, {
        category: item.category,
        pattern: item.pattern || '*.{pdf,xml}',
        sourcePath: `/inbound/company-${currentCompanyId.value}/${item.category}/`,
        namePreferred: item.namePreferred || `${getCurrentPrefix()}-${item.category}`,
        fileType: 'pull',
        headers: ['category', 'fileName', 'path']
      })
    }).filter(Boolean)

    await Promise.all([...pushMappingPromises, ...pullMappingPromises])
    
    showCheckIcon.value = true
    setTimeout(() => showCheckIcon.value = false, 2000)
    notification.success('Mappings Saved', 'File mappings updated successfully')
    await fetchMappings()
  } catch (error) {
    notification.error(
      'Save Failed',
      'Failed to save mappings'
    )
  } finally {
    isSaving.value = false
  }
}

// Watch with null checks
watch(() => currentCompanyId.value, (newId) => {
  if (newId) {
    fetchLocations()
  }
}, { immediate: true })

// Add debugging watch
watch([currentCompanyId, locations], ([newCompanyId, newLocations]) => {
  console.log('Company or locations changed:', { 
    companyId: newCompanyId, 
    locationsCount: newLocations?.length 
  })
}, { immediate: true })

onMounted(async () => {
  console.log('Component mounted, company ID:', currentCompanyId.value)
  if (currentCompanyId.value) {
    await fetchLocations()
  }
})
</script>

<style scoped>
.files-tech-setup {
  padding: 1rem;
}

.location-container {
  position: relative;
}

.location-menu {
  background-color: white;
  border-color: #e5e7eb;
  margin-top: -0.5rem;
  margin-bottom: 1.5rem;
  animation: slideDown 0.2s ease-out;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.location-letter {
  font-size: 0.8rem;
}

.edit-btn:hover {
  text-decoration: underline;
}

.mapped-icon {
  color: #10b981;
}

.map-icon {
  color: #6b7280;
}

input[type="text"] {
  font-size: 0.875rem;
}

/* Additional styling as needed */
</style>
