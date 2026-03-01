// src/app/api/dentist/dossiers/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireDentistAuth } from '@/lib/security';
import { deleteDossierFiles } from '@/lib/storage';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  const auth = await requireDentistAuth(req);
  if (auth instanceof NextResponse) return auth;

  const dossier = await prisma.patientDossier.findFirst({
    where: { id: params.id, deletedAt: null },
    include: {
      documents: { where: { deletedAt: null } },
      extractions: { orderBy: { createdAt: 'desc' }, take: 1 },
      treatmentPlans: { orderBy: { createdAt: 'desc' }, take: 1 },
      estimates: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  if (!dossier) {
    return NextResponse.json({ success: false, error: 'Dossier introuvable' }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: dossier });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  const auth = await requireDentistAuth(req);
  if (auth instanceof NextResponse) return auth;

  const dossier = await prisma.patientDossier.findFirst({
    where: { id: params.id, deletedAt: null },
    include: { documents: true },
  });

  if (!dossier) {
    return NextResponse.json({ success: false, error: 'Dossier introuvable' }, { status: 404 });
  }

  // RGPD: soft delete + file erasure
  await prisma.patientDossier.update({
    where: { id: params.id },
    data: {
      deletedAt: new Date(),
      email: `deleted_${Date.now()}@rgpd.local`,
      firstName: null,
      phone: null,
      consentIp: null,
    },
  });

  // Delete stored files
  await deleteDossierFiles(params.id);

  return NextResponse.json({ success: true, data: { message: 'Dossier supprimé (RGPD)' } });
}
