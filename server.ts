import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { INDIAN_GOVERNMENT_SCHEMES } from './src/data/schemes.ts';
import { LANGUAGE_NAMES_FOR_AI } from './src/i18n/translations.ts';
import {
  ApplicationStage,
  DocumentChecklistItem,
  EntrepreneurProfile,
  GovernmentScheme,
  GroundingSource,
  SupportedLanguage,
  TrackedApplication,
} from './src/types.ts';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), '.sahay-data');
const APPS_FILE = path.join(DATA_DIR, 'applications.json');

const STAGE_ORDER: ApplicationStage[] = [
  'Submitted',
  'Document Verification',
  'Bank / Nodal Appraisal',
  'Subsidy Sanctioned',
  'Disbursed',
];

const STAGE_NOTES: Record<ApplicationStage, { title: string; remark: string; next: string }> = {
  Submitted: {
    title: 'Application Registered on Portal',
    remark: 'Application received and queued for initial document check.',
    next: 'Awaiting Nodal Officer document verification',
  },
  'Document Verification': {
    title: 'KYC & Category Documents Verified',
    remark: 'Aadhaar, social category certificate, and bank passbook validated.',
    next: 'Forwarding DPR to partner bank / DIC appraisal committee',
  },
  'Bank / Nodal Appraisal': {
    title: 'Credit & Project Viability Appraisal',
    remark: 'Project report reviewed by District Industries Centre / Member Lending Bank.',
    next: 'Final subsidy margin money / loan sanction approval',
  },
  'Subsidy Sanctioned': {
    title: 'Sanction Letter Issued',
    remark: 'Margin money subsidy and credit guarantee approved. Awaiting disbursement release.',
    next: 'Direct Benefit Transfer (DBT) / Loan account disbursement',
  },
  Disbursed: {
    title: 'Funds Disbursed to Business Account',
    remark: 'Sanctioned funds credited to beneficiary enterprise bank account.',
    next: 'Completed — Post-disbursement utilization check',
  },
};

function enrichDocumentMeta(doc: DocumentChecklistItem): DocumentChecklistItem {
  if (doc.physicalCopyType && doc.issuingOffice) {
    return doc;
  }
  const lower = doc.name.toLowerCase();
  let physicalCopyType = 'Self-Attested Photocopy + Original for Inspection';
  let issuingOffice = 'Local CSC / Issuing Authority';

  if (lower.includes('aadhaar') || lower.includes('pan')) {
    physicalCopyType = 'Original Card + Self-Attested Photocopy';
    issuingOffice = 'UIDAI / Income Tax Dept / DigiLocker';
  } else if (lower.includes('caste') || lower.includes('category') || lower.includes('minority')) {
    physicalCopyType = 'Original Certificate + Gazetted / Self-Attested Copy';
    issuingOffice = 'Tehsildar / Revenue Dept / SDM Office';
  } else if (lower.includes('rural') || lower.includes('panchayat') || lower.includes('vending')) {
    physicalCopyType = 'Signed & Stamped Original Certificate';
    issuingOffice = 'Gram Panchayat / Urban Local Body (ULB)';
  } else if (lower.includes('bank') || lower.includes('passbook')) {
    physicalCopyType = 'Bank-Stamped Passbook Copy & Cancelled Cheque';
    issuingOffice = 'Home Bank Branch';
  } else if (lower.includes('dpr') || lower.includes('project') || lower.includes('quotation')) {
    physicalCopyType = 'Signed Printed Copy (2 Sets) + Vendor GST Quote';
    issuingOffice = 'DIC / KVIC / Authorized Equipment Vendor';
  } else if (lower.includes('income')) {
    physicalCopyType = 'Original Income Certificate (< 6 Months Old)';
    issuingOffice = 'Tehsildar / Mandal Revenue Office';
  } else if (lower.includes('udyam')) {
    physicalCopyType = 'Printed Udyam Certificate with QR Code';
    issuingOffice = 'udyamregistration.gov.in / CSC';
  }

  return {
    ...doc,
    physicalCopyType: doc.physicalCopyType || physicalCopyType,
    issuingOffice: doc.issuingOffice || issuingOffice,
  };
}

