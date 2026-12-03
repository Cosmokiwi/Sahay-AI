# Sahay.ai Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: Every document path not explicitly matched is denied (`read, write: if false`).
2. **Identity Integrity**: No user may create a scheme (`/schemes/{schemeId}`) or profile (`/users/{userId}/profile/{profileId}`) with an `ownerId` different from `request.auth.uid`, and `ownerId`, `source`, and `createdAt` are immutable once created.
3. **Verified Email Requirement**: All writes (`create`, `update`, `delete`) and private reads require `request.auth != null && request.auth.token.email_verified == true`.
4. **Strict Schema & Bounds**: Every string field enforces `.size()` bounds, arrays (`targetGroups`, `eligibilityRules`, `requiredDocuments`) enforce size <= 12 and element type checks, URLs must match `^https?://.+`, and document IDs must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).
5. **PII Isolation**: Entrepreneur profile documents under `/users/{userId}/profile/{profileId}` contain personal income, district, and caste metadata and are strictly accessible only to `request.auth.uid == userId`.
6. **No Shadow Fields**: `hasAll` + `hasOnly` on `create` and `affectedKeys().hasOnly(...)` on `update` block any unapproved or ghost fields.
7. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
8. **Query Enforcement**: `allow list` on `/schemes` checks `resource.data.visibility == 'public'` or `resource.data.ownerId == request.auth.uid` directly without relying on client-side filtering or `get()` calls.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Scheme Create**: Payload includes `"isOfficialVerified": true` alongside valid scheme fields -> Rejected by `data.keys().hasOnly(...)`.
2. **Identity Spoofing on Scheme Create**: Authenticated user A submits `ownerId: "user-B-uid"` -> Rejected by `incoming().ownerId == request.auth.uid`.
3. **Unverified Email Spoofing Admin**: Token has `email: "th8gamerpro@gmail.com"` with `email_verified: false` -> Rejected by `request.auth.token.email_verified == true`.
4. **Oversized Document ID Poisoning**: Creating `/schemes/` with a 250-char ID or `/` / `$` characters -> Rejected by `isValidId(schemeId)`.
5. **Resource Exhaustion via Unbounded String**: Submitting a 100 KB `summary` string -> Rejected by `data.summary.size() <= 1200`.
6. **Array Type Poisoning**: Submitting `targetGroups: [12345]` (number instead of string) -> Rejected by `arr[0] is string`.
7. **Unbounded Array Attack**: Submitting 50 items in `requiredDocuments` -> Rejected by `arr.size() <= 12`.
8. **Client-Forged Timestamp**: Submitting a backdated `createdAt` timestamp instead of server timestamp `request.time` -> Rejected by `incoming().createdAt == request.time`.
9. **Immutable Field Tampering on Update**: Owner attempts to change `source` from `'custom'` to `'catalog'` or reassign `ownerId` -> Rejected by immutability checks and `affectedKeys().hasOnly(...)`.
10. **Cross-User Scheme Overwrite / Delete**: Verified user B attempts to `update` or `delete` user A's custom scheme -> Rejected by `existing().ownerId == request.auth.uid`.
11. **XSS / Non-HTTP Scheme Portal URL**: Submitting `portalUrl: "javascript:alert(1)"` -> Rejected by `data.portalUrl.matches('^https?://.+')`.
12. **Cross-User Profile PII Read**: Verified user B attempts `get` on `/users/userA/profile/entrepreneur` -> Rejected by `isOwner(userId)`.
