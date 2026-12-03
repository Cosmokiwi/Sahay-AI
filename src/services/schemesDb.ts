import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { INDIAN_GOVERNMENT_SCHEMES } from '../data/schemes.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import { EntrepreneurProfile, GovernmentScheme, SchemeCategory } from '../types.ts';

export const SCHEME_LIMITS = {
  codeMin: 2,
  codeMax: 32,
  nameMin: 3,
  nameMax: 160,
  shortNameMin: 2,
  shortNameMax: 80,
  ministryMin: 2,
  ministryMax: 160,
  maxBenefitMax: 1000000000,
  maxBenefitDisplayMax: 40,
  subsidyRateMin: 2,
  subsidyRateMax: 160,
  interestRateMin: 2,
  interestRateMax: 120,
  eligibleStatesMin: 2,
  eligibleStatesMax: 120,
  summaryMin: 10,
  summaryMax: 1200,
  portalUrlMin: 8,
  portalUrlMax: 300,
  portalLabelMin: 3,
  portalLabelMax: 120,
  nodalAgencyMin: 2,
  nodalAgencyMax: 160,
  listMaxItems: 12,
  listItemMaxChars: 300,
} as const;

export const CODE_REGEX = /^[A-Za-z0-9\-_]+$/;
export const URL_REGEX = /^https?:\/\/.+/;
export const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

const VALID_CATEGORIES = new Set<SchemeCategory>([
  'Loan',
  'Capital Subsidy',
  'Artisan & Vendor',
  'Credit Guarantee',
]);

export interface SchemeDraftInput {
  code: string;
  name: string;
  shortName: string;
  ministry: string;
  category: SchemeCategory;
  maxBenefitAmount: number;
  maxBenefitDisplay?: string;
  subsidyRate: string;
  interestRate: string;
  collateralRequired: boolean;
  targetGroups: string[];
  eligibleStates: string;
  summary: string;
  eligibilityRules: string[];
  requiredDocuments: string[];
  portalUrl: string;
  portalLabel?: string;
  nodalAgency: string;
  visibility: 'public' | 'private';
}

function clampString(value: string, fallback: string, minLen: number, maxLen: number): string {
  const trimmed = (value || '').trim();
  const base = trimmed.length >= minLen ? trimmed : fallback;
  return base.slice(0, maxLen);
}

function sanitizeStringList(
  items: string[],
  fallbackItem: string,
): string[] {
  const cleaned = items
    .map((item) => item.trim().slice(0, SCHEME_LIMITS.listItemMaxChars))
    .filter((item) => item.length > 0)
    .slice(0, SCHEME_LIMITS.listMaxItems);
  return cleaned.length > 0 ? cleaned : [fallbackItem];
}

export function formatINRDisplay(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  })
    .format(amount)
    .slice(0, SCHEME_LIMITS.maxBenefitDisplayMax);
}

function sanitizeCode(rawCode: string, fallback = 'CUSTOM-01'): string {
  const normalized = rawCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Za-z0-9\-_]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, SCHEME_LIMITS.codeMax);
  if (normalized.length >= SCHEME_LIMITS.codeMin && CODE_REGEX.test(normalized)) {
    return normalized;
  }
  return fallback;
}

function sanitizePortalUrl(rawUrl: string): { portalUrl: string; portalLabel: string } {
  let url = (rawUrl || '').trim();
  if (url && !/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }
  if (!URL_REGEX.test(url) || url.length < SCHEME_LIMITS.portalUrlMin) {
    url = 'https://www.myscheme.gov.in';
  }
  url = url.slice(0, SCHEME_LIMITS.portalUrlMax);

  let hostLabel = 'myscheme.gov.in';
  try {
    hostLabel = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    hostLabel = 'myscheme.gov.in';
  }
  return {
    portalUrl: url,
    portalLabel: clampString(hostLabel, 'myscheme.gov.in', SCHEME_LIMITS.portalLabelMin, SCHEME_LIMITS.portalLabelMax),
  };
}

