// src/app/api/patients/dossier/[token]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: { token: string } }
): Promise<NextResponse> {
  const { token } = params;

  const dossier = await prisma.patientDossier.findFirst({
    where: {
      token,
      deletedAt: null,
      tokenExpiresAt: { gte: new Date() },
    },
    include: {
      extractions: { orderBy: { createdAt: 'desc' }, take: 1 },
      treatmentPlans: { orderBy: { createdAt: 'desc' }, take: 1 },
      estimates: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  if (!dossier) {
    return NextResponse.json(
      { success: false, error: 'Dossier introuvable ou lien expiré' },
      { status: 404 }
    );
  }

  const extraction = dossier.extractions[0] || null;
  const plan = dossier.treatmentPlans[0] || null;
  const estimate = dossier.estimates[0] || null;

  return NextResponse.json({
    success: true,
    data: {
      id: dossier.id,
      status: dossier.status,
      insurerName: dossier.insurerName,
      contractName: dossier.contractName,
      createdAt: dossier.createdAt,
      extraction: extraction
        ? {
            summaryText: extraction.summaryText,
            overallConfidence: extraction.overallConfidence,
            uncertainties: extraction.uncertainties,
          }
        : null,
      treatmentPlan: plan
        ? {
            name: plan.name,
            lines: plan.lines,
            totalEur: plan.totalEur,
          }
        : null,
      estimate: estimate
        ? {
            reimbursementMin: estimate.reimbursementMin,
            reimbursementMax: estimate.reimbursementMax,
            racMin: estimate.racMin,
            racMax: estimate.racMax,
            confidenceScore: estimate.confidenceScore,
            breakdown: estimate.breakdown,
            recommendations: estimate.recommendations,
          }
        : null,
    },
  });
}
