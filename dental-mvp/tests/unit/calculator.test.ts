// tests/unit/calculator.test.ts
import { calculateEstimate, getRacColor, getRacPct } from '../../src/lib/estimate/calculator';
import type { GuaranteesSchemaType } from '../../src/lib/schemas';
import type { TreatmentLine } from '../../src/types';

const mockGuarantees: GuaranteesSchemaType = {
  insurer: { name: 'Mutuelle Test', plan: 'Confort', contract_id: null },
  effective_date: '2024-01-01',
  dental: {
    preventive_care: { annual_ceiling_eur: null, per_act_ceiling_eur: null, coverage_type: 'unknown', coverage_value: null, basket_100_pct: false, notes: null },
    conservative: { annual_ceiling_eur: null, per_act_ceiling_eur: null, coverage_type: 'percent_brss', coverage_value: 70, basket_100_pct: true, notes: null },
    prosthetics: { annual_ceiling_eur: 1200, per_act_ceiling_eur: null, coverage_type: 'flat_eur', coverage_value: 300, basket_100_pct: false, notes: null },
    implants: { annual_ceiling_eur: 1000, per_act_ceiling_eur: 500, coverage_type: 'flat_eur', coverage_value: 500, basket_100_pct: false, notes: null },
    periodontics: { annual_ceiling_eur: null, per_act_ceiling_eur: null, coverage_type: 'unknown', coverage_value: null, basket_100_pct: false, notes: null },
    orthodontics: { annual_ceiling_eur: 800, per_act_ceiling_eur: null, coverage_type: 'flat_eur', coverage_value: 800, basket_100_pct: false, notes: null },
  },
  waiting_periods: [],
  exclusions: [],
  network_rules: [],
  confidence: { ocr_quality: 80, extraction_quality: 75, overall: 77, uncertainties: [] },
};

function line(id: string, label: string, category: TreatmentLine['category'], qty: number, price: number): TreatmentLine {
  return { id, label, category, quantity: qty, unitPrice: price, totalPrice: qty * price };
}

describe('calculateEstimate', () => {
  it('flat_eur prothese: remboursement = min(total, forfait*qty)', () => {
    const lines = [line('1', 'Couronne', 'prothese', 1, 900)];
    const result = calculateEstimate(lines, mockGuarantees);
    // forfait 300€, total 900€ → remb max 300€
    expect(result.reimbursementMax).toBeCloseTo(300, 1);
    expect(result.racMin).toBeCloseTo(600, 1);
  });

  it('annual ceiling limits total reimbursement', () => {
    // Two crowns, each 900€, plafond annuel 1200€
    const lines = [
      line('1', 'Couronne 1', 'prothese', 1, 900),
      line('2', 'Couronne 2', 'prothese', 1, 900),
    ];
    const result = calculateEstimate(lines, mockGuarantees);
    // 2x300 = 600 < 1200, so both covered
    expect(result.reimbursementMax).toBeCloseTo(600, 1);
    expect(result.totalPrice).toBe(1800);
  });

  it('ceiling cap: 5 crowns exceed 1200€ ceiling', () => {
    const lines = [line('1', 'Couronnes', 'prothese', 5, 900)];
    const result = calculateEstimate(lines, mockGuarantees);
    // 5*300 = 1500 > 1200 ceiling → capped at 1200
    expect(result.reimbursementMax).toBeLessThanOrEqual(1200);
  });

  it('implant with per_act_ceiling', () => {
    const lines = [line('1', 'Implant', 'implant', 1, 1500)];
    const result = calculateEstimate(lines, mockGuarantees);
    // per_act_ceiling 500 → max 500
    expect(result.reimbursementMax).toBeCloseTo(500, 1);
  });

  it('unknown category → low confidence, 0 min', () => {
    const lines = [line('1', 'Détartrage', 'paro', 1, 200)];
    const result = calculateEstimate(lines, mockGuarantees);
    expect(result.lines[0].reimbursementMin).toBe(0);
    expect(result.lines[0].confidence).toBeLessThan(30);
  });

  it('percent_brss → missing info, low confidence', () => {
    const lines = [line('1', 'Carie', 'soins', 1, 50)];
    const result = calculateEstimate(lines, mockGuarantees);
    expect(result.lines[0].missingInfo.length).toBeGreaterThan(0);
    expect(result.lines[0].confidence).toBeLessThan(50);
  });

  it('rac = total - reimbursement', () => {
    const lines = [line('1', 'Couronne', 'prothese', 1, 900)];
    const result = calculateEstimate(lines, mockGuarantees);
    expect(result.racMax).toBeCloseTo(result.totalPrice - result.reimbursementMin, 1);
    expect(result.racMin).toBeCloseTo(result.totalPrice - result.reimbursementMax, 1);
  });
});

describe('getRacColor', () => {
  it('returns green for <= 20%', () => {
    expect(getRacColor(15)).toBe('green');
    expect(getRacColor(20)).toBe('green');
  });
  it('returns orange for 21-50%', () => {
    expect(getRacColor(21)).toBe('orange');
    expect(getRacColor(50)).toBe('orange');
  });
  it('returns red for > 50%', () => {
    expect(getRacColor(51)).toBe('red');
    expect(getRacColor(100)).toBe('red');
  });
});

describe('getRacPct', () => {
  it('correctly calculates percentage', () => {
    expect(getRacPct(200, 1000)).toBe(20);
    expect(getRacPct(0, 1000)).toBe(0);
    expect(getRacPct(1000, 1000)).toBe(100);
  });
  it('handles zero total', () => {
    expect(getRacPct(0, 0)).toBe(0);
  });
});