export function sanitizeSchemePayload(input: SchemeDraftInput) {
  const category: SchemeCategory = VALID_CATEGORIES.has(input.category)
    ? input.category
    : 'Loan';
  const rawBenefit = Number(input.maxBenefitAmount);
  const maxBenefitAmount =
    Number.isFinite(rawBenefit) && rawBenefit > 0
      ? Math.min(Math.round(rawBenefit), SCHEME_LIMITS.maxBenefitMax)
      : 100000;
  const maxBenefitDisplay = clampString(
    input.maxBenefitDisplay || formatINRDisplay(maxBenefitAmount),
    formatINRDisplay(maxBenefitAmount),
    1,
    SCHEME_LIMITS.maxBenefitDisplayMax,
  );
  const { portalUrl, portalLabel } = sanitizePortalUrl(input.portalUrl);

  const name = clampString(
    input.name,
    'Custom Enterprise Assistance Scheme',
    SCHEME_LIMITS.nameMin,
    SCHEME_LIMITS.nameMax,
  );

  return {
    code: sanitizeCode(input.code, `SCH-${Date.now().toString().slice(-4)}`),
    name,
    shortName: clampString(
      input.shortName || name,
      name.slice(0, SCHEME_LIMITS.shortNameMax),
      SCHEME_LIMITS.shortNameMin,
      SCHEME_LIMITS.shortNameMax,
    ),
    ministry: clampString(
      input.ministry,
      'State MSME / Nodal Department',
      SCHEME_LIMITS.ministryMin,
      SCHEME_LIMITS.ministryMax,
    ),
    category,
    maxBenefitAmount,
    maxBenefitDisplay,
    subsidyRate: clampString(
      input.subsidyRate,
      'Direct Financial Assistance',
      SCHEME_LIMITS.subsidyRateMin,
      SCHEME_LIMITS.subsidyRateMax,
    ),
    interestRate: clampString(
      input.interestRate,
      'Concessional Interest',
      SCHEME_LIMITS.interestRateMin,
      SCHEME_LIMITS.interestRateMax,
    ),
    collateralRequired: Boolean(input.collateralRequired),
    targetGroups: sanitizeStringList(input.targetGroups, 'All Micro-Entrepreneurs'),
    eligibleStates: clampString(
      input.eligibleStates,
      'All India',
      SCHEME_LIMITS.eligibleStatesMin,
      SCHEME_LIMITS.eligibleStatesMax,
    ),
    summary: clampString(
      input.summary,
      'Government or institutional enterprise support scheme saved in Sahay.ai.',
      SCHEME_LIMITS.summaryMin,
      SCHEME_LIMITS.summaryMax,
    ),
    eligibilityRules: sanitizeStringList(
      input.eligibilityRules,
      'Indian citizen aged 18+ operating or starting an eligible micro-enterprise',
    ),
    requiredDocuments: sanitizeStringList(
      input.requiredDocuments,
      'Aadhaar Card & Bank Account Passbook',
    ),
    portalUrl,
    portalLabel: clampString(
      input.portalLabel || portalLabel,
      portalLabel,
      SCHEME_LIMITS.portalLabelMin,
      SCHEME_LIMITS.portalLabelMax,
    ),
    nodalAgency: clampString(
      input.nodalAgency,
      'District Industries Centre (DIC)',
      SCHEME_LIMITS.nodalAgencyMin,
      SCHEME_LIMITS.nodalAgencyMax,
    ),
    visibility: input.visibility === 'private' ? ('private' as const) : ('public' as const),
  };
}

