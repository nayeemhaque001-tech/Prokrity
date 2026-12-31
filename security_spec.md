# Security Specification — Prakrity Pantry Admin & Storefront

## 1. Data Invariants
- Only verified admin accounts (`email_verified == true` and either bootstrapped `nayeemhaque001@gmail.com` or registered in `/admins/{uid}`) may read, list, update, or delete `/orders/{orderId}` (PII isolation).
- Only verified admins may create, update, or delete `/products/{productId}`, `/storeSettings/{settingId}`, and `/admins/{uid}`.
- Public shoppers may read `/products/{productId}` and `/storeSettings/{settingId}`, and may create new `/orders/{orderId}` documents only with `status == 'pending'`, `paymentStatus == 'unpaid'`, bounded `items` array (`1..25`), exact key allowlist, and server timestamps (`request.time`).
- No plaintext passwords are stored in client code or Firestore documents.
- `createdAt` is immutable on updates; `updatedAt` must equal `request.time`.

## 2. Adversarial Payloads Verified Against Rules
1. Unauthenticated read of `/orders` -> `PERMISSION_DENIED`
2. Unverified admin email spoof (`email: nayeemhaque001@gmail.com`, `email_verified: false`) reading `/orders` -> `PERMISSION_DENIED`
3. Guest creating an order with `status: 'delivered'` -> `PERMISSION_DENIED`
4. Guest creating an order with `paymentStatus: 'paid'` -> `PERMISSION_DENIED`
5. Guest creating an order with shadow field `isAdmin: true` -> `PERMISSION_DENIED`
6. Guest creating an order with forged `createdAt` timestamp -> `PERMISSION_DENIED`
7. Guest creating an order with 30 line items (`> 25`) -> `PERMISSION_DENIED`
8. Non-admin updating a product price in `/products/{id}` -> `PERMISSION_DENIED`
9. Non-admin deleting an order in `/orders/{id}` -> `PERMISSION_DENIED`
10. Non-admin writing themselves into `/admins/{uid}` -> `PERMISSION_DENIED`
11. Oversized document ID (`> 128` chars) in `/products/{id}` -> `PERMISSION_DENIED`
12. Negative product price or invalid category enum -> `PERMISSION_DENIED`
