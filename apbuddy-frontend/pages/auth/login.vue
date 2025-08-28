<script setup lang="ts">
import { useAuthStore } from '@/stores/auth'
import { ref } from 'vue'
import { useToast } from '#imports'

const email = ref('')
const password = ref('')
const isLoading = ref(false)
const rememberMe = ref(false)
const showPassword = ref(false)
const auth = useAuthStore()
const toast = useToast()

const login = async () => {
  try {
    isLoading.value = true
    await auth.login(email.value, password.value)
    toast.add({
      title: 'Welcome back!',
      description: 'Successfully logged in',
      color: 'success',
      icon: 'i-lucide-check-circle',
    })
  } catch (err: any) {
    console.error('Login failed:', err)
    toast.add({
      title: 'Authentication Error',
      description: err.message || 'Login failed',
      color: 'error',
      icon: 'i-lucide-alert-circle',
    })
  } finally {
    isLoading.value = false
  }
}

const togglePasswordVisibility = () => {
  showPassword.value = !showPassword.value
}
</script>

<template>
  <div class="min-h-screen bg-gray-50 flex flex-col justify-center">
    <div class="sm:mx-auto sm:w-full sm:max-w-md">
      <!-- Company Logo -->
      <div class="flex items-center justify-center h-16 w-16 rounded-full bg-primary-600 mx-auto mb-4">
        <span class="text-white text-2xl font-bold">Ap</span>
      </div>
      <h2 class="text-center text-2xl font-bold tracking-tight text-gray-900">
        Apbuddy
      </h2>
      <p class="mt-2 text-center text-sm text-gray-600">
        Login to manage your vendors and approvals
      </p>
    </div>

    <div class="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
      <div class="bg-white py-8 px-6 shadow rounded-lg sm:px-10">
        <form @submit.prevent="login" class="space-y-6">
          <div>
            <label for="email" class="block text-sm font-medium text-gray-700">
              Email address
            </label>
            <div class="mt-1">
              <div class="relative rounded-md shadow-sm">
                <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span class="text-gray-500 sm:text-sm">
                    <i class="i-lucide-mail text-lg"></i>
                  </span>
                </div>
                <input
                  v-model="email"
                  id="email"
                  name="email"
                  type="email"
                  autocomplete="email"
                  required
                  :disabled="isLoading"
                  class="focus:ring-primary-500 focus:border-primary-500 block w-full pl-10 sm:text-sm border-gray-300 rounded-md"
                  placeholder="your@email.com"
                />
              </div>
            </div>
          </div>

          <div>
            <label for="password" class="block text-sm font-medium text-gray-700">
              Password
            </label>
            <div class="mt-1">
              <div class="relative rounded-md shadow-sm">
                <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span class="text-gray-500 sm:text-sm">
                    <i class="i-lucide-lock text-lg"></i>
                  </span>
                </div>
                <input
                  v-model="password"
                  id="password"
                  name="password"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="current-password"
                  required
                  :disabled="isLoading"
                  class="focus:ring-primary-500 focus:border-primary-500 block w-full pl-10 pr-10 sm:text-sm border-gray-300 rounded-md"
                  placeholder="••••••••"
                />
                <div class="absolute inset-y-0 right-0 pr-3 flex items-center">
                  <button
                    type="button"
                    @click="togglePasswordVisibility"
                    class="text-gray-400 hover:text-gray-500 focus:outline-none"
                  >
                    <i :class="showPassword ? 'i-lucide-eye-off text-lg' : 'i-lucide-eye text-lg'"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="flex items-center justify-between">
            <div class="flex items-center">
              <input
                v-model="rememberMe"
                id="remember-me"
                name="remember-me"
                type="checkbox"
                class="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
              />
              <label for="remember-me" class="ml-2 block text-sm text-gray-700">
                Remember me
              </label>
            </div>

            <div class="text-sm">
              <a href="#" class="font-medium text-primary-600 hover:text-primary-500">
                Forgot your password?
              </a>
            </div>
          </div>

          <div>
            <button
              type="submit"
              :disabled="isLoading"
              class="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition duration-150 ease-in-out"
            >
              <span v-if="isLoading" class="mr-2">
                <i class="i-lucide-loader-2 animate-spin text-lg"></i>
              </span>
              {{ isLoading ? 'Logging in...' : 'Sign in' }}
            </button>
          </div>
        </form>

        <div class="mt-6">
          <div class="relative">
            <div class="absolute inset-0 flex items-center">
              <div class="w-full border-t border-gray-300"></div>
            </div>
            <div class="relative flex justify-center text-sm">
              <span class="px-2 bg-white text-gray-500">
                Need help?
              </span>
            </div>
          </div>

          <div class="mt-6 grid grid-cols-1 gap-3">
            <a
              href="#"
              class="w-full inline-flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
            >
              <i class="i-lucide-help-circle text-lg mr-2"></i>
              Contact support
            </a>
          </div>
        </div>
      </div>
    </div>

    <div class="mt-8 text-center">
      <p class="text-xs text-gray-500">
        © 2025 Apbuddy. All rights reserved.
      </p>
    </div>
  </div>
</template>

<style scoped>
/* You may need to define primary colors in your Tailwind config */
/* For example, in tailwind.config.js:
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
        }
      }
    }
  }
*/
</style>