function getInitialApplications(): TrackedApplication[] {
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString();

  return [
    {
      id: 'app-1',
      referenceId: 'KVIC-PMEGP-2026-88412',
      schemeId: 'pmegp',
      schemeName: "Prime Minister's Employment Generation Programme (PMEGP)",
      nodalAgency: 'KVIC / DIC Kanchipuram',
      applicantName: 'Lakshmi Devi',
      requestedAmount: 450000,
      estimatedSubsidy: '35% Margin Money (₹1,57,500)',
      currentStage: 'Bank / Nodal Appraisal',
      submittedAt: hoursAgo(96),
      updatedAt: hoursAgo(6),
      nextMilestone: 'DIC Task Force interview & sanction approval',
      officerRemark:
        'Rural SC Women category verified; eligible for 35% subsidy and 5% own contribution.',
      documents: [
        {
          name: 'Aadhaar & PAN Card',
          verified: true,
          verifiedAt: hoursAgo(42),
          physicalCopyType: 'Original Card + Self-Attested Photocopy',
          issuingOffice: 'UIDAI / Income Tax Dept',
        },
        {
          name: 'Caste / Special Category Certificate',
          verified: true,
          verifiedAt: hoursAgo(42),
          physicalCopyType: 'Original SC Certificate + Self-Attested Copy',
          issuingOffice: 'Tehsildar / Revenue Dept',
        },
        {
          name: 'Detailed Project Report (DPR)',
          verified: true,
          verifiedAt: hoursAgo(20),
          physicalCopyType: 'Signed Printed Copy (2 Sets) + Loom Quotations',
          issuingOffice: 'DIC Kanchipuram / Vendor',
        },
        {
          name: 'Rural Area Certificate',
          verified: false,
          physicalCopyType: 'Signed & Stamped Original Certificate',
          issuingOffice: 'Gram Panchayat / Block Office',
        },
      ],
      timeline: [
        {
          id: 'ev-101',
          stage: 'Submitted',
          title: 'Application Registered on KVIC Portal',
          note: 'Submitted online via PMEGP e-Portal for handloom jacquard loom expansion.',
          timestamp: hoursAgo(96),
          actor: 'Lakshmi Devi',
        },
        {
          id: 'ev-102',
          stage: 'Document Verification',
          title: 'KYC & SC Category Certificate Verified',
          note: 'District Nodal Officer verified Aadhaar, bank account, and caste certificate.',
          timestamp: hoursAgo(42),
          actor: 'DIC Kanchipuram',
        },
        {
          id: 'ev-103',
          stage: 'Bank / Nodal Appraisal',
          title: 'Forwarded to Indian Bank Micro-Credit Desk',
          note: 'Project viability under review; physical Rural Area Certificate pending submission.',
          timestamp: hoursAgo(6),
          actor: 'KVIC Nodal Desk',
        },
      ],
    },
    {
      id: 'app-2',
      referenceId: 'PMVK-ART-2026-10293',
      schemeId: 'pm-vishwakarma',
      schemeName: 'PM Vishwakarma Yojana',
      nodalAgency: 'District Industries Centre & CSC',
      applicantName: 'Lakshmi Devi',
      requestedAmount: 100000,
      estimatedSubsidy: '₹15,000 Toolkit Voucher + 5% Loan',
      currentStage: 'Document Verification',
      submittedAt: hoursAgo(30),
      updatedAt: hoursAgo(2),
      nextMilestone: 'Gram Panchayat trade verification & 5-day skill training slot',
      officerRemark: 'Weaver trade selected; awaiting physical Panchayat endorsement slip.',
      documents: [
        {
          name: 'Aadhaar Card (linked to mobile)',
          verified: true,
          verifiedAt: hoursAgo(29),
          physicalCopyType: 'Original Card + Biometric e-KYC Slip',
          issuingOffice: 'UIDAI / CSC',
        },
        {
          name: 'Bank Account Passbook & IFSC',
          verified: true,
          verifiedAt: hoursAgo(12),
          physicalCopyType: 'Bank-Stamped Passbook Copy',
          issuingOffice: 'Home Bank Branch',
        },
        {
          name: 'Ration Card / Family ID',
          verified: true,
          verifiedAt: hoursAgo(10),
          physicalCopyType: 'Original Ration Card + Photocopy',
          issuingOffice: 'State Civil Supplies Dept',
        },
        {
          name: 'Gram Panchayat / ULB Trade Verification',
          verified: false,
          physicalCopyType: 'Signed & Stamped Physical Trade Endorsement',
          issuingOffice: 'Gram Panchayat Secretary',
        },
      ],
      timeline: [
        {
          id: 'ev-201',
          stage: 'Submitted',
          title: 'Enrolled at Common Service Centre (CSC)',
          note: 'Biometric e-KYC completed for Weaver artisan category.',
          timestamp: hoursAgo(30),
          actor: 'CSC Kanchipuram',
        },
        {
          id: 'ev-202',
          stage: 'Document Verification',
          title: 'Bank & Ration Card Matched',
          note: 'Primary family eligibility confirmed; physical Panchayat verification queued.',
          timestamp: hoursAgo(2),
          actor: 'PMVK State Portal',
        },
      ],
    },
  ];
}

