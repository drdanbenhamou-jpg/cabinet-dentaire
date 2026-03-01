// src/lib/estimate/calculator.ts
import type { GuaranteesSchemaType } from '../schemas';
import type { TreatmentLine, EstimateBreakdown, EstimateLineBreakdown, TreatmentCategory } from '../../types';

const CATEGORY_MAP: Record<TreatmentCategory, keyof GuaranteesSchemaType['dental']> = {
  soins: 'conservative',
  prothese: 'prosthetics',
  implant: 'implants',
  paro: 'periodontics',
  ortho: 'orthodontics',
  autre: 'conservative',
};

// Track per-category spending to apply annual ceilings
interface CategoryBudget {
  used: number;
  ceiling: number | null;
}

export function calculateEstimate(
  lines: TreatmentLine[],
  guarantees: GuaranteesSchemaType,
  manualOverrides?: Record<string, unknown>
): EstimateBreakdown {
  const g = applyOverrides(guarantees, manualOverrides);
  
  // Track annual ceiling usage per category
  const budgets: Partial<Record<keyof GuaranteesSchemaType['dental'], CategoryBudget>> = {};
  
  const lineBreakdowns: EstimateLineBreakdown[] = [];

  for (const line of lines) {
    const breakdown = calculateLine(line, g, budgets);
    lineBreakdowns.push(breakdown);
    
    // Update category budget
    const catKey = CATEGORY_MAP[line.category];
    if (!budgets[catKey]) {
      budgets[catKey] = {
        used: 0,
        ceiling: g.dental[catKey].annual_ceiling_eur,
      };
    }
    budgets[catKey]!.used += breakdown.reimbursementMax;
  }

  const totalPrice = lineBreakdowns.reduce((s, l) => s + l.totalPrice, 0);
  const reimbMin = lineBreakdowns.reduce((s, l) => s + l.reimbursementMin, 0);
  const reimbMax = lineBreakdowns.reduce((s, l) => s + l.reimbursementMax, 0);

  const allConfidences = lineBreakdowns.map(l => l.confidence);
  const avgConfidence = allConfidences.length
    ? Math.floor(allConfidences.reduce((a, b) => a + b, 0) / allConfidences.length)
    : 0;

  const recommendations: string[] = [];
  const allMissingInfo = lineBreakdowns.flatMap(l => l.missingInfo);

  if (allMissingInfo.length > 0) {
    recommendations.push('⚠️ Demande de PEC (Prise En Charge) recommandée pour confirmer les montants');
  }

  if (guarantees.waiting_periods.length > 0) {
    const wp = guarantees.waiting_periods.map(w => `${w.category} (${w.months} mois)`).join(', ');
    recommendations.push(`📅 Délais de carence à vérifier: ${wp}`);
  }

  if (guarantees.network_rules.length > 0) {
    recommendations.push(`🏥 Réseau de soins: ${guarantees.network_rules[0]}`);
  }

  if (allMissingInfo.some(m => m.includes('BRSS'))) {
    recommendations.push('💡 La BRSS (Base de Remboursement SS) est nécessaire pour affiner le calcul – consultez votre Sécurité Sociale');
  }

  const pecRecommended = avgConfidence < 70 || allMissingInfo.length > 2;

  if (pecRecommended) {
    recommendations.push('✅ Une demande de PEC officielle auprès de la mutuelle est fortement conseillée avant de démarrer les soins');
  }

  return {
    lines: lineBreakdowns,
    totalPrice,
    reimbursementMin: Math.round(reimbMin * 100) / 100,
    reimbursementMax: Math.round(reimbMax * 100) / 100,
    racMin: Math.round((totalPrice - reimbMax) * 100) / 100,
    racMax: Math.round((totalPrice - reimbMin) * 100) / 100,
    overallConfidence: avgConfidence,
    recommendations,
    pecRecommended,
  };
}

