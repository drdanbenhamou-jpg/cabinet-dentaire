// tests/unit/schemas.test.ts
import { GuaranteesSchema, PatientUploadSchema, TreatmentLineSchema } from '../../src/lib/schemas';

describe('GuaranteesSchema', () => {
  it('validates a complete valid object', () => {
    const valid = {
      insurer: { name: 'Test Mutuelle', plan: 'Confort', contract_id: null },
      effective_date: '2024-01-01',
      dental: {
        preventive_care: { annual_ceiling_eur: null, per_act_ceiling_eur: null, coverage_type: 'unknown', coverage_value: null, basket_100_pct: false, notes: null },
        conservative: { annual_ceiling_eur: null, per_act_ceiling_eur: null, coverage_type: 'percent_brss', coverage_value: 100, basket_100_pct: true, notes: null },
        prosthetics: { annual_ceiling_eur: 1200, per_act_ceiling_eur: null, coverage_type: 'flat_eur', coverage_value: 300, basket_100_pct: false, notes: 'Plafond annuel' },
        implants: { annual_ceiling_eur: 500, per_act_ceiling_eur: 500, coverage_type: 'flat_eur', coverage_value: 500, basket_100_pct: false, notes: null },
        periodontics: { annual_ceiling_eur: null, per_act_ceiling_eur: null, coverage_type: 'unknown', coverage_value: null, basket_100_pct: false, notes: null },
        orthodontics: { annual_ceiling_eur: 800, per_act_ceiling_eur: null, coverage_type: 'flat_eur', coverage_value: 800, basket_100_pct: false, notes: null },
      },
      waiting_periods: [{ category: 'implants', months: 6 }],
      exclusions: ['Traitements esthétiques'],
      network_rules: ['Réseau Santéclair'],
      confidence: { ocr_quality: 85, extraction_quality: 80, overall: 82, uncertainties: [] },
    };
    const result = GuaranteesSchema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it('rejects invalid coverage_type', () => {
    const invalid = {
      insurer: { name: null, plan: null, contract_id: null },
      effective_date: null,
      dental: {
        preventive_care: { coverage_type: 'invalid_type', coverage_value: null, annual_ceiling_eur: null, per_act_ceiling_eur: null, basket_100_pct: false, notes: null },
      },
      waiting_periods: [],
      exclusions: [],
      network_rules: [],
      confidence: { ocr_quality: 0, extraction_quality: 0, overall: 0, uncertainties: [] },
    };
    const result = GuaranteesSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('rejects confidence score out of range', () => {
    // confidence score > 100
    const invalid = {
      insurer: { name: null, plan: null, contract_id: null },
      effective_date: null,
      dental: {
        preventive_care: { coverage_type: 'unknown', coverage_value: null, annual_ceiling_eur: null, per_act_ceiling_eur: null, basket_100_pct: false, notes: null },
        conservative: { coverage_type: 'unknown', coverage_value: null, annual_ceiling_eur: null, per_act_ceiling_eur: null, basket_100_pct: false, notes: null },
        prosthetics: { coverage_type: 'unknown', coverage_value: null, annual_ceiling_eur: null, per_act_ceiling_eur: null, basket_100_pct: false, notes: null },
        implants: { coverage_type: 'unknown', coverage_value: null, annual_ceiling_eur: null, per_act_ceiling_eur: null, basket_100_pct: false, notes: null },
        periodontics: { coverage_type: 'unknown', coverage_value: null, annual_ceiling_eur: null, per_act_ceiling_eur: null, basket_100_pct: false, notes: null },
        orthodontics: { coverage_type: 'unknown', coverage_value: null, annual_ceiling_eur: null, per_act_ceiling_eur: null, basket_100_pct: false, notes: null },
      },
      waiting_periods: [],
      exclusions: [],
      network_rules: [],
      confidence: { ocr_quality: 150, extraction_quality: 80, overall: 80, uncertainties: [] }, // 150 > 100
    };
    const result = GuaranteesSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});

describe('PatientUploadSchema', () => {
  it('requires valid email', () => {
    const r = PatientUploadSchema.safeParse({ email: 'invalid', consentGiven: true });
    expect(r.success).toBe(false);
  });

  it('requires consent = true', () => {
    const r = PatientUploadSchema.safeParse({ email: 'test@test.fr', consentGiven: false });
    expect(r.success).toBe(false);
  });

  it('accepts minimal valid data', () => {
    const r = PatientUploadSchema.safeParse({ email: 'test@test.fr', consentGiven: true });
    expect(r.success).toBe(true);
  });
});

describe('TreatmentLineSchema', () => {
  it('validates a correct line', () => {
    const r = TreatmentLineSchema.safeParse({
      id: '123', label: 'Couronne', category: 'prothese',
      quantity: 2, unitPrice: 500, totalPrice: 1000,
    });
    expect(r.success).toBe(true);
  });

  it('rejects negative quantity', () => {
    const r = TreatmentLineSchema.safeParse({
      id: '123', label: 'Test', category: 'soins',
      quantity: -1, unitPrice: 50, totalPrice: -50,
    });
    expect(r.success).toBe(false);
  });
});
