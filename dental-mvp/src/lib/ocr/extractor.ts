// src/lib/ocr/extractor.ts
import { createLLMProvider } from '../llm/provider';
import { GuaranteesSchema } from '../schemas';
import type { GuaranteesSchemaType } from '../schemas';
import fs from 'fs/promises';
import path from 'path';

export interface ExtractionResult {
  guarantees: GuaranteesSchemaType;
  summaryText: string;
  ocrText: string;
  ocrQuality: number;
  extractionQuality: number;
  overallConfidence: number;
  uncertainties: string[];
}

const EXTRACTION_PROMPT_SYSTEM = `Tu es un expert en analyse de tableaux de garanties de mutuelles dentaires françaises.
Tu extrais les informations structurées des documents OCR de façon précise.
Tu réponds UNIQUEMENT avec un JSON valide, sans texte avant ou après.
Si une information est absente ou illisible, utilise null.
Sois conservateur : mieux vaut null et une incertitude qu'une valeur inventée.`;

const EXTRACTION_PROMPT_USER = (ocrText: string) => `Voici le texte OCR d'un tableau de garanties mutuelle dentaire.
Extrais les informations selon le schéma JSON suivant EXACTEMENT.

SCHÉMA ATTENDU:
{
  "insurer": { "name": string|null, "plan": string|null, "contract_id": string|null },
  "effective_date": string|null,
  "dental": {
    "preventive_care": { "annual_ceiling_eur": number|null, "per_act_ceiling_eur": number|null, "coverage_type": "percent_brss"|"flat_eur"|"mixed"|"unknown", "coverage_value": number|null, "basket_100_pct": boolean, "notes": string|null },
    "conservative": { ... même structure ... },
    "prosthetics": { ... même structure ... },
    "implants": { ... même structure ... },
    "periodontics": { ... même structure ... },
    "orthodontics": { ... même structure ... }
  },
  "waiting_periods": [{ "category": string, "months": number }],
  "exclusions": [string],
  "network_rules": [string],
  "confidence": {
    "ocr_quality": 0-100,
    "extraction_quality": 0-100,
    "overall": 0-100,
    "uncertainties": [string]
  }
}

RÈGLES:
- coverage_type "percent_brss" = remboursement en % de la Base de Remboursement Sécurité Sociale
- coverage_type "flat_eur" = forfait en euros (par acte ou annuel)
- coverage_type "mixed" = combinaison des deux
- coverage_value = la valeur numérique (ex: 150 pour 150% BRSS, ou 300 pour 300€)
- basket_100_pct = true si le remboursement fait partie du panier 100% santé
- ocr_quality: évalue la lisibilité du texte (100=parfait, 0=illisible)
- extraction_quality: évalue ta confiance dans l'extraction (100=certain, 0=aucune info)
- uncertainties: liste les points ambigus ou manquants

TEXTE OCR:
---
${ocrText}
---

Réponds avec le JSON uniquement.`;

// ─── Simple OCR via file reading (text-based PDF) or placeholder ──────────────

async function extractTextFromFile(filePath: string, mimeType: string): Promise<{ text: string; quality: number }> {
  // For MVP: read file and detect if it's a text-readable document
  // In production, integrate Tesseract.js or an external OCR service
  
  try {
    if (mimeType === 'application/pdf') {
      // Try to read as buffer and extract text (basic text PDF only)
      // For real OCR, integrate Tesseract or cloud OCR
      const buffer = await fs.readFile(filePath);
      const content = buffer.toString('utf-8');
      
      // Simple heuristic: if it contains readable text
      const readableChars = content.replace(/[^\x20-\x7E\xC0-\xFF]/g, '').length;
      const quality = Math.min(100, Math.floor((readableChars / Math.max(buffer.length, 1)) * 200));
      
      // Extract text-like content from PDF
      const textMatches = content.match(/\(([^)]{3,})\)/g) || [];
      const extractedText = textMatches
        .map(m => m.slice(1, -1))
        .filter(t => /[a-zA-ZÀ-ÿ]/.test(t))
        .join(' ');
      
      return { text: extractedText || content.substring(0, 5000), quality: Math.max(10, quality) };
    }

    if (mimeType.startsWith('image/')) {
      // For images: in MVP, we return a placeholder and rely on LLM vision
      // In production: Tesseract.js or Google Vision
      return { 
        text: '[IMAGE_CONTENT - OCR non disponible en mode MVP local. Configurez un service OCR externe.]',
        quality: 20 
      };
    }
    
    return { text: '', quality: 0 };
  } catch (err) {
    console.error('[OCR] Error reading file:', err);
    return { text: '', quality: 0 };
  }
}

// ─── Main extraction function ─────────────────────────────────────────────────

