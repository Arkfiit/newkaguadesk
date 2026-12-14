# KAGUA DESK Firestore Security Specification

## 1. Data Invariants
1. **Owner Isolation**: Every `users/{userId}` document is readable and writable only by the authenticated owner whose `uid == userId` with verified email.
2. **Master Gate on Businesses**: Every `businesses/{businessId}` document must have `ownerId == request.auth.uid`. Every subcollection document (`items`, `parties`, `transactions`, `quotations`, `proofLogs`) must belong to an existing parent business owned by `request.auth.uid` and carry matching `ownerId == request.auth.uid`.
3. **Immutable Audit Fields**: `ownerId` and `createdAt` are immutable once created. `createdAt` and `updatedAt` must equal `request.time` (server timestamps).
4. **Strict Payload Shapes & Bounds**: Every string validates `is string` and `.size() <= max`, every ID validates `^[a-zA-Z0-9_\-]+$`, and no shadow/unknown keys are allowed (`hasAll` + `hasOnly` + `affectedKeys().hasOnly()`).
5. **Terminal Rejection Lock**: Once a `transactions` or `proofLogs` document transitions to `rejected`, non-admin owners cannot mutate its status further.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated Read**: Read `/businesses/biz-1` with `auth: null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Create `/businesses/biz-1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Business**: Create `/businesses/biz-1` with `ownerId: "victim-uid"` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Create `/businesses/biz-1/items/item-1` with extra key `isAdmin: true` -> `PERMISSION_DENIED`.
5. **ID Poisoning**: Create `/businesses/biz-1/items/bad id with spaces!` -> `PERMISSION_DENIED`.
6. **1MB String Exhaustion**: Create item with 50,000-character `name` -> `PERMISSION_DENIED`.
7. **Orphan Subcollection Write**: Create `/businesses/nonexistent/items/item-1` -> `PERMISSION_DENIED`.
8. **Cross-Tenant List Scraping**: List `/businesses/biz-other/transactions` as `attacker-uid` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Create transaction with `createdAt` in the past instead of `request.time` -> `PERMISSION_DENIED`.
10. **Owner Reassignment Update**: Update item setting `ownerId: "attacker-uid"` -> `PERMISSION_DENIED`.
11. **Invalid Currency Injection**: Create transaction with `currency: "XYZ"` -> `PERMISSION_DENIED`.
12. **Terminal State Bypass**: Update a `proofLogs` entry whose `reviewStatus` is already `'rejected'` back to `'approved'` -> `PERMISSION_DENIED`.
