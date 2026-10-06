export type Verdict = "REAL" | "FAKE" | "UNCERTAIN";
export type Risk = "NONE" | "LOW" | "MODERATE" | "HIGH" | "CRITICAL" | "INCONCLUSIVE";

export interface AnalysisResult {
  _id: string;
  filename: string;
  verdict: Verdict;
  realScore: number;
  fakeScore: number;
  confidence: number;
  risk: Risk;
  threshold: number;
  modelVersion: string;
  inferenceMs: number;
  gradcamOverlayPngB64?: string;
  createdAt: string;
  /** false when the server ran the analysis but did not store it (anonymous request). */
  saved?: boolean;
}

export interface HeuristicBlock {
  elevated: boolean;
  disclaimer: string;
  overlay_png_b64: string;
  [key: string]: unknown;
}

export interface MetadataResult {
  has_exif: boolean;
  camera_make: string | null;
  camera_model: string | null;
  software_tag: string | null;
  likely_ai_or_edited_signature: boolean;
  disclaimer: string;
}

export interface ArtifactBreakdown {
  skin_smoothness: number;
  color_channel_variance: number;
  edge_sharpness: number;
  disclaimer: string;
}

export interface ForensicsResult {
  ela: HeuristicBlock & { mean_error: number; max_error: number; std_error: number };
  jpeg_ghost: HeuristicBlock & { ghost_score: number; estimated_quality: number };
  dct: HeuristicBlock & { high_freq_energy: number };
  metadata: MetadataResult;
  artifacts: ArtifactBreakdown;
}

export interface ApiErrorShape {
  error: string;
  code?: string;
  scope?: "guest" | "user";
  limit?: number;
  resetAt?: string;
}

export interface EvaluationReport {
  n_samples: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  roc_auc: number;
  pr_auc: number;
  false_positive_rate: number;
  false_negative_rate: number;
  confusion_matrix: number[][];
  latency_mean_ms: number;
  latency_median_ms: number;
  latency_p95_ms: number;
  model_path: string;
  threshold: number;
  data_dir: string;
  images: { confusion_matrix?: string; roc_curve?: string };
}

export interface AdminUser {
  id: string;
  email: string;
  name?: string;
  role: "user" | "admin";
  disabled: boolean;
  quotaLimit: number;
  quotaUnlimited: boolean;
  quotaUsedToday: number;
  analysisCount: number;
  lastSeenAt?: string;
  createdAt: string;
}

export interface AdminActivity {
  id: string;
  type: "analysis";
  label: string;
  userEmail?: string;
  createdAt: string;
}

export interface AdminOverview {
  totals: {
    totalUsers: number;
    totalAnalyses: number;
    analysesToday: number;
    activeUsers: number;
    failedInferenceCount: number;
  };
  distribution: {
    real: number;
    fake: number;
    uncertain: number;
  };
  model: {
    currentVersion: string;
    versions: string[];
    latestInferenceMs: number | null;
    lastUpdatedAt: string | null;
  };
  recentActivity: AdminActivity[];
}
