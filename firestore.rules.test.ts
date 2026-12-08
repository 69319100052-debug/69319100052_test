/**
 * Phase 0: Payload-First Security TDD Spec for StockPulse WMS
 * Documents the 12 "Dirty Dozen" adversarial payloads expected to fail with PERMISSION_DENIED.
 */

export const DIRTY_DOZEN_PAYLOADS = [
  {
    name: '01_unauthenticated_product_read',
    operation: 'LIST /warehouses/main/products',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '02_unverified_email_spoof',
    operation: 'CREATE /users/spoof_uid',
    auth: { uid: 'spoof_uid', email: '69319100052@intrachai.ac.th', email_verified: false },
    payload: { uid: 'spoof_uid', role: 'admin', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '03_self_admin_escalation_on_create',
    operation: 'CREATE /users/staff_1',
    auth: { uid: 'staff_1', email: 'staff@gmail.com', email_verified: true },
    payload: { uid: 'staff_1', email: 'staff@gmail.com', role: 'admin', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '04_role_escalation_on_update',
    operation: 'UPDATE /users/staff_1',
    auth: { uid: 'staff_1', email: 'staff@gmail.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '05_pii_blanket_read',
    operation: 'GET /users/other_uid',
    auth: { uid: 'staff_1', email: 'staff@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '06_shadow_ghost_field_product',
    operation: 'CREATE /warehouses/main/products/prod_1',
    auth: { uid: 'staff_1', email: 'staff@gmail.com', email_verified: true },
    payload: { id: 'prod_1', isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '07_id_poisoning_product',
    operation: 'CREATE /warehouses/main/products/invalid$id*123',
    auth: { uid: 'staff_1', email: 'staff@gmail.com', email_verified: true },
    payload: { id: 'invalid$id*123' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '08_negative_stock_quantity',
    operation: 'UPDATE /warehouses/main/products/prod_1',
    auth: { uid: 'staff_1', email: 'staff@gmail.com', email_verified: true },
    payload: { quantity: -10 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '09_uid_spoofing_transaction',
    operation: 'CREATE /warehouses/main/transactions/tx_1',
    auth: { uid: 'staff_1', email: 'staff@gmail.com', email_verified: true },
    payload: { id: 'tx_1', performedByUid: 'admin_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10_desynced_transaction_without_product_update',
    operation: 'CREATE /warehouses/main/transactions/tx_2 (batch omitted product update)',
    auth: { uid: 'staff_1', email: 'staff@gmail.com', email_verified: true },
    payload: { id: 'tx_2', productId: 'prod_1', newQty: 999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11_immutable_ledger_tampering',
    operation: 'UPDATE /warehouses/main/transactions/tx_1',
    auth: { uid: 'admin_1', email: '69319100052@intrachai.ac.th', email_verified: true },
    payload: { quantity: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12_client_timestamp_forgery',
    operation: 'CREATE /warehouses/main/products/prod_2',
    auth: { uid: 'staff_1', email: 'staff@gmail.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
];
