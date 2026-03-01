// src/types/index.ts

// ─── Guarantees Schema (JSON extracted from mutuelle document) ───────────────

export interface CoverageDetail {
  annual_ceiling_eur: number | null;
  per_act_ceiling_eur: number | null;
  coverage_type: 'percent_brss' | 'flat_eur' | 'mixed' | 'unknown';
  coverage_value: number | null; // % or EUR
  basket_100_pct: boolean; // 100% santé panier
  notes: string | null;
}

export interface GuaranteesSchema {
  insurer: {
    name: string | null;
    plan: string | null;
    contract_id: string | null;
  };
  effective_date: string | null;
  dental: {
    preventive_care: CoverageDetail;
    conservative: CoverageDetail;
    prosthetics: CoverageDetail;
    implants: CoverageDetail;
    periodontics: CoverageDetail;
    orthodontics: CoverageDetail;
  };
  waiting_periods: Array<{ category: string; months: number }>;
  exclusions: string[];
  network_rules: string[];
  confidence: {
    ocr_quality: number;
    extraction_quality: number;
    overall: number;
    uncertainties: string[];
  };
}

// ─── Treatment Plan ───────────────────────────────────────────────────────────

export type TreatmentCategory =
  | 'soins'
  | 'prothese'
  | 'implant'
  | 'paro'
  | 'ortho'
  | 'autre';

export interface TreatmentLine {
  id: string;
  label: string;
  category: TreatmentCategory;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  ccamCode?: string;
  notes?: string;
}

// ─── Estimate ─────────────────────────────────────────────────────────────────

export interface EstimateLineBreakdown {
  lineId: string;
  label: string;
  category: TreatmentCategory;
  totalPrice: number;
  reimbursementMin: number;
  reimbursementMax: number;
  racMin: number;
  racMax: number;
  rulesApplied: string[];
  missingInfo: string[];
  confidence: number;
}

export interface EstimateBreakdown {
  lines: EstimateLineBreakdown[];
  totalPrice: number;
  reimbursementMin: number;
  reimbursementMax: number;
  racMin: number;
  racMax: number;
  overallConfidence: number;
  recommendations: string[];
  pecRecommended: boolean;
}

// ─── UI / API DTOs ────────────────────────────────────────────────────────────

export interface DossierSummary {
  id: string;
  token: string;
  email: string;
  firstName?: string;
  insurerName?: string;
  status: string;
  confidenceScore?: number;
  createdAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// ─── Config ───────────────────────────────────────────────────────────────────

export interface AppConfig {
  racThresholds: {
    green: number;  // <= X%  → green
    orange: number; // <= X%  → orange, else red
  };
  tokenTTLDays: number;
  purgeDays: number;
  maxFileSizeMb: number;
}

export const DEFAULT_CONFIG: AppConfig = {
  racThresholds: { green: 20, orange: 50 },
  tokenTTLDays: 7,
  purgeDays: 90,
  maxFileSizeMb: 20,
};