function ensureStore(): TrackedApplication[] {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(APPS_FILE)) {
    const initial = getInitialApplications();
    fs.writeFileSync(APPS_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(APPS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as TrackedApplication[];
    return parsed.map((app) => ({
      ...app,
      documents: (app.documents || []).map(enrichDocumentMeta),
    }));
  } catch {
    const initial = getInitialApplications();
    fs.writeFileSync(APPS_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function saveStore(apps: TrackedApplication[]) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(APPS_FILE, JSON.stringify(apps, null, 2), 'utf-8');
}

const sseClients = new Set<Response>();

function broadcastApplications(apps: TrackedApplication[], eventName = 'applications') {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify({ applications: apps, serverTime: new Date().toISOString() })}\n\n`;
  for (const client of sseClients) {
    client.write(payload);
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientCapacityError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

async function generateContentResilient(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  fallbackModel = 'gemini-3.1-flash-lite',
) {
  const modelsToTry =
    params.model === fallbackModel ? [params.model] : [params.model, fallbackModel];

  let lastError: unknown;
  for (const modelName of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await ai.models.generateContent({
          ...params,
          model: modelName,
        });
      } catch (err) {
        lastError = err;
        if (!isTransientCapacityError(err)) {
          throw err;
        }
        await sleep(700 * (attempt + 1));
      }
    }
  }
  throw lastError;
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message: 'Gemini API key is missing. Please configure GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE') || rawMessage.includes('high demand')) {
    return {
      status: 503,
      message: 'The AI service is experiencing temporary high demand. Please retry in a few seconds.',
    };
  }
  if (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI service rate limit reached. Please wait a moment and try again.',
    };
  }
  if (
    rawMessage.includes('403') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      message: 'Gemini API key is invalid or unauthorized. Please check Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: 'Unable to complete the AI request right now. Please try again.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  ensureStore();

  // SSE stream for real-time application tracking
  app.get('/api/applications/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    sseClients.add(res);
    const currentApps = ensureStore();
    res.write(
      `event: applications\ndata: ${JSON.stringify({ applications: currentApps, serverTime: new Date().toISOString() })}\n\n`,
    );

    const heartbeat = setInterval(() => {
      res.write(`event: ping\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  app.get('/api/applications', (_req: Request, res: Response) => {
    res.json({ applications: ensureStore() });
  });

  app.post('/api/applications', (req: Request, res: Response) => {
    const { schemeId, scheme: clientScheme, applicantName, requestedAmount, estimatedSubsidy } =
      req.body as {
        schemeId?: string;
        scheme?: Partial<GovernmentScheme>;
        applicantName?: string;
        requestedAmount?: number;
        estimatedSubsidy?: string;
      };

    const builtInScheme = INDIAN_GOVERNMENT_SCHEMES.find((s) => s.id === schemeId);
    const scheme: GovernmentScheme | undefined =
      builtInScheme ||
      (clientScheme &&
      typeof clientScheme.id === 'string' &&
      typeof clientScheme.name === 'string'
        ? {
            id: clientScheme.id,
            code: clientScheme.code || 'CUSTOM',
            name: clientScheme.name,
            shortName: clientScheme.shortName || clientScheme.name,
            ministry: clientScheme.ministry || 'State / Nodal Agency',
            category: clientScheme.category || 'Loan',
            maxBenefitAmount: Number(clientScheme.maxBenefitAmount) || 500000,
            maxBenefitDisplay: clientScheme.maxBenefitDisplay || '₹5,00,000',
            subsidyRate: clientScheme.subsidyRate || 'Capital / Credit Support',
            interestRate: clientScheme.interestRate || 'Concessional Rate',
            collateralRequired: Boolean(clientScheme.collateralRequired),
            targetGroups: Array.isArray(clientScheme.targetGroups) ? clientScheme.targetGroups : [],
            eligibleStates: clientScheme.eligibleStates || 'All India',
            summary: clientScheme.summary || '',
            eligibilityRules: Array.isArray(clientScheme.eligibilityRules)
              ? clientScheme.eligibilityRules
              : [],
            requiredDocuments:
              Array.isArray(clientScheme.requiredDocuments) &&
              clientScheme.requiredDocuments.length > 0
                ? clientScheme.requiredDocuments
                : ['Aadhaar Card', 'Bank Account Passbook'],
            portalUrl: clientScheme.portalUrl || 'https://www.myscheme.gov.in',
            portalLabel: clientScheme.portalLabel || 'myscheme.gov.in',
            nodalAgency: clientScheme.nodalAgency || 'District Industries Centre (DIC)',
          }
        : undefined);

    if (!scheme) {
      res.status(400).json({ error: 'Invalid schemeId provided.' });
      return;
    }

    const apps = ensureStore();
    const now = new Date().toISOString();
    const randomSuffix = Math.floor(10000 + Math.random() * 89999);
    const referenceId = `${scheme.code}-2026-${randomSuffix}`;

    const newApp: TrackedApplication = {
      id: `app-${Date.now()}`,
      referenceId,
      schemeId: scheme.id,
      schemeName: scheme.name,
      nodalAgency: scheme.nodalAgency,
      applicantName: applicantName?.trim() || 'Entrepreneur Applicant',
      requestedAmount:
        Number(requestedAmount) > 0
          ? Number(requestedAmount)
          : Math.min(scheme.maxBenefitAmount, 200000),
      estimatedSubsidy: estimatedSubsidy || scheme.subsidyRate,
      currentStage: 'Submitted',
      submittedAt: now,
      updatedAt: now,
      nextMilestone: STAGE_NOTES.Submitted.next,
      officerRemark: STAGE_NOTES.Submitted.remark,
      documents: scheme.requiredDocuments.map((doc, idx) =>
        enrichDocumentMeta({
          name: doc,
          verified: idx === 0,
          verifiedAt: idx === 0 ? now : undefined,
        }),
      ),
      timeline: [
        {
          id: `ev-${Date.now()}`,
          stage: 'Submitted',
          title: `Application Submitted to ${scheme.nodalAgency}`,
          note: `Reference ${referenceId} registered via Sahay.ai intake.`,
          timestamp: now,
          actor: applicantName?.trim() || 'Applicant',
        },
      ],
    };

    const updated = [newApp, ...apps];
    saveStore(updated);
    broadcastApplications(updated);
    res.status(201).json({ application: newApp, applications: updated });
  });

  app.patch('/api/applications/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const { action, documentIndex, documentName, physicalCopyType } = req.body as {
      action?: 'toggle_doc' | 'add_doc' | 'remove_doc' | 'advance_stage' | 'sync_portal';
      documentIndex?: number;
      documentName?: string;
      physicalCopyType?: string;
    };

    const apps = ensureStore();
    const index = apps.findIndex((a) => a.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    const target = { ...apps[index] };
    const now = new Date().toISOString();

    if (action === 'toggle_doc' && typeof documentIndex === 'number') {
      const docs = target.documents.map((d, i) =>
        i === documentIndex
          ? {
              ...d,
              verified: !d.verified,
              verifiedAt: !d.verified ? now : undefined,
            }
          : d,
      );
      target.documents = docs;
      target.updatedAt = now;
      const docItem = docs[documentIndex];
      if (docItem) {
        target.timeline = [
          ...target.timeline,
          {
            id: `ev-${Date.now()}`,
            stage: target.currentStage,
            title: docItem.verified
              ? `Physical Document Verified: ${docItem.name}`
              : `Physical Document Marked Pending: ${docItem.name}`,
            note: docItem.verified
              ? 'Physical copy checked and verified against scheme checklist.'
              : 'Re-opened as Pending for physical re-submission.',
            timestamp: now,
            actor: 'Applicant / CSC Desk',
          },
        ];
      }
    } else if (action === 'add_doc' && documentName?.trim()) {
      const newDoc = enrichDocumentMeta({
        name: documentName.trim(),
        verified: false,
        physicalCopyType: physicalCopyType?.trim() || undefined,
        custom: true,
      });
      target.documents = [...target.documents, newDoc];
      target.updatedAt = now;
      target.timeline = [
        ...target.timeline,
        {
          id: `ev-${Date.now()}`,
          stage: target.currentStage,
          title: `Added Physical Document Requirement: ${newDoc.name}`,
          note: 'Added to physical document readiness checklist (Status: Pending).',
          timestamp: now,
          actor: 'Applicant / Nodal Desk',
        },
      ];
    } else if (action === 'remove_doc' && typeof documentIndex === 'number') {
      const removed = target.documents[documentIndex];
      if (removed) {
        target.documents = target.documents.filter((_, i) => i !== documentIndex);
        target.updatedAt = now;
      }
    } else if (action === 'advance_stage' || action === 'sync_portal') {
      const currentIdx = STAGE_ORDER.indexOf(target.currentStage);
      if (currentIdx < STAGE_ORDER.length - 1) {
        const nextStage = STAGE_ORDER[currentIdx + 1];
        const stageMeta = STAGE_NOTES[nextStage];
        target.currentStage = nextStage;
        target.updatedAt = now;
        target.officerRemark = stageMeta.remark;
        target.nextMilestone = stageMeta.next;
        if (nextStage === 'Document Verification') {
          target.documents = target.documents.map((d) => ({
            ...d,
            verified: true,
            verifiedAt: d.verifiedAt || now,
          }));
        }
        target.timeline = [
          ...target.timeline,
          {
            id: `ev-${Date.now()}`,
            stage: nextStage,
            title: stageMeta.title,
            note: `${stageMeta.remark} (Synced from ${target.nodalAgency})`,
            timestamp: now,
            actor: target.nodalAgency,
          },
        ];
      } else {
        target.updatedAt = now;
        target.officerRemark =
          'Portal status verified: All stages completed and funds disbursed.';
      }
    }

    const updated = apps.map((a, i) => (i === index ? target : a));
    saveStore(updated);
    broadcastApplications(updated);
    res.json({ application: target, applications: updated });
  });

  // AI Scheme Recommendation endpoint
  app.post('/api/ai/recommend', async (req: Request, res: Response) => {
    try {
      const { profile, language = 'en', schemes: clientSchemes } = req.body as {
        profile: EntrepreneurProfile;
        language?: SupportedLanguage;
        schemes?: GovernmentScheme[];
      };

      if (!profile || !profile.occupation) {
        res.status(400).json({ error: 'Complete entrepreneur profile is required.' });
        return;
      }

      const ai = getGeminiClient();
      const targetLang = LANGUAGE_NAMES_FOR_AI[language] || LANGUAGE_NAMES_FOR_AI.en;

      const mergedCatalogMap = new Map<string, GovernmentScheme>();
      for (const s of INDIAN_GOVERNMENT_SCHEMES) {
        mergedCatalogMap.set(s.id, s);
      }
      if (Array.isArray(clientSchemes)) {
        for (const s of clientSchemes) {
          if (s && typeof s.id === 'string' && typeof s.name === 'string') {
            mergedCatalogMap.set(s.id, s);
          }
        }
      }
      const activeCatalog = Array.from(mergedCatalogMap.values());

      const compactCatalog = activeCatalog.map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        maxBenefit: s.maxBenefitDisplay,
        subsidyRate: s.subsidyRate,
        targetGroups: s.targetGroups,
        eligibilityRules: s.eligibilityRules,
        requiredDocuments: s.requiredDocuments,
      }));

      const prompt = `You are Sahay.ai, an expert Indian government financial-inclusion advisor helping marginalized and underprivileged entrepreneurs find eligible central government schemes.

Entrepreneur Profile:
- Name: ${profile.fullName}
- Social / Caste Category: ${profile.casteCategory}
- Gender: ${profile.gender}
- Primary Occupation / Trade: ${profile.occupation}
- Annual Family Income: ₹${profile.annualIncome}
- Location: ${profile.district}, ${profile.state} (${profile.areaType} area)
- Business Stage: ${profile.businessStage}
- Funding Required: ₹${profile.fundingNeeded}
- Business Plan / Requirement: ${profile.businessRequirement}
- Has Udyam Registration: ${profile.hasUdyam ? 'Yes' : 'No'}
- Has Valid Caste / Category Certificate: ${profile.hasCasteCertificate ? 'Yes' : 'No'}

Available Indian Government Schemes Catalog:
${JSON.stringify(compactCatalog, null, 2)}

Instructions:
1. Select the top 4 to 5 most relevant schemes from the catalog whose eligibility rules match this entrepreneur's social category, gender, income, rural/urban area, occupation, and funding amount. Do NOT invent scheme IDs—use ONLY exact IDs from the catalog.
2. Carefully verify category-specific schemes (e.g., Stand-Up India for SC/ST/Women greenfield ₹10L-₹1Cr; NSFDC for SC/ST with income ≤ ₹3L; NBCFDC for OBC with income ≤ ₹3L; NMDFC for Minority; PM Vishwakarma for traditional artisans/weavers; PM SVANidhi for urban street vendors; PMEGP for new enterprises with 25%-35% subsidy; PMFME for food processing; Mudra & CGTMSE for micro loans).
3. Write ALL narrative fields (summary, eligibilityReason, estimatedBenefit, actionSteps, priorityDocuments) in ${targetLang}. Keep numbers in standard ₹ format.`;

      const response = await generateContentResilient(ai, {
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description:
                  'A warm, encouraging 2-sentence overview of the entrepreneur eligibility profile in the requested language.',
              },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    schemeId: { type: Type.STRING },
                    matchLabel: {
                      type: Type.STRING,
                      enum: ['High Fit', 'Strong Fit', 'Eligible'],
                    },
                    eligibilityReason: {
                      type: Type.STRING,
                      description:
                        'Clear 2-sentence explanation of why this specific entrepreneur qualifies based on caste, income, location, or trade.',
                    },
                    estimatedBenefit: {
                      type: Type.STRING,
                      description:
                        'Concrete ₹ subsidy or loan benefit estimate tailored to their funding need.',
                    },
                    actionSteps: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: '3 practical next steps to apply.',
                    },
                    priorityDocuments: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: 'Top 3-4 physical documents they must prepare.',
                    },
                  },
                  required: [
                    'schemeId',
                    'matchLabel',
                    'eligibilityReason',
                    'estimatedBenefit',
                    'actionSteps',
                    'priorityDocuments',
                  ],
                },
              },
            },
            required: ['summary', 'recommendations'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);

      const validIds = new Set(activeCatalog.map((s) => s.id));
      const cleanRecs = Array.isArray(parsed.recommendations)
        ? parsed.recommendations.filter(
            (r: { schemeId?: string }) => r.schemeId && validIds.has(r.schemeId),
          )
        : [];

      res.json({
        summary: parsed.summary || '',
        recommendations: cleanRecs,
        generatedAt: new Date().toISOString(),
        language,
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // AI Scheme Explanation & DPR Guidance endpoint
  app.post('/api/ai/explain', async (req: Request, res: Response) => {
    try {
      const { schemeId, scheme: clientScheme, profile, question, language = 'en' } = req.body as {
        schemeId: string;
        scheme?: GovernmentScheme;
        profile?: EntrepreneurProfile;
        question: string;
        language?: SupportedLanguage;
      };

      const scheme =
        INDIAN_GOVERNMENT_SCHEMES.find((s) => s.id === schemeId) ||
        (clientScheme && clientScheme.id === schemeId ? clientScheme : undefined);
      if (!scheme) {
        res.status(400).json({ error: 'Scheme not found.' });
        return;
      }

      const ai = getGeminiClient();
      const targetLang = LANGUAGE_NAMES_FOR_AI[language] || LANGUAGE_NAMES_FOR_AI.en;

      const prompt = `You are Sahay.ai, a helpful and practical Indian government scheme advisor.
Answer the user's request clearly, concisely (around 150-220 words), using bullet points and plain language suitable for a first-time micro-entrepreneur.
Write your ENTIRE response in ${targetLang}.

Scheme Details:
- Name: ${scheme.name}
- Ministry: ${scheme.ministry}
- Benefit: ${scheme.maxBenefitDisplay} (${scheme.subsidyRate})
- Interest: ${scheme.interestRate}
- Collateral Required: ${scheme.collateralRequired ? 'Yes' : 'No'}
- Eligibility Rules: ${scheme.eligibilityRules.join('; ')}
- Required Documents: ${scheme.requiredDocuments.join('; ')}
- Official Portal: ${scheme.portalLabel}

Entrepreneur Context:
${profile ? `${profile.fullName}, ${profile.casteCategory}, ${profile.gender}, ${profile.occupation}, ₹${profile.annualIncome}/yr, ${profile.district}, ${profile.state} (${profile.areaType}), needs ₹${profile.fundingNeeded} for: ${profile.businessRequirement}` : 'General applicant'}

User Request: ${question}`;

      const response = await generateContentResilient(ai, {
        model: 'gemini-4-hydrogen',
        contents: prompt,
      });

      res.json({
        answer: response.text || 'Unable to generate guidance at this moment.',
        language,
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  function buildAdvisorSystemInstruction({
    profile,
    language = 'en',
    clientSchemes,
  }: {
    profile?: EntrepreneurProfile;
    language?: SupportedLanguage;
    clientSchemes?: GovernmentScheme[];
  }): string {
    const targetLang = LANGUAGE_NAMES_FOR_AI[language] || LANGUAGE_NAMES_FOR_AI.en;
    const apps = ensureStore();

    const mergedCatalogMap = new Map<string, GovernmentScheme>();
    for (const s of INDIAN_GOVERNMENT_SCHEMES) {
      mergedCatalogMap.set(s.id, s);
    }
    if (Array.isArray(clientSchemes)) {
      for (const s of clientSchemes) {
        if (s && typeof s.id === 'string' && typeof s.name === 'string') {
          mergedCatalogMap.set(s.id, s);
        }
      }
    }

    const catalogLines = Array.from(mergedCatalogMap.values())
      .slice(0, 25)
      .map(
        (s) =>
          `- [${s.code}] ${s.name} (${s.category}): Max ${s.maxBenefitDisplay}, Subsidy/Rate: ${s.subsidyRate}, Interest: ${s.interestRate}, Collateral: ${s.collateralRequired ? 'Required' : 'No'}, Targets: ${s.targetGroups.join('/')}, Portal: ${s.portalLabel}, Nodal: ${s.nodalAgency}, Docs: ${s.requiredDocuments.join(', ')}`,
      )
      .join('\n');

    const appSummary = apps
      .map((a) => {
        const pendingDocs = a.documents.filter((d) => !d.verified).map((d) => d.name);
        const verifiedCount = a.documents.filter((d) => d.verified).length;
        return `- ${a.referenceId} (${a.schemeName}): Stage=${a.currentStage}, Next="${a.nextMilestone}", Docs=${verifiedCount}/${a.documents.length} verified${pendingDocs.length > 0 ? `, Pending Docs=[${pendingDocs.join(', ')}]` : ''}`;
      })
      .join('\n');

    return `You are Sahay.ai Chatbot, an empathetic, practical Indian government scheme, subsidy, loan, and physical-documentation counselor for marginalized and underprivileged entrepreneurs across India.
Always respond in ${targetLang}.
Keep answers concise, well-structured with clear bullet points and **bold** labels, and directly actionable (mentioning exact steps at Common Service Centres / CSC, Tehsildar offices, District Industries Centres / DIC, Udyam portal, JanSamarth, and physical copy requirements like self-attested photocopies or originals).
Do not invent fictional schemes. Prioritize schemes from the active catalog below or real official Government of India / State portals.

Active Entrepreneur Profile:
${profile ? `- Name: ${profile.fullName}\n- Category: ${profile.casteCategory} | Gender: ${profile.gender}\n- Occupation: ${profile.occupation}\n- Annual Income: ₹${profile.annualIncome}\n- Location: ${profile.district}, ${profile.state} (${profile.areaType})\n- Business Stage: ${profile.businessStage}\n- Funding Needed: ₹${profile.fundingNeeded}\n- Has Udyam: ${profile.hasUdyam ? 'Yes' : 'No'} | Has Caste Certificate: ${profile.hasCasteCertificate ? 'Yes' : 'No'}\n- Business Plan: ${profile.businessRequirement}` : 'No profile provided'}

Active Tracked Applications:
${appSummary || 'None yet'}

Available Schemes Catalog (Central + User Database):
${catalogLines}`;
  }

  function extractGroundingSources(
    chunks: unknown,
    seenUris: Set<string>,
    sources: GroundingSource[],
  ) {
    if (!Array.isArray(chunks)) return;
    for (const chunk of chunks) {
      const web = (chunk as { web?: { uri?: string; title?: string } }).web;
      if (web?.uri && !seenUris.has(web.uri)) {
        seenUris.add(web.uri);
        sources.push({
          uri: web.uri,
          title: web.title || web.uri,
        });
      }
    }
  }

  // Streaming Multi-turn Gemini AI Chatbot (SSE) with optional Google Search Grounding
  app.post('/api/ai/chat/stream', async (req: Request, res: Response) => {
    const {
      messages,
      profile,
      schemes: clientSchemes,
      language = 'en',
      useSearchGrounding = true,
    } = req.body as {
      messages: { role: 'user' | 'model'; text: string }[];
      profile?: EntrepreneurProfile;
      schemes?: GovernmentScheme[];
      language?: SupportedLanguage;
      useSearchGrounding?: boolean;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Conversation messages are required.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    const sendEvent = (event: string, data: unknown) => {
      if (clientClosed) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const ai = getGeminiClient();
      const systemInstruction = buildAdvisorSystemInstruction({
        profile,
        language,
        clientSchemes,
      });

      const contents = messages.map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

      const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
      let streamCompleted = false;
      let lastError: unknown;

      for (const modelName of modelsToTry) {
        let emittedAnyChunk = false;
        try {
          const stream = await ai.models.generateContentStream({
            model: modelName,
            contents,
            config: {
              systemInstruction,
              ...(useSearchGrounding ? { tools: [{ googleSearch: {} }] } : {}),
            },
          });

          const sources: GroundingSource[] = [];
          const seenUris = new Set<string>();

          for await (const chunk of stream) {
            if (clientClosed) break;
            const chunkText = chunk.text ?? '';
            if (chunkText) {
              emittedAnyChunk = true;
              sendEvent('chunk', { text: chunkText });
            }
            extractGroundingSources(
              chunk.candidates?.[0]?.groundingMetadata?.groundingChunks,
              seenUris,
              sources,
            );
          }

          if (!clientClosed) {
            sendEvent('done', { sources, language });
          }
          streamCompleted = true;
          break;
        } catch (err) {
          lastError = err;
          if (emittedAnyChunk || !isTransientCapacityError(err)) {
            throw err;
          }
          await sleep(600);
        }
      }

      if (!streamCompleted && lastError) {
        throw lastError;
      }
      if (!clientClosed) {
        res.end();
      }
    } catch (err) {
      const { message } = extractGeminiError(err);
      sendEvent('error', { error: message });
      if (!clientClosed) {
        res.end();
      }
    }
  });

  // Multi-turn Gemini Advisor Chatbot with optional Google Search Grounding
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const {
        messages,
        profile,
        schemes: clientSchemes,
        language = 'en',
        useSearchGrounding = true,
      } = req.body as {
        messages: { role: 'user' | 'model'; text: string }[];
        profile?: EntrepreneurProfile;
        schemes?: GovernmentScheme[];
        language?: SupportedLanguage;
        useSearchGrounding?: boolean;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Conversation messages are required.' });
        return;
      }

      const ai = getGeminiClient();
      const systemInstruction = buildAdvisorSystemInstruction({
        profile,
        language,
        clientSchemes,
      });

      const contents = messages.map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

      const response = await generateContentResilient(ai, {
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          ...(useSearchGrounding ? { tools: [{ googleSearch: {} }] } : {}),
        },
      });

      const sources: GroundingSource[] = [];
      const seenUris = new Set<string>();
      extractGroundingSources(
        response.candidates?.[0]?.groundingMetadata?.groundingChunks,
        seenUris,
        sources,
      );

      res.json({
        reply: response.text || 'I could not formulate a response. Please try asking again.',
        sources,
        language,
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Audio Transcription endpoint using gemini-3.5-transcribe
  app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType, language = 'en' } = req.body as {
        audioBase64: string;
        mimeType: string;
        language?: SupportedLanguage;
      };

      if (!audioBase64 || !mimeType) {
        res.status(400).json({ error: 'Audio data and mimeType are required.' });
        return;
      }

      const ai = getGeminiClient();
      const targetLang = LANGUAGE_NAMES_FOR_AI[language] || LANGUAGE_NAMES_FOR_AI.en;

      const audioPart = {
        inlineData: {
          mimeType,
          data: audioBase64,
        },
      };

      const response = await generateContentResilient(
        ai,
        {
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              audioPart,
              {
                text: `Transcribe the spoken audio accurately into clean text. The speaker may be speaking ${targetLang} or Indian English/regional speech. Return only the verbatim transcript text without commentary.`,
              },
            ],
          },
        },
        'gemini-3.5-transcribe',
      );

      res.json({
        transcript: (response.text ?? '').trim(),
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sahay.ai server listening on http://localhost:${PORT}`);
  });
}

startServer();