function calculateLine(
  line: TreatmentLine,
  g: GuaranteesSchemaType,
  budgets: Partial<Record<keyof GuaranteesSchemaType['dental'], CategoryBudget>>
): EstimateLineBreakdown {
  const catKey = CATEGORY_MAP[line.category];
  const coverage = g.dental[catKey];
  const rulesApplied: string[] = [];
  const missingInfo: string[] = [];
  let reimbMin = 0;
  let reimbMax = 0;
  let confidence = 100;

  if (coverage.coverage_type === 'unknown' || coverage.coverage_value === null) {
    missingInfo.push(`Garanties inconnues pour la catégorie "${line.category}"`);
    confidence = 10;
    // Worst case: 0 reimbursement, best case: full price if there's a ceiling
    reimbMin = 0;
    reimbMax = coverage.annual_ceiling_eur
      ? Math.min(line.totalPrice, coverage.annual_ceiling_eur)
      : 0;
    rulesApplied.push('Aucune règle applicable – données insuffisantes');
  } else if (coverage.coverage_type === 'flat_eur') {
    // Forfait en euros (par acte ou par ligne)
    const perActMax = coverage.per_act_ceiling_eur
      ? Math.min(coverage.coverage_value, coverage.per_act_ceiling_eur)
      : coverage.coverage_value;
    
    reimbMax = Math.min(line.totalPrice, perActMax * line.quantity);
    reimbMin = Math.min(reimbMax, perActMax * line.quantity * 0.8); // 80% as conservative
    rulesApplied.push(`Forfait ${coverage.coverage_value}€/${coverage.per_act_ceiling_eur ? 'acte limité à ' + coverage.per_act_ceiling_eur + '€' : 'acte'}`);
    confidence = 80;
  } else if (coverage.coverage_type === 'percent_brss') {
    // We don't know the BRSS base → range = 0 to estimated
    missingInfo.push('BRSS non disponible – fourchette large calculée');
    confidence = 30;
    // Rough BRSS estimates for common acts (simplified)
    const brssEstimate = line.unitPrice * 0.25; // BRSS typically ~25% of market price
    const pct = coverage.coverage_value / 100;
    reimbMax = Math.min(line.totalPrice, brssEstimate * pct * line.quantity);
    reimbMin = 0;
    rulesApplied.push(`${coverage.coverage_value}% BRSS (BRSS estimée à ~25% du prix)`);
  } else if (coverage.coverage_type === 'mixed') {
    // Conservative: flat part + partial percent
    const flatPart = coverage.per_act_ceiling_eur ? coverage.per_act_ceiling_eur * line.quantity : 0;
    reimbMax = Math.min(line.totalPrice, flatPart);
    reimbMin = reimbMax * 0.7;
    rulesApplied.push('Remboursement mixte (forfait + % BRSS)');
    missingInfo.push('Composante % BRSS non calculée sans base SS');
    confidence = 50;
  }

  // Apply annual ceiling
  const budget = budgets[catKey];
  if (budget?.ceiling !== null && budget?.ceiling !== undefined) {
    const remaining = budget.ceiling - budget.used;
    if (remaining <= 0) {
      reimbMax = 0;
      reimbMin = 0;
      rulesApplied.push(`Plafond annuel de ${budget.ceiling}€ atteint`);
      confidence = Math.min(confidence, 90);
    } else if (reimbMax > remaining) {
      reimbMax = remaining;
      reimbMin = Math.min(reimbMin, remaining);
      rulesApplied.push(`Plafond annuel appliqué: ${budget.ceiling}€ (reste ${remaining.toFixed(0)}€)`);
    }
  } else if (coverage.annual_ceiling_eur) {
    // Initialize budget
    if (!budgets[catKey]) {
      budgets[catKey] = { used: 0, ceiling: coverage.annual_ceiling_eur };
    }
    rulesApplied.push(`Plafond annuel catégorie: ${coverage.annual_ceiling_eur}€`);
  }

  // Ensure non-negative
  reimbMin = Math.max(0, reimbMin);
  reimbMax = Math.max(0, reimbMax);

  // Ensure max >= min and max <= total
  reimbMax = Math.min(reimbMax, line.totalPrice);
  reimbMin = Math.min(reimbMin, reimbMax);

  return {
    lineId: line.id,
    label: line.label,
    category: line.category,
    totalPrice: line.totalPrice,
    reimbursementMin: Math.round(reimbMin * 100) / 100,
    reimbursementMax: Math.round(reimbMax * 100) / 100,
    racMin: Math.round((line.totalPrice - reimbMax) * 100) / 100,
    racMax: Math.round((line.totalPrice - reimbMin) * 100) / 100,
    rulesApplied,
    missingInfo,
    confidence,
  };
}

function applyOverrides(
  guarantees: GuaranteesSchemaType,
  overrides?: Record<string, unknown>
): GuaranteesSchemaType {
  if (!overrides) return guarantees;
  
  // Deep merge overrides into guarantees
  return {
    ...guarantees,
    dental: {
      ...guarantees.dental,
      ...(overrides.dental as object || {}),
    },
  };
}

// ─── RAC Color ────────────────────────────────────────────────────────────────

export function getRacColor(
  racPct: number,
  thresholds = { green: 20, orange: 50 }
): 'green' | 'orange' | 'red' {
  if (racPct <= thresholds.green) return 'green';
  if (racPct <= thresholds.orange) return 'orange';
  return 'red';
}

export function getRacPct(rac: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((rac / total) * 100);
}
