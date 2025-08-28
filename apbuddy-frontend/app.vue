<template>
  <div id="app">
    <!-- <NuxtRouteAnnouncer /> -->
    <!-- <NuxtWelcome /> -->
    <!-- You can add layouts, headers, footers etc. around NuxtPage -->
    <UApp>
      <!-- Routes will be rendered here -->
      <NuxtPage />
      <Toast />
    </UApp> 
  </div>
</template>

<script setup lang="ts">
// You can add any application-wide logic here if needed
import { useAuthStore } from './stores/auth'
import { onMounted } from 'vue'
import Toast from './components/Toast.vue'

const auth = useAuthStore()
const colorMode = 'light'

// Restore auth state when app mounts
onMounted(() => {
  auth.restore()
})
</script>

<style>
/* Global styles */
body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
}

/* Custom button styling */
.btn {
  background-color: black;
  color: white;
  padding: 0.5rem 1rem;
  border-radius: 0.25rem;
  font-size: 0.875rem;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn:hover {
  opacity: 0.9;
}

/* Consistent font and spacing throughout the app */
h1, h2, h3, h4 {
  font-weight: 600;
  margin-bottom: 1rem;
}

/* Standard table styling */
table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
}

th {
  font-weight: 500;
  text-align: left;
  padding: 0.75rem 1rem;
  background-color: #F3F3F3;
  color: rgba(0, 0, 0, 0.762);
  font-size: 0.875rem;
}

td {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #e5e7eb;
  font-size: 0.875rem;
}

/* Focus and accessibility */
:focus {
  outline: 2px solid rgba(0, 0, 0, 0.2);
  outline-offset: 2px;
}
</style>