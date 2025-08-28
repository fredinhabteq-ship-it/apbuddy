<template>
  <div class="max-w-6xl mx-auto p-6">
    <div class="flex justify-between items-center mb-8">
      <h1 class="text-2xl font-semibold">New Vendor Policies</h1>
      <div class="flex space-x-4">
        <button class="px-4 py-2 border border-gray-300 rounded flex items-center">
          <span class="mr-2">← Previous</span>
        </button>
        <button class="px-4 py-2 bg-black text-white rounded flex items-center">
          <span class="mr-2">Next Step</span>
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clip-rule="evenodd" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Vendor List -->
    <div class="space-y-2">
      <div v-for="(vendor, index) in vendors" :key="index" class="relative">
        <!-- Vendor Header (Collapsed View) -->
        <div v-if="!vendor.expanded" class="flex items-center justify-between bg-gray-100 p-4 rounded">
          <div class="flex items-center">
            <div class="w-5 h-5 rounded-full bg-gray-700 flex items-center justify-center mr-3">
              <svg v-if="vendor.selected" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-white" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
              </svg>
            </div>
            <span class="font-medium">{{ vendor.label }}</span>
            <span class="mx-2">•</span>
            <span class="text-gray-600">{{ vendor.name }}</span>
          </div>
          <div class="flex items-center">
            <button @click="editVendor(vendor)" class="text-gray-600 hover:text-gray-900">Edit</button>
          </div>
        </div>

        <!-- Vendor Expanded View -->
        <div v-else class="border border-gray-200 rounded mb-6">
          <!-- Vendor Header -->
          <div class="flex items-center bg-gray-100 p-4 rounded-t">
            <div class="w-5 h-5 rounded-full bg-gray-700 flex items-center justify-center mr-3">
              <svg v-if="vendor.selected" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-white" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
              </svg>
            </div>
            <span class="font-medium">{{ vendor.label }}</span>
            <span class="mx-2">•</span>
            <span class="text-gray-600">{{ vendor.name }}</span>
          </div>

          <!-- Payment Terms Section -->
          <div class="p-6 border-b border-gray-200">
            <div class="mb-4">
              <h3 class="font-medium text-gray-900">Payment Term</h3>
              <p class="text-sm text-gray-600 mb-4">Please specify the payment terms you wish to offer to your vendors.</p>
              
              <div class="space-y-3">
                <div v-for="(term, termIndex) in paymentTerms" :key="termIndex" 
                     class="flex items-center justify-between px-4 py-3 bg-gray-50 rounded">
                  <span class="font-medium">{{ term.code }}</span>
                  
                  <div class="flex items-center space-x-8">
                    <span class="text-gray-600">{{ term.description }}</span>
                    
                    <div class="relative inline-block w-12 h-6 transition duration-200 ease-in-out rounded-full cursor-pointer"
                         @click="toggleTerm(vendor, term)">
                      <input type="checkbox" :checked="isTermSelected(vendor, term)" class="opacity-0 w-0 h-0" />
                      <span :class="[
                        'absolute cursor-pointer top-0 left-0 right-0 bottom-0 rounded-full transition-all duration-300',
                        isTermSelected(vendor, term) ? 'bg-gray-700' : 'bg-gray-300'
                      ]"></span>
                      <span :class="[
                        'absolute h-4 w-4 left-1 bottom-1 bg-white rounded-full transition-all duration-300',
                        isTermSelected(vendor, term) ? 'transform translate-x-6' : ''
                      ]"></span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Onboarding Preferences Section -->
          <div class="p-6 border-b border-gray-200">
            <h3 class="font-medium text-gray-900 mb-4">Onboarding Preferences</h3>
            <div class="space-y-4">
              <div class="flex items-center justify-between">
                <div>
                  <label class="font-medium">Required Documents</label>
                  <p class="text-sm text-gray-600">Select documents required during vendor onboarding</p>
                </div>
                <div class="space-x-4">
                  <label class="inline-flex items-center">
                    <input type="checkbox" v-model="vendor.requiredDocs.w9" class="form-checkbox">
                    <span class="ml-2">W-9</span>
                  </label>
                  <label class="inline-flex items-center">
                    <input type="checkbox" v-model="vendor.requiredDocs.insurance" class="form-checkbox">
                    <span class="ml-2">Insurance Certificate</span>
                  </label>
                  <label class="inline-flex items-center">
                    <input type="checkbox" v-model="vendor.requiredDocs.taxForm" class="form-checkbox">
                    <span class="ml-2">Tax Forms</span>
                  </label>
                </div>
              </div>

              <div class="flex items-center justify-between">
                <div>
                  <label class="font-medium">HR File Integration</label>
                  <p class="text-sm text-gray-600">Enable HR system integration for employee vendors</p>
                </div>
                <div class="relative inline-block w-12 h-6">
                  <input type="checkbox" v-model="vendor.hrIntegration" class="sr-only peer">
                  <div class="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-gray-700"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Payment Account Section -->
          <div class="p-6">
            <div class="flex justify-between items-center mb-4">
              <h3 class="font-medium text-gray-900">Payment Account</h3>
              
              <div class="relative inline-block w-12 h-6 transition duration-200 ease-in-out rounded-full cursor-pointer"
                   @click="vendor.achPayments = !vendor.achPayments">
                <input type="checkbox" :checked="vendor.achPayments" class="opacity-0 w-0 h-0" />
                <span :class="[
                  'absolute cursor-pointer top-0 left-0 right-0 bottom-0 rounded-full transition-all duration-300',
                  vendor.achPayments ? 'bg-gray-700' : 'bg-gray-300'
                ]"></span>
                <span :class="[
                  'absolute h-4 w-4 left-1 bottom-1 bg-white rounded-full transition-all duration-300',
                  vendor.achPayments ? 'transform translate-x-6' : ''
                ]"></span>
              </div>
            </div>
            <div class="flex items-center">
              <span>Encourage clients to onboard and register to receive</span>
              <span class="font-medium mx-1">ACH payments</span>
              <span>from you?</span>
            </div>
          </div>

          <!-- Save Button -->
          <div class="flex justify-end p-4 bg-gray-50 rounded-b">
            <button @click="saveAndNext" class="px-4 py-2 bg-gray-800 text-white rounded flex items-center">
              <span class="mr-2">Save & Next</span>
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M16.707 9.293a1 1 0 010 1.414l-7 7a1 1 0 01-1.414 0l-7-7A1 1 0 012.707 9.293L9 15.586V3a1 1 0 012 0v12.586l6.293-6.293a1 1 0 011.414 0z" clip-rule="evenodd" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'VendorPolicies',
  data() {
    return {
      vendors: [
        { 
          id: 1, 
          label: 'A', 
          name: 'Ikea NY', 
          selected: true, 
          expanded: true,
          terms: ['N30', '2N10'],
          achPayments: true,
          hrIntegration: false,
          requiredDocs: {
            w9: true,
            insurance: true,
            taxForm: false
          }
        },
        { 
          id: 2, 
          label: 'B', 
          name: 'Ikea DC', 
          selected: false, 
          expanded: false,
          terms: [],
          achPayments: false
        },
        { 
          id: 3, 
          label: 'C', 
          name: 'Ikea FL', 
          selected: false, 
          expanded: false,
          terms: [],
          achPayments: false
        },
        { 
          id: 4, 
          label: 'D', 
          name: 'Ikea IL', 
          selected: false, 
          expanded: false,
          terms: [],
          achPayments: false
        }
      ],
      paymentTerms: [
        { 
          code: 'N30', 
          description: 'Payment for standard invoices is due within 30 days.',
        },
        { 
          code: '2N10', 
          description: 'A 2% discount is available for payments made within 10 days.',
        },
        { 
          code: '1N20', 
          description: 'A 1% discount applies for payments made within 20 days.',
        }
      ]
    }
  },
  methods: {
    editVendor(vendor) {
      // Reset all vendors to collapsed state
      this.vendors.forEach(v => v.expanded = false);
      // Expand the selected vendor
      vendor.expanded = true;
    },
    toggleTerm(vendor, term) {
      const termIndex = vendor.terms.indexOf(term.code);
      if (termIndex > -1) {
        vendor.terms.splice(termIndex, 1);
      } else {
        vendor.terms.push(term.code);
      }
    },
    isTermSelected(vendor, term) {
      return vendor.terms.includes(term.code);
    },
    saveAndNext() {
      // Find current expanded vendor
      const currentExpandedIndex = this.vendors.findIndex(v => v.expanded);
      if (currentExpandedIndex > -1) {
        // Collapse current vendor
        this.vendors[currentExpandedIndex].expanded = false;
        
        // If there's a next vendor, expand it
        if (currentExpandedIndex < this.vendors.length - 1) {
          this.vendors[currentExpandedIndex + 1].expanded = true;
        }
      }
    }
  }
}
</script>