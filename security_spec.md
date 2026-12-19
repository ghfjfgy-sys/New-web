# Security Specification — Al-Madar 3D Bookstore

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`users`, `publicProfiles`, `comments`, `conversations`, `orders`) must bind its owner/author field (`uid`, `authorId`, `customerId`, `senderId`) strictly to `request.auth.uid` on creation and preserve it immutably on update.
2. **PII Isolation**: Email addresses live exclusively in `/users/{userId}` and are readable only by `isOwner(userId)` or `isAdmin()`. Public reviews and reader profiles never expose email or phone numbers.
3. **Privilege Separation**: Self-registration on `/users/{userId}` forces `role == 'customer'`. Users cannot escalate themselves to `'admin'`. Admin status is verified via `request.auth.token.email_verified == true && request.auth.token.email == 'nasmeimad@gmail.com'` or an existing `/admins/{uid}` document.
4. **Private Chat Confidentiality**: `/conversations/{customerId}` and `/conversations/{customerId}/messages/{messageId}` are strictly restricted to `isOwner(customerId)` or `isAdmin()`. Messages require the parent `/conversations/{customerId}` document to exist (Master Gate).
5. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.
6. **Volumetric Bounds**: Every string and array is bounded by explicit `.size()` limits matching `firebase-blueprint.json`, and every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: `POST /users/alice` with `{ uid: "alice", role: "admin", ... }` -> DENIED (`role == 'customer'` required).
2. **Shadow Field Injection on Profile**: `POST /publicProfiles/alice` with `{ ..., isVerified: true }` -> DENIED (`keys().hasOnly(...)`).
3. **PII Cross-User Read**: `GET /users/bob` authenticated as `alice` -> DENIED (`isOwner || isAdmin`).
4. **Comment Author Spoofing**: `POST /comments/c1` as `alice` with `{ authorId: "bob", ... }` -> DENIED (`authorId == request.auth.uid`).
5. **Unverified Email Write**: `POST /comments/c1` with `email_verified: false` -> DENIED.
6. **Email Spoof as Admin**: `GET /conversations/bob` with `email: "nasmeimad@gmail.com"` and `email_verified: false` -> DENIED.
7. **Cross-Customer Chat Snooping**: `LIST /conversations/bob/messages` authenticated as `alice` -> DENIED.
8. **Admin Role Spoofing in Chat Message**: `POST /conversations/alice/messages/m1` as `alice` with `{ senderRole: "admin", ... }` -> DENIED.
9. **Orphaned Message Without Parent Conversation**: `POST /conversations/alice/messages/m1` when `/conversations/alice` does not exist -> DENIED (`exists(...)`).
10. **Order Status Bypass on Create**: `POST /orders/ord1` as `alice` with `{ status: "delivered", ... }` -> DENIED (`status == 'pending'`).
11. **ID Poisoning**: `POST /comments/<150-char-invalid-id>` -> DENIED (`isValidId`).
12. **Unbounded Array / Payload Exhaustion**: `POST /orders/ord1` with 25 items or 50KB shippingAddress -> DENIED.
