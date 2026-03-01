// src/app/api/patients/upload/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { saveFile } from '@/lib/storage';
import { isAllowedMimeType, isAllowedFileSize, generateSecureToken } from '@/lib/security';
import { sendPatientConfirmation, sendCabinetNotification } from '@/lib/email/service';
import { PatientUploadSchema } from '@/lib/schemas';
import { extractGuarantees } from '@/lib/ocr/extractor';
import { DEFAULT_CONFIG } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const formData = await req.formData();
    
    // Parse and validate form fields
    const rawData = {
      email: formData.get('email') as string,
      firstName: formData.get('firstName') as string || undefined,
      phone: formData.get('phone') as string || undefined,
      insurerName: formData.get('insurerName') as string || undefined,
      contractName: formData.get('contractName') as string || undefined,
      consentGiven: formData.get('consentGiven') === 'true',
    };

    const validation = PatientUploadSchema.safeParse(rawData);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error.issues.map(i => i.message).join(', ') },
        { status: 400 }
      );
    }

    const data = validation.data;

    // Validate file
    const file = formData.get('document') as File | null;
    if (!file) {
      return NextResponse.json({ success: false, error: 'Aucun document fourni' }, { status: 400 });
    }

    if (!isAllowedMimeType(file.type)) {
      return NextResponse.json(
        { success: false, error: 'Format non supporté. Utilisez PDF, JPG, PNG ou HEIC.' },
        { status: 400 }
      );
    }

    if (!isAllowedFileSize(file.size, DEFAULT_CONFIG.maxFileSizeMb)) {
      return NextResponse.json(
        { success: false, error: `Fichier trop volumineux (max ${DEFAULT_CONFIG.maxFileSizeMb}MB)` },
        { status: 400 }
      );
    }

    // Create dossier
    const tokenExpiresAt = new Date();
    tokenExpiresAt.setDate(tokenExpiresAt.getDate() + DEFAULT_CONFIG.tokenTTLDays);

    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || null;

    const dossier = await prisma.patientDossier.create({
      data: {
        email: data.email,
        firstName: data.firstName || null,
        phone: data.phone || null,
        insurerName: data.insurerName || null,
        contractName: data.contractName || null,
        consentGiven: true,
        consentAt: new Date(),
        consentIp: ip,
        tokenExpiresAt,
        status: 'PROCESSING',
      },
    });

    // Save file
    const buffer = Buffer.from(await file.arrayBuffer());
    const { storagePath, obfuscatedPath } = await saveFile(buffer, dossier.id, file.name);

    await prisma.document.create({
      data: {
        dossierId: dossier.id,
        filename: `document.${file.name.split('.').pop()}`, // don't store original name
        storagePath: obfuscatedPath,
        mimeType: file.type,
        sizeBytes: file.size,
      },
    });

    // Send emails (non-blocking)
    Promise.all([
      sendPatientConfirmation(data.email, data.firstName || null, dossier.token),
      sendCabinetNotification(dossier.id, data.email, dossier.token),
    ]).catch(err => console.error('[Email] Failed:', err));

    // Start extraction in background (non-blocking for response)
    runExtractionAsync(dossier.id, storagePath, file.type).catch(err =>
      console.error('[Extraction] Failed for dossier', dossier.id, err)
    );

    return NextResponse.json({
      success: true,
      data: {
        dossierId: dossier.id,
        token: dossier.token,
        message: 'Votre document a été reçu. Vous allez recevoir un email de confirmation.',
      },
    });
  } catch (err) {
    console.error('[Upload] Error:', err);
    return NextResponse.json(
      { success: false, error: 'Erreur serveur. Veuillez réessayer.' },
      { status: 500 }
    );
  }
}

async function runExtractionAsync(dossierId: string, filePath: string, mimeType: string) {
  try {
    const result = await extractGuarantees(filePath, mimeType);

    await prisma.extraction.create({
      data: {
        dossierId,
        rawJson: result.guarantees as object,
        summaryText: result.summaryText,
        uncertainties: result.uncertainties,
        ocrQuality: result.ocrQuality,
        extractionQuality: result.extractionQuality,
        overallConfidence: result.overallConfidence,
      },
    });

    await prisma.patientDossier.update({
      where: { id: dossierId },
      data: {
        status: result.overallConfidence < 30 ? 'MANUAL_REVIEW' : 'EXTRACTED',
      },
    });
  } catch (err) {
    console.error('[Extraction async] Failed:', err);
    await prisma.patientDossier.update({
      where: { id: dossierId },
      data: { status: 'ERROR' },
    }).catch(() => {});
  }
}
