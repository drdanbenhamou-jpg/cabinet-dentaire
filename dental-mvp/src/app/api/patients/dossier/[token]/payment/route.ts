// src/app/api/patients/dossier/[token]/payment/route.ts
// Patient crée un échéancier et est redirigé vers Stripe
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { computeSchedule, createStripeCheckoutSession } from '@/lib/stripe';
import { z } from 'zod';

const Schema = z.object({
  installments: z.union([z.literal(3), z.literal(6), z.literal(10)]),
  estimateId: z.string(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { token: string } }
): Promise<NextResponse> {
  // Verify dossier exists and token is valid
  const dossier = await prisma.patientDossier.findFirst({
    where: { token: params.token, deletedAt: null, tokenExpiresAt: { gte: new Date() } },
    include: { estimates: { where: { id: { not: undefined } } } },
  });

  if (!dossier) {
    return NextResponse.json({ success: false, error: 'Dossier introuvable' }, { status: 404 });
  }

  const body = await req.json();
  const validation = Schema.safeParse(body);
  if (!validation.success) {
    return NextResponse.json({ success: false, error: 'Données invalides' }, { status: 400 });
  }

  const { installments, estimateId } = validation.data;

  // Get the estimate
  const estimate = await prisma.estimate.findFirst({
    where: { id: estimateId, dossierId: dossier.id },
    include: { plan: true },
  });

  if (!estimate) {
    return NextResponse.json({ success: false, error: 'Estimation introuvable' }, { status: 404 });
  }

  // Use RAC average as the amount to pay
  const racAvg = Math.round(((estimate.racMin + estimate.racMax) / 2) * 100) / 100;

  if (racAvg <= 0) {
    return NextResponse.json(
      { success: false, error: 'Reste à charge nul – aucun paiement nécessaire' },
      { status: 400 }
    );
  }

  const schedule = computeSchedule(racAvg, installments);
  const installmentEur = schedule[0].amountEur;

  // Create Stripe checkout session
  const { sessionId, url, simulated } = await createStripeCheckoutSession({
    totalEur: racAvg,
    installments,
    patientEmail: dossier.email,
    dossierId: dossier.id,
    estimateId: estimate.id,
    dossierToken: dossier.token,
    description: `${estimate.plan.name} – ${installments} versements`,
  });

  // Save payment plan to DB
  const paymentPlan = await prisma.paymentPlan.create({
    data: {
      dossierId: dossier.id,
      estimateId: estimate.id,
      totalEur: racAvg,
      installments,
      installmentEur,
      schedule: schedule.map(s => ({ ...s, dueDate: s.dueDate.toISOString() })),
      status: 'PENDING',
      stripeSessionId: sessionId,
    },
  });

  // Create payment records for each installment
  await prisma.payment.createMany({
    data: schedule.map(s => ({
      planId: paymentPlan.id,
      amountEur: s.amountEur,
      installmentNum: s.num,
      dueDate: s.dueDate,
      status: 'pending',
    })),
  });

  return NextResponse.json({
    success: true,
    data: {
      paymentPlanId: paymentPlan.id,
      totalEur: racAvg,
      installments,
      installmentEur,
      schedule,
      checkoutUrl: url,
      simulated,
    },
  });
}

export async function GET(
  req: NextRequest,
  { params }: { params: { token: string } }
): Promise<NextResponse> {
  const dossier = await prisma.patientDossier.findFirst({
    where: { token: params.token, deletedAt: null },
  });

  if (!dossier) {
    return NextResponse.json({ success: false, error: 'Dossier introuvable' }, { status: 404 });
  }

  const plans = await prisma.paymentPlan.findMany({
    where: { dossierId: dossier.id },
    include: { payments: { orderBy: { installmentNum: 'asc' } } },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ success: true, data: plans });
}
