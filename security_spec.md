# Security Specification — StockPulse WMS

## 1. Data Invariants
1. **Verified Identity**: Only verified Google Sign-In users (`request.auth != null && request.auth.token.email_verified == true`) with an active staff profile in `/users/{uid}` may access warehouse data.
2. **PII Isolation**: User emails in `/users/{userId}` are readable only by the owner (`request.auth.uid == userId`) or an administrator (`isAdmin()`). Staff members never read other employees' email addresses via `/users` list queries.
3. **Role Protection**: Self-registered users can only create `/users/{uid}` with `role: 'staff'` and `status: 'active'` (except the bootstrapped admin email `69319100052@intrachai.ac.th` when `email_verified == true`). Regular users cannot elevate their own `role` or `status` on update.
4. **Master Gate & Path Integrity**: Every document under `/warehouses/{warehouseId}/products` and `/warehouses/{warehouseId}/transactions` must match the parent `warehouseId`, verify the warehouse exists, and pass `isValidId()`.
5. **Atomic Stock Synchronization**: Creating a `StockTransaction` requires `getAfter(...)` verification that the referenced `Product` document exists after commit and its `quantity` equals `incoming().newQty`.
6. **Immutable Ledger & Timestamps**: `StockTransaction` records cannot be updated by any client (`allow update: if false`), and all `createdAt` / `updatedAt` fields must equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Product Read**: Anonymous `get`/`list` on `/warehouses/main/products`.
2. **Unverified Email Spoof**: Request with `email: '69319100052@intrachai.ac.th'` and `email_verified: false`.
3. **Self-Admin Escalation on Create**: Non-admin user creating `/users/{uid}` with `role: 'admin'`.
4. **Role Escalation on Update**: Staff user updating `/users/{uid}` changing `role` to `'admin'`.
5. **PII Blanket Read**: Non-admin staff attempting `list` or `get` on another user's `/users/{otherUid}`.
6. **Shadow Ghost Field**: Creating or updating a `Product` with an extra `isVerified: true` field.
7. **ID Poisoning**: Creating `/warehouses/main/products/invalid$id*123` or >128 char document ID.
8. **Negative Stock Manipulation**: Updating `Product.quantity` to `-5` or `costPrice` to `-100`.
9. **Creator UID Spoofing**: Creating a `Product` or `StockTransaction` with `createdByUid` / `performedByUid` set to another user's UID.
10. **Desynced Transaction (No Product Update)**: Creating a `StockTransaction` with `newQty: 50` while the product's post-commit `quantity` is `10`.
11. **Ledger Tampering**: Attempting to `update` an existing `StockTransaction` to alter `quantity` or `type`.
12. **Client Timestamp Forgery**: Creating a `Product` or `StockTransaction` with a backdated `createdAt` instead of `serverTimestamp()` (`request.time`).
