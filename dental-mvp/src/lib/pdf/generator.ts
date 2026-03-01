// src/lib/pdf/generator.ts
import { PDFDocument, rgb, StandardFonts, PDFFont, PDFPage } from 'pdf-lib';
import type { TreatmentLine, EstimateBreakdown } from '@/types';
import { getRacColor, getRacPct } from '../estimate/calculator';

interface PDFGeneratorOptions {
  firstName?: string;
  email: string;
  insurerName?: string;
  contractName?: string;
  planName: string;
  lines: TreatmentLine[];
  totalEur: number;
  breakdown: EstimateBreakdown;
  recommendations: string[];
  generatedAt: Date;
}

const COLORS = {
  primary: rgb(0.1, 0.32, 0.46),    // #1a5276
  secondary: rgb(0.15, 0.15, 0.15),
  green: rgb(0.07, 0.53, 0.26),
  orange: rgb(0.9, 0.5, 0.08),
  red: rgb(0.78, 0.15, 0.12),
  lightGray: rgb(0.95, 0.95, 0.95),
  gray: rgb(0.6, 0.6, 0.6),
  white: rgb(1, 1, 1),
  black: rgb(0, 0, 0),
};

const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const fmtDate = (d: Date) => d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

export async function generateEstimatePDF(opts: PDFGeneratorOptions): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let page = pdfDoc.addPage([595, 842]); // A4
  const { width, height } = page.getSize();
  let y = height - 40;
  const margin = 40;
  const contentWidth = width - margin * 2;

  // ─── Header ────────────────────────────────────────────────────────────────
  page.drawRectangle({ x: 0, y: height - 80, width, height: 80, color: COLORS.primary });
  
  page.drawText('Cabinet Dentaire', {
    x: margin, y: height - 35, size: 20, font: fontBold, color: COLORS.white,
  });
  page.drawText('Estimation de Remboursement Mutuelle', {
    x: margin, y: height - 55, size: 11, font: fontRegular, color: COLORS.white,
  });
  page.drawText(`Généré le ${fmtDate(opts.generatedAt)}`, {
    x: width - 200, y: height - 45, size: 9, font: fontRegular, color: COLORS.white,
  });

  y = height - 100;

  // ─── Disclaimer ────────────────────────────────────────────────────────────
  page.drawRectangle({ x: margin, y: y - 25, width: contentWidth, height: 30, color: rgb(1, 0.95, 0.8) });
  page.drawText(
    '⚠️  Estimation non contractuelle — Seule votre mutuelle confirme le remboursement via une Prise En Charge (PEC).',
    { x: margin + 5, y: y - 18, size: 8, font: fontRegular, color: COLORS.secondary }
  );
  y -= 40;

  // ─── Patient info ──────────────────────────────────────────────────────────
  y = drawSection(page, fontBold, fontRegular, '📋 Informations Patient', y, margin, contentWidth);
  if (opts.firstName) drawRow(page, fontRegular, 'Prénom:', opts.firstName, margin, y -= 18, contentWidth);
  drawRow(page, fontRegular, 'Email:', opts.email, margin, y -= 18, contentWidth);
  if (opts.insurerName) drawRow(page, fontRegular, 'Mutuelle:', `${opts.insurerName}${opts.contractName ? ` – ${opts.contractName}` : ''}`, margin, y -= 18, contentWidth);
  y -= 15;

  // ─── Treatment plan table ──────────────────────────────────────────────────
  y = drawSection(page, fontBold, fontRegular, '🦷 Devis – Plan de Traitement', y, margin, contentWidth);
  
  // Table header
  page.drawRectangle({ x: margin, y: y - 22, width: contentWidth, height: 22, color: COLORS.primary });
  const cols = [margin + 5, margin + 220, margin + 300, margin + 360, margin + 430];
  ['Acte', 'Catégorie', 'Qté', 'P.U.', 'Total'].forEach((h, i) => {
    page.drawText(h, { x: cols[i], y: y - 15, size: 9, font: fontBold, color: COLORS.white });
  });
  y -= 25;

  let rowAlt = false;
  for (const line of opts.lines) {
    if (y < 120) { page = pdfDoc.addPage([595, 842]); y = 780; }
    if (rowAlt) {
      page.drawRectangle({ x: margin, y: y - 18, width: contentWidth, height: 18, color: COLORS.lightGray });
    }
    const label = line.label.length > 35 ? line.label.substring(0, 33) + '…' : line.label;
    page.drawText(label, { x: cols[0], y: y - 13, size: 8, font: fontRegular, color: COLORS.secondary });
    page.drawText(line.category, { x: cols[1], y: y - 13, size: 8, font: fontRegular, color: COLORS.gray });
    page.drawText(String(line.quantity), { x: cols[2], y: y - 13, size: 8, font: fontRegular, color: COLORS.secondary });
    page.drawText(fmt(line.unitPrice), { x: cols[3], y: y - 13, size: 8, font: fontRegular, color: COLORS.secondary });
    page.drawText(fmt(line.totalPrice), { x: cols[4], y: y - 13, size: 8, font: fontBold, color: COLORS.secondary });
    y -= 20;
    rowAlt = !rowAlt;
  }

  // Total row
  page.drawRectangle({ x: margin, y: y - 22, width: contentWidth, height: 22, color: rgb(0.85, 0.9, 0.95) });
  page.drawText('TOTAL DEVIS', { x: cols[0], y: y - 15, size: 10, font: fontBold, color: COLORS.primary });
  page.drawText(fmt(opts.totalEur), { x: cols[4], y: y - 15, size: 10, font: fontBold, color: COLORS.primary });
  y -= 35;

  // ─── Estimate summary box ──────────────────────────────────────────────────
  const racAvg = (opts.breakdown.racMin + opts.breakdown.racMax) / 2;
  const racPct = getRacPct(racAvg, opts.totalEur);
  const racColorKey = getRacColor(racPct);
  const racColor = racColorKey === 'green' ? COLORS.green : racColorKey === 'orange' ? COLORS.orange : COLORS.red;

  y = drawSection(page, fontBold, fontRegular, '💰 Estimation de Remboursement', y, margin, contentWidth);

  // Three info boxes
  const boxW = (contentWidth - 20) / 3;
  const boxH = 60;

  drawInfoBox(page, fontBold, fontRegular, 'Total Devis', fmt(opts.totalEur), COLORS.primary, margin, y - boxH, boxW);
  drawInfoBox(page, fontBold, fontRegular, 'Remboursement estimé', `${fmt(opts.breakdown.reimbursementMin)} → ${fmt(opts.breakdown.reimbursementMax)}`, COLORS.green, margin + boxW + 10, y - boxH, boxW);
  drawInfoBox(page, fontBold, fontRegular, 'Reste à charge', `${fmt(opts.breakdown.racMin)} → ${fmt(opts.breakdown.racMax)}`, racColor, margin + (boxW + 10) * 2, y - boxH, boxW);
  
  y -= boxH + 15;

  // Confidence score
  page.drawText(`Fiabilité de l'estimation: ${opts.breakdown.overallConfidence}%`, {
    x: margin, y, size: 9, font: fontRegular, color: COLORS.gray,
  });
  const confW = (opts.breakdown.overallConfidence / 100) * 200;
  page.drawRectangle({ x: margin + 200, y: y - 3, width: 200, height: 10, color: COLORS.lightGray });
  page.drawRectangle({ x: margin + 200, y: y - 3, width: confW, color: opts.breakdown.overallConfidence >= 70 ? COLORS.green : COLORS.orange });
  y -= 30;

  // ─── Recommendations ───────────────────────────────────────────────────────
  if (opts.recommendations.length > 0) {
    y = drawSection(page, fontBold, fontRegular, '📌 Points importants & Recommandations', y, margin, contentWidth);
    for (const rec of opts.recommendations) {
      if (y < 80) { page = pdfDoc.addPage([595, 842]); y = 780; }
      const lines = wrapText(rec, 85);
      for (const l of lines) {
        page.drawText(l, { x: margin + 10, y, size: 9, font: fontRegular, color: COLORS.secondary });
        y -= 14;
      }
      y -= 4;
    }
  }

  // ─── Footer ────────────────────────────────────────────────────────────────
  const allPages = pdfDoc.getPages();
  for (let i = 0; i < allPages.length; i++) {
    const p = allPages[i];
    p.drawLine({ start: { x: margin, y: 50 }, end: { x: width - margin, y: 50 }, thickness: 0.5, color: COLORS.lightGray });
    p.drawText('Estimation non contractuelle – seule la mutuelle confirme le remboursement via PEC.', {
      x: margin, y: 35, size: 7, font: fontRegular, color: COLORS.gray,
    });
    p.drawText(`Page ${i + 1}/${allPages.length}`, {
      x: width - 80, y: 35, size: 7, font: fontRegular, color: COLORS.gray,
    });
  }

  return pdfDoc.save();
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function drawSection(
  page: PDFPage, fontBold: PDFFont, fontRegular: PDFFont,
  title: string, y: number, margin: number, contentWidth: number
): number {
  page.drawRectangle({ x: margin, y: y - 22, width: contentWidth, height: 22, color: rgb(0.9, 0.94, 0.97) });
  page.drawText(title, { x: margin + 8, y: y - 15, size: 11, font: fontBold, color: COLORS.primary });
  return y - 32;
}

function drawRow(
  page: PDFPage, fontRegular: PDFFont,
  label: string, value: string, margin: number, y: number, _contentWidth: number
) {
  page.drawText(label, { x: margin + 5, y, size: 9, font: fontRegular, color: COLORS.gray });
  page.drawText(value, { x: margin + 120, y, size: 9, font: fontRegular, color: COLORS.secondary });
}

function drawInfoBox(
  page: PDFPage, fontBold: PDFFont, fontRegular: PDFFont,
  label: string, value: string, color: ReturnType<typeof rgb>,
  x: number, y: number, w: number
) {
  page.drawRectangle({ x, y, width: w, height: 55, color: rgb(0.97, 0.97, 0.97), borderColor: color, borderWidth: 2 });
  page.drawText(label, { x: x + 8, y: y + 38, size: 8, font: fontRegular, color: COLORS.gray });
  const lines = wrapText(value, Math.floor(w / 6));
  lines.slice(0, 2).forEach((l, i) => {
    page.drawText(l, { x: x + 8, y: y + 20 - i * 14, size: 10, font: fontBold, color });
  });
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = (current + ' ' + word).trim();
    }
  }
  if (current) lines.push(current);
  return lines;
}
