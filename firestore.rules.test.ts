/**
 * CareVoice AI — Firestore Security Rules Adversarial Test Specification (Dirty Dozen)
 * Intended for verification against the Firebase Rules Emulator when running security TDD suites.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface DirtyDozenScenario {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_SCENARIOS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Unverified Email Spoofing',
    collectionPath: '/users/user_a',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'user_a', email: 'a@example.com', email_verified: false }
  },
  {
    id: 2,
    name: 'PII Cross-User Read',
    collectionPath: '/users/user_a',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 3,
    name: 'Invite Code Scraping',
    collectionPath: '/careInvites',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 4,
    name: 'Ghost Field Injection',
    collectionPath: '/careSpaces/user_a/medicines/med_1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { id: 'med_1', spaceId: 'user_a', ownerUid: 'user_a', isAdmin: true }
  },
  {
    id: 5,
    name: 'Identity Spoofing on Create',
    collectionPath: '/careSpaces/user_a/medicines/med_2',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { id: 'med_2', spaceId: 'user_a', ownerUid: 'user_a', createdByUid: 'user_a' }
  },
  {
    id: 6,
    name: 'Orphaned CareSpace Creation',
    collectionPath: '/careSpaces/user_a',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { spaceId: 'user_a', ownerUid: 'user_a', seniorName: 'Rahim', inviteCode: 'CV123456' }
  },
  {
    id: 7,
    name: 'Unauthorized Family Self-Join',
    collectionPath: '/careSpaces/user_a/members/user_b',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'user_b', spaceId: 'user_a', memberRole: 'family', inviteCode: 'INVALID99' }
  },
  {
    id: 8,
    name: 'ID Poisoning',
    collectionPath: `/careSpaces/user_a/medicines/${'x'.repeat(200)}`,
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED'
  },
  {
    id: 9,
    name: 'Payload Size Exhaustion',
    collectionPath: '/careSpaces/user_a/voiceMessages/vm_1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { audioData: 'A'.repeat(800000) }
  },
  {
    id: 10,
    name: 'Client Timestamp Forgery',
    collectionPath: '/careSpaces/user_a/reminders/rem_1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { createdAt: '1999-01-01T00:00:00Z' }
  },
  {
    id: 11,
    name: 'Immortal Field Mutation',
    collectionPath: '/careSpaces/user_a/medicines/med_1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { ownerUid: 'attacker_uid' }
  },
  {
    id: 12,
    name: 'Terminal State Reopening',
    collectionPath: '/careSpaces/user_a/emergencyLogs/log_1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { status: 'ACTIVE EMERGENCY', acknowledged: false }
  }
];

export function verifyRulesFileExists(): boolean {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  return fs.existsSync(rulesPath);
}