export async function extractGuarantees(
  filePath: string,
  mimeType: string,
  maxRetries = 2
): Promise<ExtractionResult> {
  const llm = createLLMProvider();

  // Step 1: Get OCR text
  const { text: ocrText, quality: ocrQuality } = await extractTextFromFile(filePath, mimeType);

  // Step 2: LLM extraction with retry
  let lastError: Error | null = null;
  let parsed: GuaranteesSchemaType | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await llm.complete([
        { role: 'system', content: EXTRACTION_PROMPT_SYSTEM },
        { role: 'user', content: EXTRACTION_PROMPT_USER(ocrText) },
      ], { jsonMode: true, temperature: 0.1 });

      // Clean JSON (remove markdown fences if any)
      let jsonText = response.text.trim();
      if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```json?\n?/, '').replace(/\n?```$/, '');
      }

      // Fill nested structure if LLM used "..." shorthand
      const rawJson = JSON.parse(jsonText);
      
      // Ensure all dental categories exist
      const defaultCoverage = {
        annual_ceiling_eur: null,
        per_act_ceiling_eur: null,
        coverage_type: 'unknown' as const,
        coverage_value: null,
        basket_100_pct: false,
        notes: null,
      };

      const dental = rawJson.dental || {};
      for (const key of ['preventive_care', 'conservative', 'prosthetics', 'implants', 'periodontics', 'orthodontics']) {
        if (!dental[key] || typeof dental[key] !== 'object') {
          dental[key] = { ...defaultCoverage };
        } else {
          dental[key] = { ...defaultCoverage, ...dental[key] };
        }
      }
      rawJson.dental = dental;

      // Validate with Zod
      const validation = GuaranteesSchema.safeParse(rawJson);
      if (!validation.success) {
        throw new Error(`Validation échouée: ${JSON.stringify(validation.error.issues)}`);
      }

      parsed = validation.data;
      break;
    } catch (err) {
      lastError = err as Error;
      console.error(`[Extraction] Attempt ${attempt + 1} failed:`, err);
      if (attempt < maxRetries) {
        await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
      }
    }
  }

  if (!parsed) {
    // Fallback: return empty structure with zero confidence
    console.error('[Extraction] All retries failed, using fallback:', lastError);
    parsed = buildEmptyGuarantees();
    parsed.confidence.uncertainties.push('Extraction échouée - validation manuelle requise');
  }

  // Override confidence with OCR quality
  parsed.confidence.ocr_quality = ocrQuality;
  parsed.confidence.overall = Math.floor(
    (ocrQuality * 0.3 + parsed.confidence.extraction_quality * 0.7)
  );

  const summaryText = buildSummaryText(parsed);

  return {
    guarantees: parsed,
    summaryText,
    ocrText: ocrText.substring(0, 2000), // store partial
    ocrQuality,
    extractionQuality: parsed.confidence.extraction_quality,
    overallConfidence: parsed.confidence.overall,
    uncertainties: parsed.confidence.uncertainties,
  };
}

function buildEmptyGuarantees(): GuaranteesSchemaType {
  const empty = {
    annual_ceiling_eur: null,
    per_act_ceiling_eur: null,
    coverage_type: 'unknown' as const,
    coverage_value: null,
    basket_100_pct: false,
    notes: null,
  };
  return {
    insurer: { name: null, plan: null, contract_id: null },
    effective_date: null,
    dental: {
      preventive_care: { ...empty },
      conservative: { ...empty },
      prosthetics: { ...empty },
      implants: { ...empty },
      periodontics: { ...empty },
      orthodontics: { ...empty },
    },
    waiting_periods: [],
    exclusions: [],
    network_rules: [],
    confidence: {
      ocr_quality: 0,
      extraction_quality: 0,
      overall: 0,
      uncertainties: ['Document illisible ou extraction échouée'],
    },
  };
}

function buildSummaryText(g: GuaranteesSchemaType): string {
  const lines: string[] = [];
  
  if (g.insurer.name) lines.push(`Mutuelle: ${g.insurer.name}${g.insurer.plan ? ` – ${g.insurer.plan}` : ''}`);
  
  const categories = [
    { key: 'prosthetics', label: 'Prothèses' },
    { key: 'implants', label: 'Implants' },
    { key: 'orthodontics', label: 'Orthodontie' },
    { key: 'periodontics', label: 'Parodontologie' },
    { key: 'conservative', label: 'Soins conservateurs' },
  ];

  for (const { key, label } of categories) {
    const d = g.dental[key as keyof typeof g.dental];
    if (d.coverage_type !== 'unknown' && d.coverage_value !== null) {
      const ceiling = d.annual_ceiling_eur ? ` (plafond annuel: ${d.annual_ceiling_eur}€)` : '';
      const type = d.coverage_type === 'flat_eur' ? `${d.coverage_value}€/acte` : `${d.coverage_value}% BRSS`;
      lines.push(`${label}: ${type}${ceiling}`);
    } else {
      lines.push(`${label}: Non précisé`);
    }
  }

  if (g.waiting_periods.length > 0) {
    lines.push(`Délais de carence: ${g.waiting_periods.map(w => `${w.category} (${w.months} mois)`).join(', ')}`);
  }

  if (g.exclusions.length > 0) {
    lines.push(`Exclusions: ${g.exclusions.slice(0, 3).join(', ')}`);
  }

  return lines.join('\n');
}