function docToScheme(id: string, data: Record<string, unknown>): GovernmentScheme {
  const toIso = (val: unknown): string | undefined => {
    if (val instanceof Timestamp) return val.toDate().toISOString();
    if (typeof val === 'string') return val;
    return undefined;
  };

  return {
    id,
    code: String(data.code ?? ''),
    name: String(data.name ?? ''),
    shortName: String(data.shortName ?? ''),
    ministry: String(data.ministry ?? ''),
    category: (data.category as SchemeCategory) || 'Loan',
    maxBenefitAmount: Number(data.maxBenefitAmount ?? 0),
    maxBenefitDisplay: String(data.maxBenefitDisplay ?? '₹0'),
    subsidyRate: String(data.subsidyRate ?? ''),
    interestRate: String(data.interestRate ?? ''),
    collateralRequired: Boolean(data.collateralRequired),
    targetGroups: Array.isArray(data.targetGroups) ? data.targetGroups.map(String) : [],
    eligibleStates: String(data.eligibleStates ?? 'All India'),
    summary: String(data.summary ?? ''),
    eligibilityRules: Array.isArray(data.eligibilityRules) ? data.eligibilityRules.map(String) : [],
    requiredDocuments: Array.isArray(data.requiredDocuments)
      ? data.requiredDocuments.map(String)
      : [],
    portalUrl: String(data.portalUrl ?? 'https://www.myscheme.gov.in'),
    portalLabel: String(data.portalLabel ?? 'myscheme.gov.in'),
    nodalAgency: String(data.nodalAgency ?? ''),
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    source: data.source === 'custom' ? 'custom' : 'catalog',
    visibility: data.visibility === 'private' ? 'private' : 'public',
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function fetchPublicSchemesOnce(): Promise<GovernmentScheme[]> {
  const path = 'schemes';
  try {
    const q = query(collection(db, path), where('visibility', '==', 'public'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => docToScheme(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribePublicSchemes(
  onData: (schemes: GovernmentScheme[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = 'schemes';
  const q = query(collection(db, path), where('visibility', '==', 'public'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => docToScheme(d.id, d.data() as Record<string, unknown>)));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export function subscribeOwnerSchemes(
  uid: string,
  onData: (schemes: GovernmentScheme[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = 'schemes';
  const q = query(collection(db, path), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => docToScheme(d.id, d.data() as Record<string, unknown>)));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export async function seedCatalogSchemesIfNeeded(user: User): Promise<number> {
  if (!user.emailVerified) {
    throw new Error('Verified Google email is required to write to the scheme database.');
  }
  const path = 'schemes';
  try {
    const existingSnap = await getDocs(
      query(collection(db, path), where('visibility', '==', 'public')),
    );
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const missing = INDIAN_GOVERNMENT_SCHEMES.filter((s) => !existingIds.has(s.id));
    if (missing.length === 0) return 0;

    const batch = writeBatch(db);
    for (const scheme of missing) {
      const sanitized = sanitizeSchemePayload({
        ...scheme,
        visibility: 'public',
      });
      batch.set(doc(db, path, scheme.id), {
        ...sanitized,
        ownerId: user.uid,
        source: 'catalog',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return missing.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function buildSchemeId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 7);
  const candidate = `custom-${slug || 'scheme'}-${suffix}`;
  return ID_REGEX.test(candidate) ? candidate.slice(0, 128) : `custom-${Date.now()}`;
}

export async function createCustomSchemeInDb(
  user: User,
  input: SchemeDraftInput,
): Promise<string> {
  const schemeId = buildSchemeId(input.name);
  const docPath = `schemes/${schemeId}`;
  const sanitized = sanitizeSchemePayload(input);

  try {
    await setDoc(doc(db, 'schemes', schemeId), {
      ...sanitized,
      ownerId: user.uid,
      source: 'custom',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return schemeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateSchemeInDb(
  schemeId: string,
  input: SchemeDraftInput,
): Promise<void> {
  const docPath = `schemes/${schemeId}`;
  const sanitized = sanitizeSchemePayload(input);
  try {
    await updateDoc(doc(db, 'schemes', schemeId), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function toggleSchemeVisibilityInDb(
  schemeId: string,
  visibility: 'public' | 'private',
): Promise<void> {
  const docPath = `schemes/${schemeId}`;
  try {
    await updateDoc(doc(db, 'schemes', schemeId), {
      visibility,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteSchemeFromDb(schemeId: string): Promise<void> {
  const docPath = `schemes/${schemeId}`;
  try {
    await deleteDoc(doc(db, 'schemes', schemeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function loadUserProfileFromDb(uid: string): Promise<EntrepreneurProfile | null> {
  const docPath = `users/${uid}/profile/entrepreneur`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'profile', 'entrepreneur'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      fullName: String(data.fullName ?? ''),
      casteCategory: data.casteCategory as EntrepreneurProfile['casteCategory'],
      gender: data.gender as EntrepreneurProfile['gender'],
      occupation: String(data.occupation ?? ''),
      annualIncome: Number(data.annualIncome ?? 0),
      state: String(data.state ?? ''),
      district: String(data.district ?? ''),
      areaType: data.areaType as EntrepreneurProfile['areaType'],
      businessStage: data.businessStage as EntrepreneurProfile['businessStage'],
      fundingNeeded: Number(data.fundingNeeded ?? 0),
      businessRequirement: String(data.businessRequirement ?? ''),
      hasUdyam: Boolean(data.hasUdyam),
      hasCasteCertificate: Boolean(data.hasCasteCertificate),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function saveUserProfileToDb(
  uid: string,
  profile: EntrepreneurProfile,
): Promise<void> {
  const docPath = `users/${uid}/profile/entrepreneur`;
  const ref = doc(db, 'users', uid, 'profile', 'entrepreneur');
  const payload = {
    fullName: clampString(profile.fullName, 'Entrepreneur', 2, 100),
    casteCategory: profile.casteCategory,
    gender: profile.gender,
    occupation: clampString(profile.occupation, 'Micro-Enterprise', 2, 120),
    annualIncome: Math.max(0, Math.min(100000000, Math.round(Number(profile.annualIncome) || 0))),
    state: clampString(profile.state, 'India', 2, 80),
    district: clampString(profile.district, 'District', 2, 80),
    areaType: profile.areaType,
    businessStage: profile.businessStage,
    fundingNeeded: Math.max(0, Math.min(1000000000, Math.round(Number(profile.fundingNeeded) || 0))),
    businessRequirement: clampString(
      profile.businessRequirement,
      'Business expansion and working capital.',
      5,
      1000,
    ),
    hasUdyam: Boolean(profile.hasUdyam),
    hasCasteCertificate: Boolean(profile.hasCasteCertificate),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}
