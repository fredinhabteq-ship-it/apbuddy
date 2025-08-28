import { defineStore } from 'pinia'
import { jwtDecode } from 'jwt-decode'
import { useApi } from '@/composables/useApi'
import { UserRole } from '@/types/enums'
import { parseCookies } from '@/utils/cookies'
import type { JWTPayload } from '@/types/auth'
import type { LoginResponse } from '@/types/auth'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as any,
    token: null as string | null,
    selectedCompanyId: null as number | null,
    userId: null as number | null,
  }),
  actions: {
    async login(email: string, password: string) {
      try {
        const $fetch = useApi()
        const response = await $fetch<LoginResponse>('/users/sign-in', {
          method: 'POST',
          body: { email, password }
        })

        // Store token from response
        if (response.token) {
          this.token = response.token;
          
          // Decode token and store user ID
          const decoded = jwtDecode<JWTPayload>(response.token);
          this.userId = decoded.sub;
        }

        // Fetch user details with token
        await this.fetchUser();

        // Redirect based on role
        if (this.user?.companies?.[0]?.role) {
          const userRole = this.user.companies[0].role;
          console.log('Redirecting user with role:', userRole);
          
          if (userRole === UserRole.APStaff) {
            await navigateTo('/staff-dashboard');
          } else if (userRole === UserRole.Supervisor) {
            await navigateTo('/dashboard');
          } else if (userRole === UserRole.Approver) {
            await navigateTo('/approver-dashboard');
          }
        } else {
          throw new Error('Invalid user role configuration');
        }
      } catch (err) {
        console.error('Login error:', err);
        throw err;
      }
    },

    async fetchUser() {
      try {
        if (!this.userId) {
          const cookies = parseCookies(document.cookie);
          const token = cookies['auth_token'];
          if (token) {
            const decoded = jwtDecode<JWTPayload>(token);
            this.userId = decoded.sub;
          }
        }

        if (!this.userId) {
          throw new Error('No user ID available');
        }

        const $fetch = useApi();
        const userData = await $fetch(`/users/${this.userId}`);
        console.log('User data:', userData);
        
        if (!userData) {
          throw new Error('Failed to fetch user data');
        }
        
        this.user = userData;
        return userData;
      } catch (err) {
        console.error('Failed to fetch user:', err);
        this.user = null;
        throw err;
      }
    },

    logout() {
      this.user = null;
      this.token = null;
      document.cookie = 'auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      // Optionally, you can call a backend endpoint to clear the cookie
    },

    restore() {
      // Fetch user details to restore session
      this.fetchUser();
    },

    setSelectedCompany(companyId: number) {
      this.selectedCompanyId = companyId
      // Store in cookie for persistence
      document.cookie = `company_id=${companyId};path=/`
    },

    initialize() {
      const cookies = document.cookie.split(';')
      const companyIdCookie = cookies.find(c => c.trim().startsWith('company_id='))
      if (companyIdCookie) {
        this.selectedCompanyId = parseInt(companyIdCookie.split('=')[1])
      }
    }
  },
  getters: {
    userRole: (state) => state.user?.role || null,
    isAuthenticated: (state) => !!state.user,
  },
});
