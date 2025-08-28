<template>
    <div class="invoice-detail-container">
      <!-- Header navigation -->
      <div class="header-nav flex items-center mb-6">
        <button class="back-button mr-2">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
          </svg>
        </button>
        <div class="breadcrumb text-gray-500">
          Invoice Review / {{ invoice.clientName }}
        </div>
        <div class="ml-auto">
          <button class="escalate-btn bg-black text-white px-4 py-2 rounded">
            Escalate
          </button>
        </div>
      </div>
  
      <!-- Invoice document -->
      <div class="invoice-document bg-white border rounded p-8 mb-6">
        <!-- Top section -->
        <div class="flex justify-between mb-8">
          <div class="company-logo">
            <div class="logo-placeholder text-2xl font-bold">
              <span class="text-gray-800">B</span>CKS
              <div class="text-sm">DESIGN</div>
              <div class="text-xs">STUDIO</div>
            </div>
          </div>
          <div class="invoice-header text-right">
            <div class="text-2xl font-bold mb-2">INVOICE</div>
            <div class="text-sm">
              <div>BLOCKS DESIGN STUDIO</div>
              <div>REG: 12000012000</div>
              <div>hi@blocksdesign.co | +64 123 1234 123</div>
            </div>
          </div>
        </div>
  
        <!-- Client and invoice info -->
        <div class="flex justify-between mb-8">
          <div class="invoice-details">
            <div class="mb-1"><span class="text-gray-500">INVOICE NUMBER:</span> {{ invoice.number }}</div>
            <div class="mb-1"><span class="text-gray-500">INVOICE DATE:</span> {{ invoice.date }}</div>
            <div><span class="text-gray-500">DUE:</span> {{ invoice.dueDate }}</div>
          </div>
          <div class="client-details text-right">
            <div class="font-medium text-lg">{{ invoice.clientName }}</div>
          </div>
        </div>
  
        <!-- Invoice items table -->
        <table class="w-full mb-8">
          <thead>
            <tr class="border-b text-left text-sm text-gray-500">
              <th class="pb-2 font-medium">Description</th>
              <th class="pb-2 font-medium text-center">Qty</th>
              <th class="pb-2 font-medium text-right">Price</th>
              <th class="pb-2 font-medium text-right">GST</th>
              <th class="pb-2 font-medium text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in invoice.items" :key="index" class="border-b">
              <td class="py-4">{{ item.description }}</td>
              <td class="py-4 text-center">{{ item.quantity }}</td>
              <td class="py-4 text-right">{{ formatCurrency(item.price) }}</td>
              <td class="py-4 text-right">{{ formatCurrency(item.gst) }}</td>
              <td class="py-4 text-right">{{ formatCurrency(item.amount) }}</td>
            </tr>
          </tbody>
        </table>
  
        <!-- Invoice totals -->
        <div class="flex justify-end mb-8">
          <div class="w-64">
            <div class="flex justify-between py-2 text-sm">
              <div>Sub total (excl. GST)</div>
              <div>{{ formatCurrency(invoice.subtotal) }}</div>
            </div>
            <div class="flex justify-between py-2 text-sm border-b">
              <div>Total GST:</div>
              <div>{{ formatCurrency(invoice.totalGst) }}</div>
            </div>
            <div class="flex justify-between py-2 text-sm border-b">
              <div>Credit card fee (if using):</div>
              <div>{{ formatCurrency(invoice.cardFee) }}</div>
            </div>
            <div class="flex justify-between py-3 font-medium">
              <div>Amount due on {{ invoice.dueDate }}:</div>
              <div>{{ formatCurrency(invoice.totalAmount) }} {{ invoice.currency }}</div>
            </div>
          </div>
        </div>
  
        <!-- Payment instructions -->
        <div class="payment-instructions mt-10 pt-6 border-t">
          <div class="font-medium mb-4">PAYMENT INSTRUCTIONS</div>
          
          <div class="flex">
            <div class="w-1/2">
              <div class="mb-1">Blocks design studio</div>
              <div class="mb-1">Bank name: ABC Bank limited</div>
              <div class="mb-1">SWIFT/IBAN: NZ0001200012</div>
              <div class="mb-1">Account number: 12-3234-1234567-12</div>
              <div class="mb-1">Please use as <span class="font-medium">{{ invoice.number }}</span> as a reference number</div>
              <div class="mt-4 text-sm text-gray-500">
                For any questions please contact us at hi@blocksdesign.co
              </div>
            </div>
            
            <div class="w-1/2 text-right">
              <div class="mb-1">Pay online</div>
              <div class="mb-2">
                <a href="https://pay.stripe.com/" class="text-blue-600 hover:underline">https://pay.stripe.com/</a>
              </div>
              <div class="qr-code flex justify-end">
                <div class="w-24 h-24 border flex items-center justify-center">
                  <span class="text-xs text-gray-400">QR Code</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Duplicate invoice document (shown for demonstration - in a real app you'd likely just show one) -->
      <div class="invoice-document bg-white border rounded p-8">
        <!-- Top section -->
        <div class="flex justify-between mb-8">
          <div class="company-logo">
            <div class="logo-placeholder text-2xl font-bold">
              <span class="text-gray-800">B</span>CKS
              <div class="text-sm">DESIGN</div>
              <div class="text-xs">STUDIO</div>
            </div>
          </div>
          <div class="invoice-header text-right">
            <div class="text-2xl font-bold mb-2">INVOICE</div>
            <div class="text-sm">
              <div>BLOCKS DESIGN STUDIO</div>
              <div>REG: 12000012000</div>
              <div>hi@blocksdesign.co | +64 123 1234 123</div>
            </div>
          </div>
        </div>
  
        <!-- Client and invoice info -->
        <div class="flex justify-between mb-8">
          <div class="invoice-details">
            <div class="mb-1"><span class="text-gray-500">INVOICE NUMBER:</span> {{ invoice.number }}</div>
            <div class="mb-1"><span class="text-gray-500">INVOICE DATE:</span> {{ invoice.date }}</div>
            <div><span class="text-gray-500">DUE:</span> {{ invoice.dueDate }}</div>
          </div>
          <div class="client-details text-right">
            <div class="font-medium text-lg">{{ invoice.clientName }}</div>
          </div>
        </div>
  
        <!-- Invoice items table - truncated for brevity -->
        <table class="w-full mb-8">
          <thead>
            <tr class="border-b text-left text-sm text-gray-500">
              <th class="pb-2 font-medium">Description</th>
              <th class="pb-2 font-medium text-center">Qty</th>
              <th class="pb-2 font-medium text-right">Price</th>
              <th class="pb-2 font-medium text-right">GST</th>
              <th class="pb-2 font-medium text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in invoice.items.slice(0, 3)" :key="index" class="border-b">
              <td class="py-4">{{ item.description }}</td>
              <td class="py-4 text-center">{{ item.quantity }}</td>
              <td class="py-4 text-right">{{ formatCurrency(item.price) }}</td>
              <td class="py-4 text-right">{{ formatCurrency(item.gst) }}</td>
              <td class="py-4 text-right">{{ formatCurrency(item.amount) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </template>
  
  <script>
  export default {
    name: 'InvoiceDetail',
    data() {
      return {
        invoice: {
          clientName: 'ACME CO.',
          number: 'INV-0002',
          date: '02 Jan 2023',
          dueDate: '20 Jan 2023',
          items: [
            {
              description: 'Brand Design',
              quantity: 1,
              price: 2000.00,
              gst: 0.00,
              amount: 2000.00
            },
            {
              description: 'Website design',
              quantity: 1,
              price: 2000.00,
              gst: 0.00,
              amount: 2000.00
            },
            {
              description: 'Website development',
              quantity: 1,
              price: 2000.00,
              gst: 0.00,
              amount: 2000.00
            }
          ],
          subtotal: 6000.00,
          totalGst: 0.00,
          cardFee: 92.00,
          totalAmount: 6000.00,
          currency: 'NZD'
        }
      }
    },
    methods: {
      formatCurrency(amount) {
        return amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      },
      goBack() {
        // In a real app, you would implement navigation here
        // For example: this.$router.push('/invoice-review')
      }
    }
  }
  </script>
  