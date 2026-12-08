# UNIVERSE Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Every document in `students`, `faculty`, `departments`, `courses`, `facts`, `inference_rules`, and `query_history` must belong to an authenticated, email-verified `ownerId == request.auth.uid` (or be accessed by a verified Admin).
2. `users/{userId}` never stores PII (`email`); PII is isolated in `users/{userId}/private/{docId}` readable only by the owner or verified Admin.
3. Users cannot self-assign `role: 'admin'` on `/users/{userId}` creation or modify their own `role` field on update.
4. `students` and `faculty` emails are stored as AES-256-GCM ciphertext (`encryptedEmail`) and masked display strings (`emailMasked`).
5. Every `createdAt` and `updatedAt` timestamp must equal `request.time` (server timestamp), and `createdAt` and `ownerId` are immutable on update.
6. All document IDs and entity IDs match `^[a-zA-Z0-9_\-]+$` and are bounded in length (`<= 128` for doc IDs, `<= 64` for entity IDs).

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write**: Read `/students` or write `/facts/f1` with `request.auth == null`.
2. **Unverified email write**: Create `/students/s1` with `request.auth.token.email_verified == false`.
3. **Self-assigned Admin privilege escalation**: Create `/users/u1` with `{ uid: "u1", displayName: "Attacker", role: "admin", createdAt: request.time, updatedAt: request.time }` as non-admin `u1`.
4. **Role mutation on update**: Update `/users/u1` changing `role` from `"user"` to `"admin"` as `u1`.
5. **Cross-user PII scraping**: Read `/users/victimUid/private/info` as `attackerUid`.
6. **Blanket list scraping**: List `/students` without `where("ownerId", "==", request.auth.uid)` as non-admin user.
7. **Identity spoofing on create**: Create `/students/s2` with `ownerId: "victimUid"` while authenticated as `"attackerUid"`.
8. **Shadow/Ghost field injection**: Create `/departments/d1` including unexpected extra key `isVerified: true`.
9. **Resource poisoning (oversized ID or string)**: Create `/courses/c1` with a 2000-character `courseName` or invalid document ID `../../admin`.
10. **Immutable field tampering**: Update `/facts/f1` or `/students/s1` attempting to alter `ownerId` or `createdAt`.
11. **Timestamp forgery**: Create `/facts/f1` with client-supplied past timestamp instead of `request.time`.
12. **Array poisoning on inference_rules**: Create `/inference_rules/r1` with `conditions: [123]` (non-string element) or 50 array elements (`> 6`).
