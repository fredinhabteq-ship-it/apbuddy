import { useApi } from '../composables/useApi'

export interface Location {
  id?: number
  letter: string
  name: string
}

export interface PushMapping {
  category: string
  baseName: string
  fileMapping: string
  lastAccessed?: string
  mapped?: boolean
}

export interface PullMapping {
  category: string
  namePreferred: string
  fileMapping: string
  lastAccessed?: string
}

export const useFileConfig = () => {
  const $fetch = useApi()

  const getLocations = (companyId: number) => 
    $fetch(`/file-config/${companyId}/locations`)

  const createLocation = (companyId: number, location: Location) =>
    $fetch(`/file-config/${companyId}/locations`, {
      method: 'POST',
      body: location
    })

  const updateLocation = (companyId: number, locationId: number, location: Location) =>
    $fetch(`/file-config/${companyId}/locations/${locationId}`, {
      method: 'PUT',
      body: location
    })

  const deleteLocation = (companyId: number, locationId: number) =>
    $fetch(`/file-config/${companyId}/locations/${locationId}`, {
      method: 'DELETE'
    })

  const getPushMappings = (companyId: number, location: string) =>
    $fetch(`/file-config/${companyId}/push-mappings?location=${location}`)

  const savePushMappings = (companyId: number, data: { location: string, items: PushMapping[] }) =>
    $fetch(`/file-config/${companyId}/push-mappings`, {
      method: 'POST',
      body: data
    })

  const getPullMappings = (companyId: number, location: string) =>
    $fetch(`/file-config/${companyId}/pull-mappings?location=${location}`)

  const savePullMappings = (companyId: number, data: { location: string, items: PullMapping[] }) =>
    $fetch(`/file-config/${companyId}/pull-mappings`, {
      method: 'POST',
      body: data
    })

  return {
    getLocations,
    createLocation,
    updateLocation,
    deleteLocation,
    getPushMappings,
    savePushMappings,
    getPullMappings,
    savePullMappings
  }
}
