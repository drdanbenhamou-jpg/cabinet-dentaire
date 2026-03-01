// src/lib/email/service.ts
import nodemailer from 'nodemailer';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

function createTransport() {
  const provider = process.env.EMAIL_PROVIDER || 'smtp';

  if (provider === 'resend') {
    return nodemailer.createTransport({
      host: 'smtp.resend.com',
      port: 465,
      secure: true,
      auth: {
        user: 'resend',
        pass: process.env.RESEND_API_KEY,
      },
    });
  }

  if (provider === 'sendgrid') {
    return nodemailer.createTransport({
      host: 'smtp.sendgrid.net',
      port: 465,
      secure: true,
      auth: {
        user: 'apikey',
        pass: process.env.SENDGRID_API_KEY,
      },
    });
  }

  // Default: SMTP (Mailtrap for dev, etc.)
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'localhost',
    port: parseInt(process.env.SMTP_PORT || '1025'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
    ignoreTLS: process.env.NODE_ENV === 'development',
  });
}

async function send(options: EmailOptions): Promise<void> {
  if (process.env.EMAIL_ENABLED !== 'true') {
    console.log('[Email] Disabled – would send to:', options.to, '|', options.subject);
    return;
  }

  const transporter = createTransport();
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || 'Cabinet Dentaire <noreply@cabinet-dentaire.fr>',
    to: options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
  });
}

// ─── Email templates ──────────────────────────────────────────────────────────

export async function sendPatientConfirmation(
  email: string,
  firstName: string | null,
  dossierToken: string
): Promise<void> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
  const link = `${baseUrl}/dossier/${dossierToken}`;
  const name = firstName || 'Patient';

  const html = `
<!DOCTYPE html>
<html lang="fr">
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
  <div style="background: #1a5276; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center;">
    <h1 style="margin: 0; font-size: 22px;">Cabinet Dentaire</h1>
    <p style="margin: 5px 0 0; opacity: 0.8;">Estimation de remboursement</p>
  </div>
  
  <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; border: 1px solid #e0e0e0; border-top: none;">
    <p>Bonjour ${name},</p>
    
    <p>Nous avons bien reçu votre tableau de garanties mutuelle. Votre dossier est en cours de traitement.</p>
    
    <p>Vous pourrez consulter l'estimation de remboursement de votre devis via le lien suivant :</p>
    
    <div style="text-align: center; margin: 30px 0;">
      <a href="${link}" 
         style="background: #1a5276; color: white; padding: 15px 30px; border-radius: 6px; text-decoration: none; font-size: 16px; display: inline-block;">
        🦷 Consulter mon dossier
      </a>
    </div>
    
    <p style="color: #666; font-size: 13px;">
      Ce lien est valable 7 jours. Conservez cet email pour retrouver votre dossier.<br>
      <strong>Ne transmettez pas ce lien à des tiers.</strong>
    </p>
    
    <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 20px 0;">
    
    <p style="color: #999; font-size: 12px; text-align: center;">
      Vos données sont traitées conformément au RGPD et supprimées après 90 jours.<br>
      Ce lien sécurisé vous a été envoyé suite à votre demande auprès de notre cabinet.
    </p>
  </div>
</body>
</html>`;

  await send({
    to: email,
    subject: '🦷 Votre dossier de remboursement mutuelle – Cabinet Dentaire',
    html,
    text: `Bonjour ${name},\n\nVotre dossier est disponible ici: ${link}\n\nCe lien est valable 7 jours.`,
  });
}

export async function sendCabinetNotification(
  dossierId: string,
  patientEmail: string,
  dossierToken: string
): Promise<void> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
  const link = `${baseUrl}/dentiste/dossiers/${dossierId}`;
  const cabinetEmail = process.env.CABINET_EMAIL || process.env.DENTIST_EMAIL || 'dentiste@cabinet.fr';

  const html = `
<!DOCTYPE html>
<html lang="fr">
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2>Nouveau document reçu</h2>
  <p>Un patient vient de déposer son tableau de garanties mutuelle.</p>
  <p><strong>Email patient:</strong> ${patientEmail}</p>
  <p><strong>Date:</strong> ${new Date().toLocaleString('fr-FR')}</p>
  
  <a href="${link}" style="background: #1a5276; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; display: inline-block; margin: 15px 0;">
    Consulter le dossier
  </a>
  
  <p style="color: #999; font-size: 12px;">
    L'extraction IA est en cours. Vous serez notifié lorsqu'elle sera terminée.
  </p>
</body>
</html>`;

  await send({
    to: cabinetEmail,
    subject: `📥 Nouveau dossier patient – ${patientEmail}`,
    html,
    text: `Nouveau dossier reçu de ${patientEmail}. Voir: ${link}`,
  });
}
