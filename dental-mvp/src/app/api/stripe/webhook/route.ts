// src/app/api/stripe/webhook/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyStripeWebhook } from '@/lib/stripe';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const signature = req.headers.get('stripe-signature') || '';
  const payload = Buffer.from(await req.arrayBuffer());

  const event = await verifyStripeWebhook(payload, signature);

  if (!event) {
    // Signature invalide ou mode simulation
    return NextResponse.json({ received: true });
  }

  if (event.type === 'checkout.session.completed') {
    const session = (event.data as { object: Record<string, unknown> }).object;
    const sessionId = session.id as string;
    const metadata = session.metadata as Record<string, string>;

    try {
      // Find payment plan by stripe session ID
      const paymentPlan = await prisma.paymentPlan.findFirst({
        where: { stripeSessionId: sessionId },
        include: { payments: { where: { installmentNum: 1 } } },
      });

      if (paymentPlan) {
        const now = new Date();
        
        // Mark first installment as paid
        await prisma.payment.updateMany({
          where: { planId: paymentPlan.id, installmentNum: 1 },
          data: {
            status: 'paid',
            paidAt: now,
            stripeSessionId: sessionId,
            stripePaymentId: session.payment_intent as string,
          },
        });

        // Update plan status
        await prisma.paymentPlan.update({
          where: { id: paymentPlan.id },
          data: {
            status: paymentPlan.installments === 1 ? 'COMPLETE' : 'FIRST_PAID',
            paidAt: now,
            stripePaymentIntentId: session.payment_intent as string,
          },
        });

        console.log(`[Stripe] Premier versement confirmé – plan ${paymentPlan.id}, dossier ${metadata.dossierId}`);
      }
    } catch (err) {
      console.error('[Stripe] Webhook processing error:', err);
    }
  }

  return NextResponse.json({ received: true });
}
