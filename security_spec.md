# CareVoice AI — Payload-First Security Specification (Phase 0)

## 1. Data Invariants
1. **Verified Identity**: All reads and writes require an authenticated user with `request.auth.token.email_verified == true`.
2. **PII Isolation & Admin RBAC**: `/users/{userId}` (containing `email`, `name`, `activeSpaceId`) is readable and writable by `userId == request.auth.uid`, and readable/listable exclusively by a verified platform admin (`request.auth.token.email_verified == true && request.auth.token.email == 'zinuqhasan@gmail.com'`). Regular users cannot `list` `/users`, `/careSpaces`, or `/careInvites`, and client writes to `/admins/{adminId}` are strictly denied.
3. **Master Gate Membership**: Every subcollection under `/careSpaces/{spaceId}` derives access from `/careSpaces/{spaceId}/members/{request.auth.uid}` via `exists(...)`. A family member can only join a care space with a valid, active `/careInvites/{inviteCode}` matching `spaceId`.
4. **Atomicity Guarantee**: Creating `/careSpaces/{spaceId}` requires atomically creating `/careSpaces/{spaceId}/members/{request.auth.uid}` in the same write batch (`existsAfter`).
5. **Immutable Lineage & Server Time**: `spaceId`, `ownerUid`, `createdAt`, `joinedAt`, and entity `id` cannot be modified after creation. All `createdAt` / `updatedAt` timestamps must equal `request.time`.
6. **Payload Boundedness**: Every string field has strict `.size()` bounds (`audioData <= 750000`, `avatarUrl <= 250000`, IDs `<= 128` matching `^[a-zA-Z0-9_\-]+$`).
7. **Terminal State Locking**: Once an `EmergencyLog` reaches `status == "Resolved"`, no further updates are permitted.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Spoofing**: Authenticated user with `email_verified: false` attempts to write `/users/{uid}` -> `PERMISSION_DENIED`.
2. **PII Cross-User Read**: Signed-in user `uid_B` tries to `get` or `list` `/users/uid_A` -> `PERMISSION_DENIED`.
3. **Invite Code Scraping**: Signed-in user runs `list` on `/careInvites` to harvest invite codes -> `PERMISSION_DENIED`.
4. **Ghost Field Injection (Shadow Write)**: Creating a medicine doc with an unlisted `"isAdmin": true` or `"extraFlag": 1` field -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: User `uid_B` tries to create a medicine in `careSpaces/uid_A` with `createdByUid: "uid_A"` -> `PERMISSION_DENIED`.
6. **Orphaned CareSpace Creation**: Creating `/careSpaces/{uid}` without atomically creating `/careSpaces/{uid}/members/{uid}` -> `PERMISSION_DENIED`.
7. **Unauthorized Family Self-Join**: User `uid_B` tries to join `/careSpaces/uid_A/members/uid_B` with a fake/inactive `inviteCode` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Creating `/careSpaces/{uid}/medicines/{badId}` with a 500-char or `$`/`.`-containing ID -> `PERMISSION_DENIED`.
9. **Denial of Wallet Payload Oversize**: Creating a voice message with `audioData` > 750,000 bytes or `fact` > 500 chars -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Creating or updating a medicine with a backdated `createdAt` or `updatedAt != request.time` -> `PERMISSION_DENIED`.
11. **Immortal Field Mutation**: Updating a medicine document to change `ownerUid` or `spaceId` or `createdAt` -> `PERMISSION_DENIED`.
12. **Terminal State Reopening**: Updating an `EmergencyLog` whose existing `status` is `"Resolved"` back to `"ACTIVE EMERGENCY"` -> `PERMISSION_DENIED`.
