export type SupportedLanguage = 'en' | 'hi' | 'ta' | 'bn' | 'te' | 'mr';

export type CasteCategory = 'SC' | 'ST' | 'OBC' | 'General' | 'Minority' | 'EWS';
export type GenderOption = 'Female' | 'Male' | 'Other';
export type AreaType = 'Rural' | 'Urban';
export type BusinessStage = 'Idea' | 'New Enterprise' | 'Existing MSME';

export interface EntrepreneurProfile {
  fullName: string;
  casteCategory: CasteCategory;
  gender: GenderOption;
  occupation: string;
  annualIncome: number;
  state: string;
  district: string;
  areaType: AreaType;
  businessStage: BusinessStage;
  fundingNeeded: number;
  businessRequirement: string;
  hasUdyam: boolean;
  hasCasteCertificate: boolean;
}

export type SchemeCategory = 'Loan' | 'Capital Subsidy' | 'Artisan & Vendor' | 'Credit Guarantee';

export interface GovernmentScheme {
  id: string;
  code: string;
  name: string;
  shortName: string;
  ministry: string;
  category: SchemeCategory;
  maxBenefitAmount: number;
  maxBenefitDisplay: string;
  subsidyRate: string;
  interestRate: string;
  collateralRequired: boolean;
  targetGroups: string[];
  eligibleStates: string;
  summary: string;
  eligibilityRules: string[];
  requiredDocuments: string[];
  portalUrl: string;
  portalLabel: string;
  nodalAgency: string;
  ownerId?: string;
  source?: 'catalog' | 'custom';
  visibility?: 'public' | 'private';
  createdAt?: string;
  updatedAt?: string;
}

export interface SchemeRecommendation {
  schemeId: string;
  matchLabel: 'High Fit' | 'Strong Fit' | 'Eligible';
  eligibilityReason: string;
  estimatedBenefit: string;
  actionSteps: string[];
  priorityDocuments: string[];
}

export interface AIRecommendationResponse {
  summary: string;
  recommendations: SchemeRecommendation[];
  generatedAt: string;
  language: SupportedLanguage;
}

export type ApplicationStage =
  | 'Submitted'
  | 'Document Verification'
  | 'Bank / Nodal Appraisal'
  | 'Subsidy Sanctioned'
  | 'Disbursed';

export interface DocumentChecklistItem {
  name: string;
  verified: boolean;
  physicalCopyType?: string;
  issuingOffice?: string;
  verifiedAt?: string;
  custom?: boolean;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  sources?: GroundingSource[];
}

export interface ApplicationEvent {
  id: string;
  stage: ApplicationStage;
  title: string;
  note: string;
  timestamp: string;
  actor: string;
}

export interface TrackedApplication {
  id: string;
  referenceId: string;
  schemeId: string;
  schemeName: string;
  nodalAgency: string;
  applicantName: string;
  requestedAmount: number;
  estimatedSubsidy: string;
  currentStage: ApplicationStage;
  submittedAt: string;
  updatedAt: string;
  nextMilestone: string;
  officerRemark: string;
  documents: DocumentChecklistItem[];
  timeline: ApplicationEvent[];
}
