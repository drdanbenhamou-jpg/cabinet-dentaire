// src/lib/stripe/index.ts
// Stripe integration for payment plans (échéancier)

export interface InstallmentSchedule {
  num: number;
  dueDate: Date;
  amountEur: number;
}

export interface PaymentPlanOptions {
  totalEur: number;       // Montant total à payer (RAC)
  installments: 3 | 6 | 10;
  patientEmail: string;
  dossierId: string;
  estimateId: string;
  dossierToken: string;   // Pour redirect après paiement
  description: string;    // Ex: "Plan de traitement – Cabinet Martin"
}

// ─── Calcul d'échéancier (sans Stripe, utile en mode offline) ─────────────────

export function computeSchedule(
  totalEur: number,
  installments: number,
  startDate: Date = new Date()
): InstallmentSchedule[] {
  const installmentEur = Math.round((totalEur / installments) * 100) / 100;
  // Ajustement pour éviter les arrondis (dernier paiement = solde réel)
  const lastEur = Math.round((totalEur - installmentEur * (installments - 1)) * 100) / 100;

  return Array.from({ length: installments }, (_, i) => {
    const dueDate = new Date(startDate);
    dueDate.setMonth(dueDate.getMonth() + i);
    return {
      num: i + 1,
      dueDate,
      amountEur: i === installments - 1 ? lastEur : installmentEur,
    };
  });
}

// ─── Stripe (actif seulement si STRIPE_SECRET_KEY est défini) ─────────────────

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;

  // Dynamic import pour éviter une erreur au build si Stripe pas installé
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Stripe = require('stripe');
    return new Stripe(key, { apiVersion: '2024-12-18.acacia' });
  } catch {
    console.warn('[Stripe] Module non installé – mode simulation activé');
    return null;
  }
}

export async function createStripeCheckoutSession(opts: PaymentPlanOptions): Promise<{
  sessionId: string;
  url: string;
  simulated: boolean;
}> {
  const stripe = getStripe();
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';

  // Montant du premier versement uniquement
  const schedule = computeSchedule(opts.totalEur, opts.installments);
  const firstInstallment = schedule[0].amountEur;

  if (!stripe) {
    // Mode simulation (pas de clé Stripe)
    console.log('[Stripe] SIMULATION – session fictive créée');
    return {
      sessionId: `sim_${Date.now()}`,
      url: `${baseUrl}/dossier/${opts.dossierToken}?paiement=simule`,
      simulated: true,
    };
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: opts.patientEmail,
    line_items: [
      {
        price_data: {
          currency: 'eur',
          product_data: {
            name: opts.description,
            description: `1er versement sur ${opts.installments} – Reste à charge estimé`,
          },
          unit_amount: Math.round(firstInstallment * 100), // Stripe: centimes
        },
        quantity: 1,
      },
    ],
    metadata: {
      dossierId: opts.dossierId,
      estimateId: opts.estimateId,
      installments: String(opts.installments),
      totalEur: String(opts.totalEur),
    },
    success_url: `${baseUrl}/dossier/${opts.dossierToken}?paiement=succes&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/dossier/${opts.dossierToken}?paiement=annule`,
    locale: 'fr',
    payment_method_types: ['card'],
    // Conserver l'email pour les prochains versements
    customer_creation: 'always',
  });

  return {
    sessionId: session.id,
    url: session.url!,
    simulated: false,
  };
}

export async function verifyStripeWebhook(
  payload: Buffer,
  signature: string
): Promise<{ type: string; data: Record<string, unknown> } | null> {
  const stripe = getStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripe || !webhookSecret) return null;

  try {
    const event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    return { type: event.type, data: event.data as Record<string, unknown> };
  } catch (err) {
    console.error('[Stripe] Webhook signature invalide:', err);
    return null;
  }
}
