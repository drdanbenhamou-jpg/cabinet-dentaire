// src/app/api/dentist/dossiers/[id]/plan/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireDentistAuth } from '@/lib/security';
import { TreatmentPlanSchema } from '@/lib/schemas';
import { calculateEstimate } from '@/lib/estimate/calculator';
import type { GuaranteesSchemaType } from '@/lib/schemas';
import type { TreatmentLine } from '@/types';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  const auth = await requireDentistAuth(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const validation = TreatmentPlanSchema.safeParse(body);

  if (!validation.success) {
    return NextResponse.json(
      { success: false, error: validation.error.issues.map(i => i.message).join(', ') },
      { status: 400 }
    );
  }

  const { name, lines } = validation.data;

  // Recalculate totals server-side
  const processedLines: TreatmentLine[] = lines.map(l => ({
    ...l,
    totalPrice: Math.round(l.quantity * l.unitPrice * 100) / 100,
  }));

  const totalEur = processedLines.reduce((sum, l) => sum + l.totalPrice, 0);

  const plan = await prisma.treatmentPlan.create({
    data: {
      dossierId: params.id,
      name,
      lines: processedLines as object,
      totalEur,
    },
  });

  // Auto-calculate estimate if extraction exists
  const extraction = await prisma.extraction.findFirst({
    where: { dossierId: params.id },
    orderBy: { createdAt: 'desc' },
  });

  if (extraction) {
    const guarantees = extraction.rawJson as GuaranteesSchemaType;
    const overrides = extraction.manualOverrides as Record<string, unknown> | undefined;
    const breakdown = calculateEstimate(processedLines, guarantees, overrides);

    await prisma.estimate.create({
      data: {
        dossierId: params.id,
        planId: plan.id,
        reimbursementMin: breakdown.reimbursementMin,
        reimbursementMax: breakdown.reimbursementMax,
        racMin: breakdown.racMin,
        racMax: breakdown.racMax,
        confidenceScore: breakdown.overallConfidence,
        breakdown: breakdown as object,
        recommendations: breakdown.recommendations,
      },
    });

    await prisma.patientDossier.update({
      where: { id: params.id },
      data: { status: 'COMPLETE' },
    });
  }

  return NextResponse.json({ success: true, data: { plan, hasEstimate: !!extraction } });
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  const auth = await requireDentistAuth(req);
  if (auth instanceof NextResponse) return auth;

  const plans = await prisma.treatmentPlan.findMany({
    where: { dossierId: params.id },
    orderBy: { createdAt: 'desc' },
    include: { estimates: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });

  return NextResponse.json({ success: true, data: plans });
}
