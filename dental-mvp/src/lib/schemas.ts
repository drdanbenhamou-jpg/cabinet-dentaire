// src/lib/schemas.ts
import { z } from 'zod';

export const CoverageDetailSchema = z.object({
  annual_ceiling_eur: z.number().nullable(),
  per_act_ceiling_eur: z.number().nullable(),
  coverage_type: z.enum(['percent_brss', 'flat_eur', 'mixed', 'unknown']),
  coverage_value: z.number().nullable(),
  basket_100_pct: z.boolean().default(false),
  notes: z.string().nullable(),
});

export const GuaranteesSchema = z.object({
  insurer: z.object({
    name: z.string().nullable(),
    plan: z.string().nullable(),
    contract_id: z.string().nullable(),
  }),
  effective_date: z.string().nullable(),
  dental: z.object({
    preventive_care: CoverageDetailSchema,
    conservative: CoverageDetailSchema,
    prosthetics: CoverageDetailSchema,
    implants: CoverageDetailSchema,
    periodontics: CoverageDetailSchema,
    orthodontics: CoverageDetailSchema,
  }),
  waiting_periods: z.array(
    z.object({ category: z.string(), months: z.number() })
  ),
  exclusions: z.array(z.string()),
  network_rules: z.array(z.string()),
  confidence: z.object({
    ocr_quality: z.number().min(0).max(100),
    extraction_quality: z.number().min(0).max(100),
    overall: z.number().min(0).max(100),
    uncertainties: z.array(z.string()),
  }),
});

export type GuaranteesSchemaType = z.infer<typeof GuaranteesSchema>;

export const TreatmentLineSchema = z.object({
  id: z.string(),
  label: z.string().min(1),
  category: z.enum(['soins', 'prothese', 'implant', 'paro', 'ortho', 'autre']),
  quantity: z.number().positive(),
  unitPrice: z.number().nonnegative(),
  totalPrice: z.number().nonnegative(),
  ccamCode: z.string().optional(),
  notes: z.string().optional(),
});

export const TreatmentPlanSchema = z.object({
  name: z.string().default('Plan de traitement'),
  lines: z.array(TreatmentLineSchema).min(1),
});

export const PatientUploadSchema = z.object({
  email: z.string().email('Email invalide'),
  firstName: z.string().optional(),
  phone: z.string().optional(),
  insurerName: z.string().optional(),
  contractName: z.string().optional(),
  consentGiven: z.boolean().refine((v) => v === true, {
    message: 'Le consentement est obligatoire',
  }),
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});
