import { defineNuxtRouteMiddleware, navigateTo, useCookie } from "nuxt/app"
import { useAuthStore } from '../stores/auth'
import { UserRole } from '../types/enums'

export default defineNuxtRouteMiddleware(async (to, from) => {
  const authCookie = useCookie('auth_token')
  const auth = useAuthStore()
  
  // Handle non-authenticated users
  if (!authCookie.value && to.path !== '/auth/login') {
    return navigateTo('/auth/login')
  }

  // Ensure user data is loaded
  if (authCookie.value && !auth.user) {
    try {
      await auth.fetchUser()
    } catch (error) {
      console.error('Failed to fetch user data:', error)
      return navigateTo('/auth/login')
    }
  }

  // Role-based routing
  if (auth.user) {
    const isStaffRoute = to.path.startsWith('/staff-dashboard')
    const isAdminRoute = to.path.startsWith('/dashboard')
    const isApproverRoute = to.path.startsWith('/approver-dashboard')

    if (auth.user.role === UserRole.APStaff) {
      if (isAdminRoute || isApproverRoute) {
        return navigateTo('/staff-dashboard')
      }
    } else if (auth.user.role === UserRole.Supervisor) {
      if (isStaffRoute || isApproverRoute) {
        return navigateTo('/dashboard')
      }
    } else if (auth.user.role === UserRole.Approver) {
      if (isStaffRoute || isAdminRoute) {
        return navigateTo('/approver-dashboard')
      }
    } else  {
        return navigateTo('/approver-dashboard')
    }
  }
})
