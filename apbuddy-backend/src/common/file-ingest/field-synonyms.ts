/**
 * Maps lowercase canonical field names to an array of lowercase synonym strings.
 * This is used by strategies to robustly find fields in records, especially if
 * upstream mapping wasn't perfect or if direct headers are encountered.
 */
export const FIELD_SYNONYMS: Record<string, string[]> = {
  // Canonical field 'vendor_status' and all relevant synonyms for ERP/SaaS vendor exports
  vendor_status: [
    'vendor status',
    'status',
    'supplier status',
    'active/inactive flag',
    'is_active',
    'approval status',
    'vendor_state',
    'active flag',
    // expand here if new real-world variants found
  ],
  // Vendor Master Canonical Fields and their Synonyms
  vendor_id: [
    'vendor id',
    'vendorid',
    'supplier id',
    'supplierid',
    'vendor #',
    'vendor_no',
    'supplier_no',
    'erp_vendor_id',
    'erp vendor id',
  ],
  vendor_name: [
    'vendor name',
    'supplier name',
    'suppliername',
    'vendor legal name',
    'company name',
    'dba name',
  ],
  email: ['email address', 'emailaddress', 'e-mail', 'vendor email'],
  vendor_address: [
    'vendor address',
    'primary address',
    'address line 1',
    'full address',
    'supplier address',
  ],
  vendor_phone: [
    'phone number',
    'vendor phone',
    'main phone',
    'supplier phone',
  ],
  vendor_tax_id: [
    'tax identification number (tin)',
    'tin',
    'tax id',
    'ein',
    'federal id',
    'vat id',
    'gst id',
  ],
  payment_terms_vendor: ['payment terms', 'terms', 'vendor payment terms'],
  currency_vendor: [
    'default currency',
    'currency',
    'trans currency',
    'vendor currency',
  ],
  bank_account_number: ['bank account number', 'account number', 'bank acct #'],
  bank_routing_number: [
    'bank routing/iban',
    'routing number',
    'iban',
    'bank transit number',
    'sort code',
  ],
  contact_person: [
    'primary contact name',
    'contact name',
    'main contact',
    'attn',
  ],
  alternate_name_dba: ['alternate name (dba)', 'dba', 'doing business as'],
  entity_type: ['entity type', 'legal entity type', 'company type'],
  parent_company: ['parent company', 'holding company'],
  vendor_category_group: [
    'vendor category / group',
    'vendor group',
    'supplier category',
  ],
  vendor_status_source: ['vendor status', 'supplier status', 'status'],
  vendor_type_classification: [
    'vendor type / classification',
    'vendor type',
    'supplier type',
  ],
  fax_number: ['fax number', 'fax'],
  primary_contact_email: ['primary contact email', 'contact email'],
  primary_contact_phone: ['primary contact phone', 'contact phone'],
  remit_to_address: ['remit-to address', 'remit address', 'payment address'],
  website_url: ['website url', 'web address', 'url', 'vendor website'],
  alternate_payee: ['alternate payee'],
  bank_name: ['bank name', 'financial institution'],
  swift_bic_code: ['swift/bic code', 'swift code', 'bic code'],
  default_payment_method: [
    'payment method',
    'default payment method',
    'preferred payment method',
  ],
  cage_code: ['cage code'],
  certifications_licenses: [
    'certifications/licenses',
    'licenses',
    'certifications',
  ],
  duns_number: ['d-u-n-s number', 'duns', 'd&b number'],
  supplier_diversity_status: ['supplier diversity status', 'diversity status'],
  tax_withholding_status: ['tax withholding status'],
  vat_gst_registration_number: [
    'vat/gst registration number',
    'vat number',
    'gst number',
  ],
  w9_on_file: ['w-9 on file', 'w9 status'],
  active_inactive_flag_source: ['active/inactive flag', 'is_active'], // maps to vendor_status_source potentially
  approval_status_source: ['approval status'], // maps to internal status or a separate source status field
  source_attachments_info: ['attachments'],
  source_change_history_info: ['change history'],
  source_created_by: ['created by'],
  source_created_date: ['created date', 'creation date'],
  goods_services_categories: [
    'goods/services categories',
    'service categories',
    'product categories',
  ],
  internal_notes_comments: ['internal notes/comments', 'notes', 'comments'],
  source_last_modified_by: ['last modified by'],
  source_last_modified_date: ['last modified date', 'update date'],
  user_defined_fields_vendor: ['user-defined fields', 'custom fields'],

  // Address components (if used by Vendor model)
  street_address: ['street', 'address1', 'address line1'],
  city: ['city', 'town'],
  state_province_region: ['state', 'province', 'region', 'county'],
  postal_code_zip: ['postal code', 'zip code', 'zip', 'postcode'],
  country: ['country', 'country code'],

  // Synonyms for fields used in other strategies (example)
  purchase_order_number: ['po number', 'po #', 'purchase order id'],
  description: [
    'item description',
    'product description',
    'service description',
  ],
  quantity: ['qty', 'order quantity', 'quantity ordered'],
  unit_price: ['price per unit', 'item price', 'rate'],
  line_amount: ['total line amount', 'extended price', 'line total'],
  item_id: ['item code', 'item_code'],
};

export default FIELD_SYNONYMS;
