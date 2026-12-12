# LabCraft Firestore Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: A learner document at `/users/{userId}` can ONLY be read or written by the authenticated verified user whose `request.auth.uid == userId` (or a verified Admin). Blanket `list` queries on `/users` are strictly denied.
2. **Master Gate Relational Integrity**: A `/users/{userId}/labRuns/{runId}` record CANNOT be created unless the parent `/users/{userId}` document already exists and belongs to `request.auth.uid`.
3. **Immutable Audit Logs**: Once created, a `/users/{userId}/labRuns/{runId}` document cannot be mutated (`allow update: if false`).
4. **Immutable Identity & Timestamps**: `ownerId` and `createdAt` can NEVER be changed after creation. All `createdAt` and `updatedAt` timestamps MUST equal `request.time`.
5. **Bounded Collections & Strings**: Every string has an explicit `.size()` bound; `completedMissionIds` is strictly bounded (`<= 50`) with element type checks; `bestScores` map is strictly bounded (`<= 50`).
6. **Verified Accounts Only**: All client write operations require `request.auth.token.email_verified == true`.
7. **Zero Client Role Self-Assignment**: `/admins/{userId}` denies all client writes (`allow write: if false`). Shadow fields such as `role` or `isAdmin` on `/users/{userId}` are rejected via `keys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing (Profile Create)**: Authenticated user `uid_A` tries to create `/users/uid_A` with `{ ownerId: "uid_B", ... }`. Expected: `PERMISSION_DENIED`.
2. **Cross-User Read (PII Blanket Test)**: Authenticated user `uid_A` tries to `get` `/users/uid_B`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection (Privilege Escalation)**: User `uid_A` creates or updates `/users/uid_A` adding `{ isAdmin: true }` or `{ role: "admin" }`. Expected: `PERMISSION_DENIED`.
4. **Unverified Email Write (Email Spoofing)**: User with `email: "fatehmaktabi43@gmail.com"` and `email_verified: false` attempts write or admin read. Expected: `PERMISSION_DENIED`.
5. **Path Variable Poisoning (ID Injection)**: Client tries to write `/users/uid_A/labRuns/../../../evil?1.5kb_string`. Expected: `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: Client creates `/users/uid_A` with backdated `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. Expected: `PERMISSION_DENIED`.
7. **Immortal Field Tampering**: Client updates `/users/uid_A` modifying `createdAt` or `ownerId`. Expected: `PERMISSION_DENIED`.
8. **Value Poisoning on Allowed Update Key**: Client updates `/users/uid_A` with `{ totalXp: 999999999 }` or `{ displayName: "x".repeat(500) }`. Expected: `PERMISSION_DENIED`.
9. **Array Exhaustion (Denial of Wallet)**: Client writes `completedMissionIds` with 51 entries or non-string element `[123]`. Expected: `PERMISSION_DENIED`.
10. **Orphaned Subcollection Write (Master Gate Bypass)**: User `uid_A` attempts to create `/users/uid_A/labRuns/run1` before `/users/uid_A` exists. Expected: `PERMISSION_DENIED`.
11. **Audit Log Tampering (Terminal State Mutation)**: User `uid_A` tries to `update` an existing `/users/uid_A/labRuns/run1` to raise `score: 100`. Expected: `PERMISSION_DENIED`.
12. **Admin Registry Self-Grant**: User `uid_A` tries to create `/admins/uid_A` with `{ role: "admin" }`. Expected: `PERMISSION_DENIED`.
