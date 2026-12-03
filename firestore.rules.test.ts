/**
 * Payload-First Security TDD specification for Sahay.ai Firestore rules.
 * Mirrors the exact invariants enforced in firestore.rules and firebase-blueprint.json
 * so each Dirty Dozen attack vector is verified as denied.
 */

import assert from 'node:assert/strict';

export interface RuleSimulationContext {
  authUid: string | null;
  email: string | null;
  emailVerified: boolean;
}

const VALID_CATEGORIES = new Set(['Loan', 'Capital Subsidy', 'Artisan & Vendor', 'Credit Guarantee']);
const SCHEME_ALLOWED_KEYS = [
  'code',
  'name',
  'shortName',
  'ministry',
  'category',
  'maxBenefitAmount',
  'maxBenefitDisplay',
  'subsidyRate',
  'interestRate',
  'collateralRequired',
  'targetGroups',
  'eligibleStates',
  'summary',
  'eligibilityRules',
  'requiredDocuments',
  'portalUrl',
  'portalLabel',
  'nodalAgency',
  'ownerId',
  'source',
  'visibility',
  'createdAt',
  'updatedAt',
];

function isValidId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function evaluateSchemeCreate(
  ctx: RuleSimulationContext,
  schemeId: string,
  payload: Record<string, unknown>,
  serverTimeSentinel: string,
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!ctx.authUid || !ctx.emailVerified) return 'PERMISSION_DENIED';
  if (!isValidId(schemeId)) return 'PERMISSION_DENIED';

  const keys = Object.keys(payload);
  if (
    !SCHEME_ALLOWED_KEYS.every((k) => keys.includes(k)) ||
    !keys.every((k) => SCHEME_ALLOWED_KEYS.includes(k))
  ) {
    return 'PERMISSION_DENIED';
  }

  if (payload.ownerId !== ctx.authUid) return 'PERMISSION_DENIED';
  if (payload.createdAt !== serverTimeSentinel || payload.updatedAt !== serverTimeSentinel) {
    return 'PERMISSION_DENIED';
  }
  if (typeof payload.summary !== 'string' || payload.summary.length < 10 || payload.summary.length > 1200) {
    return 'PERMISSION_DENIED';
  }
  if (typeof payload.category !== 'string' || !VALID_CATEGORIES.has(payload.category)) {
    return 'PERMISSION_DENIED';
  }
  if (typeof payload.portalUrl !== 'string' || !/^https?:\/\/.+/.test(payload.portalUrl)) {
    return 'PERMISSION_DENIED';
  }
  for (const listField of ['targetGroups', 'eligibilityRules', 'requiredDocuments'] as const) {
    const arr = payload[listField];
    if (!Array.isArray(arr) || arr.length < 1 || arr.length > 12 || typeof arr[0] !== 'string') {
      return 'PERMISSION_DENIED';
    }
  }
  return 'ALLOW';
}

const SERVER_TIME = '__REQUEST_TIME__';

const validBaseScheme: Record<string, unknown> = {
  code: 'MY-MSME-01',
  name: 'State Handloom Working Capital Support',
  shortName: 'Handloom Support',
  ministry: 'State Dept of Handlooms',
  category: 'Capital Subsidy',
  maxBenefitAmount: 250000,
  maxBenefitDisplay: '₹2,50,000',
  subsidyRate: '25% Capital Subsidy',
  interestRate: '6% p.a.',
  collateralRequired: false,
  targetGroups: ['Weavers', 'SC', 'Women'],
  eligibleStates: 'Tamil Nadu',
  summary: 'Provides margin money and loom modernization assistance to rural weavers.',
  eligibilityRules: ['Registered rural handloom weaver aged 18+'],
  requiredDocuments: ['Aadhaar Card', 'Weaver ID Card'],
  portalUrl: 'https://msme.gov.in/handloom-support',
  portalLabel: 'msme.gov.in',
  nodalAgency: 'District Industries Centre',
  ownerId: 'user-a',
  source: 'custom',
  visibility: 'public',
  createdAt: SERVER_TIME,
  updatedAt: SERVER_TIME,
};

export function runDirtyDozenAssertions(): void {
  const verifiedUserA: RuleSimulationContext = {
    authUid: 'user-a',
    email: 'entrepreneur@example.com',
    emailVerified: true,
  };

  assert.equal(evaluateSchemeCreate(verifiedUserA, 'handloom-01', validBaseScheme, SERVER_TIME), 'ALLOW');
  assert.equal(
    evaluateSchemeCreate(verifiedUserA, 'handloom-01', { ...validBaseScheme, isVerified: true }, SERVER_TIME),
    'PERMISSION_DENIED',
  );
  assert.equal(
    evaluateSchemeCreate(verifiedUserA, 'handloom-01', { ...validBaseScheme, ownerId: 'user-b' }, SERVER_TIME),
    'PERMISSION_DENIED',
  );
  assert.equal(
    evaluateSchemeCreate(
      { authUid: 'admin-spoof', email: 'th8gamerpro@gmail.com', emailVerified: false },
      'handloom-01',
      { ...validBaseScheme, ownerId: 'admin-spoof' },
      SERVER_TIME,
    ),
    'PERMISSION_DENIED',
  );
  assert.equal(
    evaluateSchemeCreate(verifiedUserA, 'bad$id/with/slash', validBaseScheme, SERVER_TIME),
    'PERMISSION_DENIED',
  );
  assert.equal(
    evaluateSchemeCreate(verifiedUserA, 'handloom-01', { ...validBaseScheme, summary: 'x'.repeat(5000) }, SERVER_TIME),
    'PERMISSION_DENIED',
  );
  assert.equal(
    evaluateSchemeCreate(verifiedUserA, 'handloom-01', { ...validBaseScheme, targetGroups: [123] }, SERVER_TIME),
    'PERMISSION_DENIED',
  );
  assert.equal(
    evaluateSchemeCreate(verifiedUserA, 'handloom-01', { ...validBaseScheme, portalUrl: 'javascript:alert(1)' }, SERVER_TIME),
    'PERMISSION_DENIED',
  );
}
