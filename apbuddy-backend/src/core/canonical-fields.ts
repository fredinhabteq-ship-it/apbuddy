// Central map of canonical fields keyed by singular file-type literal.

export const CANONICAL_FIELDS: Record<string, string[]> = {
  purchase_order: [
    // --- Core PO Identification ---
    'purchase_order_number',    // Unique identifier for the PO
    'purchase_order_date',      // Date when the purchase order is issued/created
    'po_type',                  // Type of purchase order (Standard, Blanket, etc.)
    'revision_number',          // Version of the PO
    'creation_date_time',       // Timestamp when the PO record was created
    'created_by',               // User or employee who entered the PO

    // --- Vendor/Supplier Information ---
    'vendor_id',                // Internal identifier for the vendor (maps to erpVendorId in Prisma)
    'vendor_name',              // Name of the vendor/supplier
    'vendor_address',           // Supplier’s address (street, city, state, zip, country)
    'vendor_contact',           // Contact person at the supplier and their phone/email

    // --- Company/Buyer Information ---
    'buyer_name',               // Name of the buyer or purchasing agent
    'buyer_id',                 // ID of the buyer or purchasing agent
    'buying_company',           // Identifier for the purchasing entity (Company or Business Unit)
    'purchasing_organization',  // Purchasing Organization/Group

    // --- Amounts and Currency ---
    'total_amount',             // Total monetary value of the PO
    'currency',                 // Currency code of the PO (e.g. USD, EUR)
    'exchange_rate',            // Exchange rate if foreign currency
    'freight_shipping_charges_po', // Freight or shipping cost applied at PO header

    // --- Dates and Terms ---
    'payment_terms',            // Agreed payment terms (e.g. Net 30)
    'delivery_terms',           // Shipping terms (Incoterms, e.g. FOB, CIF)
    'last_approval_date',       // Date when the PO was last approved

    // --- Status ---
    'po_status',                // Current status of the PO (e.g. Pending Approval, Approved)

    // --- Shipping and Location ---
    'shipping_method',          // Method or carrier for shipment
    'ship_to_location',         // Delivery location for the order (header level)
    'bill_to_location',         // Address where invoices will be sent

    // --- Other Header Level Information ---
    'terms_and_conditions',     // General terms, notes or instructions for the entire order
    'user_defined_fields_po',   // Custom fields for specific business needs at PO header

    // --- Line Item Fields ---
    // (Prefix with 'line_' for flat CSVs, or handle structurally if possible)
    'line_number',              // Line item sequence number
    'item_id',                  // Code or part number of the item
    'description',              // Description of the product or service
    'quantity',                 // Quantity ordered for this line item
    'unit_price',               // Agreed price per unit
    'line_amount',              // Line total amount (Quantity × Unit Price)
    'unit_of_measure',          // Unit of measure for the quantity (e.g. Each, Box)
    'line_discount_amount',     // Discount amount applied to this line
    'line_discount_percent',    // Discount percentage for this line
    'tax_amount_line',          // Calculated tax amount for the line
    'tax_code_line',            // Tax code or category for this line
    'required_date',            // Required delivery date for this item
    'account_assignment',       // Accounting distribution (GL account)
    'cost_center',              // Department or cost center for the expense
    'line_status',              // Status of the individual line (e.g. Open, Received)
    'line_type',                // Nature of the line (Goods, Service, Charge)
    'vendor_item_number',       // Supplier’s catalog or item number
    'item_category',            // Category or commodity grouping of the item
    'project_task',             // Project code or work order associated
    'requisition_number',       // Reference to a purchase requisition
    'ship_to_location_line',    // Specific ship-to location for this line
    'contract_reference_line',  // Reference to a contract or blanket PO
    'inspection_required_line', // Flag if item requires quality inspection
    'invoice_matching_rule_line', // Two-way or three-way match
    'over_delivery_tolerance_line', // Allowed over-delivery variance
    'under_delivery_tolerance_line', // Allowed under-delivery variance
    'receiving_required_line',  // Flag if goods receipt must be recorded
    'requester_name_line',      // Name/ID of the person who requested this item
    'line_comments_notes',      // Additional instructions specific to this line
  ],
  receiving_file: [
    // Header-level
    'receipt_number',
    'receipt_date',
    'posting_date',
    'purchase_order_number',
    'vendor_id',
    'vendor_name',
    'vendor_location',
    'receiving_organization',
    'ship_to_location',
    'received_by',
    'receipt_type',
    'receipt_status',
    'packing_slip_number',
    'bill_of_lading_number',
    'carrier',
    'carrier_tracking_number',
    'header_comments',
    'header_attachments',
    // Line-item level
    'po_line_number',
    'item_code',
    'description',
    'quantity_received',
    'unit_of_measure',
    'accepted_quantity',
    'rejected_quantity',
    'rejection_reason',
    'inspection_required',
    'inspection_status',
    'serial_numbers',
    'lot_number',
    'expiration_date',
    'condition_code',
    'deliver_to',
    'storage_location',
    'unit_price',
    'line_total_amount',
    'line_status',
    'line_comments',
    'line_attachments',
  ],
  vendor_master_file: [
    // Existing Core Fields
    'vendor_id',                // Unique identifier for the vendor in the source system (maps to erpId)
    'vendor_name',              // Legal name of the vendor
    'email',                    // General email address for the vendor
    'vendor_address',           // Primary business address (can be a single string or expect parsing)
    'vendor_phone',             // Main phone number
    'vendor_tax_id',            // Tax Identification Number (e.g., EIN, TIN)
    'payment_terms_vendor',     // Standard payment terms agreed with the vendor
    'currency_vendor',          // Default currency for transactions with the vendor
    'bank_account_number',      // Primary bank account number for payments
    'bank_routing_number',      // Bank routing number (ABA, IBAN part, etc.)
    'contact_person',           // Main contact person at the vendor company

    // New Fields from vendor_master.csv
    'alternate_name_dba',       // Doing Business As name
    'entity_type',              // Legal entity type (e.g., LLC, Corp, Sole Proprietorship)
    'parent_company',           // Name of the parent company, if any
    'vendor_category_group',    // Internal categorization or grouping for the vendor
    'vendor_status_source',     // Status of the vendor as per the source system (e.g., Active, Inactive, On Hold)
    'vendor_type_classification', // Classification (e.g., Service Provider, Manufacturer, Distributor)
    'fax_number',               // Fax number
    'primary_contact_email',    // Email of the primary contact person
    'primary_contact_phone',    // Phone number of the primary contact person
    'remit_to_address',         // Specific address for sending payments
    'website_url',              // Vendor's website URL
    'alternate_payee',          // Name of an alternate payee, if applicable
    'bank_name',                // Name of the vendor's bank
    'swift_bic_code',           // SWIFT or BIC code for international payments
    'default_payment_method',   // Preferred or default payment method (e.g., ACH, Wire, Check)
    'cage_code',                // CAGE code, if applicable (for government contractors)
    'certifications_licenses',  // List or description of certifications or licenses held
    'duns_number',              // D-U-N-S Number
    'supplier_diversity_status',// Diversity status (e.g., Minority Owned, Woman Owned)
    'tax_withholding_status',   // Tax withholding status (e.g., None, Backup)
    'vat_gst_registration_number',// VAT or GST registration number
    'w9_on_file',               // Flag indicating if a W-9 form is on file (Y/N)
    'active_inactive_flag_source', // Source system's active/inactive flag (can map to vendor_status_source)
    'approval_status_source',   // Approval status from the source system
    'source_attachments_info',  // Information about attachments in the source system
    'source_change_history_info',// Information about change history in the source system
    'source_created_by',        // User who created the record in the source system
    'source_created_date',      // Date the record was created in the source system
    'goods_services_categories',// Categories of goods or services provided
    'internal_notes_comments',  // Internal notes or comments about the vendor
    'source_last_modified_by',  // User who last modified the record in the source system
    'source_last_modified_date',// Date the record was last modified in the source system
    'user_defined_fields_vendor',// Custom user-defined fields from the source system
    // Address components (if the Vendor model supports them, otherwise vendor_address is primary)
    'street_address',
    'city',
    'state_province_region',
    'postal_code_zip',
    'country',
  ],
  invoice: [
    // --- Core Invoice Identification (aligns with Document AI `invoice_id`, `invoice_date`) ---
    'invoice_id',
    'invoice_date', // Date invoice was issued by vendor
    'document_date', // Official date on the invoice document (if different from invoice_date)
    
    // --- Vendor Information (aligns with Document AI `supplier_*` fields, but we use vendor_*) ---
    'vendor_name',
    'vendor_address',
    'vendor_email',
    'vendor_phone',
    'vendor_tax_id',
    'vendor_website',
    'vendor_payment_ref',
    'vendor_iban',
    'vendor_registration',
    // 'vendor_id' below is the internal AP Buddy system vendor identifier (maps to erpVendorId in Prisma if from document)
    // 'erp_vendor_id' below is explicit for vendor ID from source system if different from vendor_tax_id
    'vendor_id', 
    'erp_vendor_id', 

    // --- Receiver/Customer Information (aligns with Document AI `receiver_*` fields) ---
    'receiver_name',
    'receiver_address', // (consider splitting to city, state, zip if needed)
    'receiver_email',
    'receiver_phone',
    'receiver_tax_id',
    'receiver_website',

    // --- Shipping Information (aligns with Document AI `ship_to_*`, `ship_from_*`, `carrier`) ---
    'ship_to_name',
    'ship_to_address',
    'ship_from_name',
    'ship_from_address',
    'delivery_date',
    'carrier',

    // --- Amounts and Currency (aligns with Document AI `total_amount`, `net_amount`, `currency`, etc.) ---
    'total_amount', // Overall total invoice amount
    'net_amount', // Amount before tax
    'total_tax_amount', // Overall tax amount for the invoice
    'vat_amount', // Specific VAT amount (can be part of total_tax_amount)
    'freight_amount',
    'amount_paid_since_last_invoice',
    'currency',
    'currency_exchange_rate',
    // 'SUBTOTAL' can be calculated or mapped if available
    // 'DISCOUNT_AMOUNT' can be calculated or mapped if available
    // 'ROUNDING_ADJUSTMENTS' can be mapped if available

    // --- Dates and Terms (aligns with Document AI `due_date`, `payment_terms`) ---
    'due_date',
    'payment_terms',
    'posting_date', // GL Date - date recorded in accounting books

    // --- Purchase Order Information (aligns with Document AI `purchase_order`) ---
    'purchase_order',
    // 'REFERENCE_NUMBER' can be mapped if available (e.g. to a generic ref field)

    // --- Payment Status and Details (often populated post-ingestion or from payment systems) ---
    'payment_date',             // Date the invoice was paid (maps to datePaid in Prisma)
    'invoice_payment_status',   // Status of the payment for this invoice (e.g., Paid, Partially Paid, Unpaid)
    'payment_method_used',      // Method used for payment (e.g., ACH, Check, Card)
    'payment_reference',        // Reference number for the payment transaction
    'status',                   // Overall processing status of the invoice within the system (e.g., Pending Approval, Approved, Paid)

    // --- Other Document Level Fields ---
    'invoice_type', // e.g., standard, credit memo
    'document_type', // Classification in ERP
    'batch_number', // Voucher or batch identifier
    'company_code', // Business unit/company identifier
    'memo', // Free-text description

    // --- Line Item Fields (aligns with Document AI `line_item/*` fields, prefix with `line_item/`) ---
    // These are typically repeated for each line item.
    'line_item/description',
    'line_item/amount', // Total amount for the line item (Quantity * Unit Price)
    'line_item/quantity',
    'line_item/unit_price',
    'line_item/product_code',
    'line_item/unit', // Unit of measure
    'line_item/purchase_order', // Line item specific PO
    // The following are common but not explicitly in the short list, good to keep if used
    'line_item/number',
    'line_item/tax_amount',
    'line_item/discount_amount',
    'line_item/gl_account',
    'line_item/cost_center',
  ],
  invoice_export: [
    'invoice_id',
    'export_date',
    'status',
  ],
  invoice_approved_export: [
    'invoice_id',
    'approval_date',
  ],
  vendor_update_export: [
    'vendor_id',
    'update_type',
    'date',
  ],
  payment_check_export: [
    'check_number',
    'vendor_id',
    'amount',
    'pay_date',
  ],
  payment_ach_export: [
    'ach_id',
    'vendor_id',
    'amount',
    'pay_date',
    'bank_account',
  ],
};

export type CanonicalFieldMap = typeof CANONICAL_FIELDS;
