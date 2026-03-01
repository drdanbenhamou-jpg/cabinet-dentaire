// src/app/api/pdf/[token]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateEstimatePDF } from '@/lib/pdf/generator';
import type { EstimateBreakdown } from '@/types';
import type { TreatmentLine } from '@/types';

export async function GET(
  _req: NextRequest,
  { params }: { params: { token: string } }
): Promise<NextResponse> {
  const dossier = await prisma.patientDossier.findFirst({
    where: { token: params.token, deletedAt: null, tokenExpiresAt: { gte: new Date() } },
    include: {
      estimates: { orderBy: { createdAt: 'desc' }, take: 1 },
      treatmentPlans: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  if (!dossier) {
    return new NextResponse('Dossier introuvable ou lien expiré', { status: 404 });
  }

  const estimate = dossier.estimates[0];
  const plan = dossier.treatmentPlans[0];

  if (!estimate || !plan) {
    return new NextResponse('Estimation non disponible', { status: 404 });
  }

  const pdfBytes = await generateEstimatePDF({
    firstName: dossier.firstName || undefined,
    email: dossier.email,
    insurerName: dossier.insurerName || undefined,
    contractName: dossier.contractName || undefined,
    planName: plan.name,
    lines: plan.lines as TreatmentLine[],
    totalEur: plan.totalEur,
    breakdown: estimate.breakdown as EstimateBreakdown,
    recommendations: estimate.recommendations,
    generatedAt: new Date(),
  });

  return new NextResponse(pdfBytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="estimation-remboursement.pdf"',
      'Cache-Control': 'no-store',
    },
  });
}
