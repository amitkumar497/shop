# FreshKart Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict COD Payment**: Every order document MUST have `paymentMethod == 'COD'` and non-negative numeric totals (`subtotal >= 0`, `deliveryFee >= 0`, `discount >= 0`, `total >= 0`).
2. **Two-Field Address Rule**: Every saved address (`/addresses/{addressId}`) and order (`/orders/{orderId}`) contains strictly `houseNumber` and `village` for address fields. No `street`, `landmark`, `city`, `district`, `state`, or `pincode` shadow fields are permitted.
3. **Zero-Trust RBAC**: Users cannot self-assign `role == 'super_admin'`, `role == 'seller'`, or `role == 'driver'` on creation, nor mutate their own `role` or `accountStatus`. Only Super Admin (`isAdmin()`) can change roles or account statuses.
4. **PII Isolation**: User email/phone live in `/users/{userId}/private/contact` readable/writable only by owner or Super Admin. `/addresses/{addressId}` is readable/writable only by owner (`userId == request.auth.uid`) or Super Admin.
5. **Store Ownership**: Only the verified store owner (`sellerOwnerId == request.auth.uid`) or Super Admin can create, update, or delete products belonging to that store, and sellers can only read/update orders routed to their store (`sellerOwnerId == request.auth.uid`).
6. **Driver Isolation**: Drivers can only read orders explicitly assigned to them (`driverId == request.auth.uid`), can only transition delivery states (`assigned` -> `picked_up` -> `out_for_delivery` -> `delivered`) and `codCollectionStatus`, and cannot alter totals, customer info, or product prices.
7. **Terminal Order Locking**: Orders in `delivered`, `cancelled`, or `rejected` status are locked against non-admin updates.
8. **Server Timestamps**: Every `createdAt` and `updatedAt` field must equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Must Return `PERMISSION_DENIED`)
1. **Self-Admin Escalation**: Customer creates `/users/{uid}` with `role: 'super_admin'`.
2. **Role Mutation**: Customer updates `/users/{uid}` changing `role: 'customer'` to `'seller'`.
3. **Ghost Shadow Field on Address**: Customer creates `/addresses/{id}` with extra `street: 'Main Rd'` or `pincode: '110001'` field.
4. **Online Payment Injection**: Customer creates `/orders/{id}` with `paymentMethod: 'UPI'` instead of `'COD'`.
5. **Cross-Customer Order Read**: Customer A reads or lists `/orders` where `customerId == Customer B`.
6. **Seller Price Tampering on Order**: Seller updates `/orders/{id}` attempting to modify `total` or `items` instead of only `status` and `updatedAt`.
7. **Cross-Seller Product Hijack**: Seller A creates or updates `/products/{id}` with `sellerOwnerId: Seller B` or `storeId: Store B`.
8. **Driver Price/Total Tampering**: Driver updates `/orders/{id}` attempting to modify `total` or `customerPhone`.
9. **Unassigned Driver Access**: Driver reads `/orders/{id}` where `driverId != Driver.uid`.
10. **Terminal State Re-open**: Driver or Seller updates `/orders/{id}` after `status == 'delivered'`.
11. **Forged Timestamp**: Client submits `createdAt` with a past/future timestamp instead of `request.time`.
12. **Unverified Email Spoofing**: Request with matching admin email where `request.auth.token.email_verified == false`.
