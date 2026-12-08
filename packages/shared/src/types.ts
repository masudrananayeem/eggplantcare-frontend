export type Prediction = {
  classId: string;
  disease: string;
  confidence: number;
};

export type MemberOutput = {
  name: string;
  probabilities: Record<string, number>;
};

export type ScanModelInfo = {
  bundleId: string;
  /** Profile inside the bundle (inference service v2), e.g. "t3_uniform". */
  profile?: string;
  regime?: string;
  checkpointPolicy?: string;
  seed?: number;
  inputSize?: number;
  manifestSha256?: string;
  dummy?: boolean;
};

export type ScanResult = {
  id: string;
  disease: string;
  classId: string;
  confidence: number;
  topPredictions: Prediction[];
  /** Fused probability for every class (contract v2). Null for legacy records. */
  probabilities?: Record<string, number> | null;
  /** Per-backbone probabilities (contract v2). */
  members?: MemberOutput[];
  fusionMethod?: string | null;
  model?: ScanModelInfo | null;
  /** Registered model that produced the result ("environment-default" without a registry). */
  modelId?: string;
  registryModel?: { id: string; name: string; version: string; profile: string | null } | null;
  contractVersion?: string;
  inferenceMs?: number | null;
  createdAt: string;
  /** Firebase Storage path (IMAGE_STORAGE="firebase"); null when the photo was not stored. */
  imagePath?: string | null;
  /** Small browser-made JPEG preview (direct-upload mode). */
  thumbnail?: string | null;
  /** SHA-256 of the analyzed file — lets you prove app images never entered thesis datasets. */
  imageSha256?: string;
  /** What the user said about this prediction (user-reported, not a verified label). */
  feedback?: ScanFeedback | null;
  status: "completed";
};

export type FeedbackVerdict = "correct" | "wrong";
export type ScanFeedback = {
  verdict: FeedbackVerdict;
  /** For "wrong": the class the user believes it is, or "unsure". */
  actualClass: string | null;
  note: string;
  at: string;
};

/** Admin console → Admins tab. */
export type AdminAccount = {
  uid: string;
  email: string;
  displayName: string;
  createdAt: string | null;
  lastSignInAt: string | null;
  disabled: boolean;
};
export type AdminEvent = { id: string; action: string; targetEmail: string; by: string; at: string };
export type AdminList = { admins: AdminAccount[]; events: AdminEvent[]; me: string };

/** Admin console → Overview insights (from the Worker). */
export type DailyScans = { date: string; total: number; byClass: Record<string, number> };
export type AdminInsights = {
  days: DailyScans[];
  rangeTotal: number;
  truncated: boolean;
  feedback: {
    correct: number;
    wrong: number;
    total: number;
    byPredicted: Record<string, { correct: number; wrong: number }>;
    reportedActual: Record<string, number>;
  };
  generatedAt: string;
};

export type ScanRecord = ScanResult & {
  userId: string;
};

export type DashboardStats = {
  totalScans: number;
  classCounts: Record<string, number>;
  recentScans: ScanRecord[];
};

export type HealthStatus = {
  ok: boolean;
  service: string;
  version?: string;
  /** Release of the published Worker, e.g. "9.4.0" (missing before 9.4). */
  release?: string;
  aiConfigured: boolean;
  modelSource?: "registry" | "environment" | null;
  activeModelId?: string | null;
  registry?: "active" | "empty" | "unavailable" | "not_configured";
  databaseConfigured: boolean;
  storageConfigured?: boolean;
  /** "firebase" = photos stored in Firebase Storage; "none" = sent directly and not stored. */
  imageStorage?: "firebase" | "none";
  rateLimited?: boolean;
  classOrder?: string[];
  contractVersion?: string;
};

export type EvaluationRow = {
  label: string;
  cohort: string;
  accuracy: number | null;
  macroF1: number | null;
  auc: number | null;
  note: string;
};

export type FusionMethod = "uniform_soft_voting" | "weighted_soft_voting" | "single_model";

/** Public registry entry of a trained model (what the app shows). */
export type RegisteredModel = {
  id: string;
  name: string;
  version: string;
  description: string;
  descriptionBn: string;
  status: "active" | "standby" | "retired";
  thesisRole: "primary" | "comparison" | "other";
  architecture: "ensemble" | "single";
  members: string[];
  fusionMethod: FusionMethod;
  profile: string | null;
  regime: string;
  checkpointPolicy: string;
  seed: number | null;
  inputSize: number | null;
  classOrder: string[];
  evaluation: EvaluationRow[];
  notes: string;
  createdAt: string;
  updatedAt: string;
  activatedAt: string | null;
};

/** Live details reported by the inference service (bundle hashes, preprocessing). */
export type LiveBundleInfo = {
  bundleId?: string;
  dummy?: boolean;
  profile?: string;
  profileLabel?: string;
  defaultProfile?: string;
  profiles?: { id?: string; label?: string; members?: (string | undefined)[] }[];
  regime?: string;
  checkpointPolicy?: string;
  seed?: number;
  classOrder?: string[];
  fusionMethod?: string;
  fusionWeights?: Record<string, number>;
  inputSize?: number;
  resizeMode?: string;
  padRGB?: number[];
  manifestSha256?: string;
  freezeRecordSha256?: string;
  createdAt?: string;
  members?: { name?: string; sha256?: string }[];
};

export type LiveModelInfo = {
  configured: boolean;
  reachable?: boolean;
  source?: "registry" | "environment" | null;
  registry?: string;
  /** Registry entry of the active model (null when the Worker env model is used). */
  active?: RegisteredModel | null;
  info?: LiveBundleInfo;
};

/** Admin view: registry entry + endpoint summary (tokens are never returned). */
export type AdminModel = RegisteredModel & {
  updatedBy: string;
  endpointMode: "default" | "custom";
  endpoint: { mode: "default" | "custom"; url: string | null; hasToken: boolean; hasHfToken: boolean };
};

export type ModelEvent = { id?: string; action: string; modelId: string; by: string; at: string; detail: string };

export type ModelTestReport = {
  ok: boolean;
  checks: { id: string; ok: boolean; detail: string }[];
  info?: LiveBundleInfo;
  latencyMs: number | null;
  dummy: boolean;
};

export type AdminModelList = {
  activeModelId: string | null;
  models: AdminModel[];
  events: ModelEvent[];
  defaultEndpoint: { configured: boolean; url: string | null; hasToken: boolean; hasHfToken: boolean; profile: string | null };
  presets: { id: string; name: string; installed: boolean }[];
};

/** Body for creating/updating a model. Tokens are write-only. */
export type ModelInput = Partial<Pick<RegisteredModel,
  "name" | "version" | "description" | "descriptionBn" | "thesisRole" | "members" | "fusionMethod" | "profile" |
  "regime" | "checkpointPolicy" | "seed" | "inputSize" | "evaluation" | "notes">> & {
  id?: string;
  status?: "standby" | "retired";
  endpoint?: { mode: "default" | "custom"; url?: string; token?: string; hfToken?: string; clearToken?: boolean; clearHfToken?: boolean };
};

export type ExplanationCell = { x: number; y: number; w: number; h: number; drop: number };

/** Occlusion map in original-image fractions (0–1). Qualitative only; never stored. */
export type Explanation = {
  method: "occlusion";
  grid: number;
  targetClass: string;
  baseProbability: number | null;
  cells: ExplanationCell[];
  dummy: boolean;
  timingMs: number | null;
};
