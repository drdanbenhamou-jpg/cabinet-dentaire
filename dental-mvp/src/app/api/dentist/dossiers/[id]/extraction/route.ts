// src/app/api/dentist/dossiers/[id]/extraction/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireDentistAuth } from '@/lib/security';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  const auth = await requireDentistAuth(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const { manualOverrides, isValidated } = body;

  const extraction = await prisma.extraction.findFirst({
    where: { dossierId: params.id },
    orderBy: { createdAt: 'desc' },
  });

  if (!extraction) {
    return NextResponse.json({ success: false, error: 'Extraction introuvable' }, { status: 404 });
  }

  const updated = await prisma.extraction.update({
    where: { id: extraction.id },
    data: {
      manualOverrides: manualOverrides ?? extraction.manualOverrides,
      isValidated: isValidated ?? extraction.isValidated,
    },
  });

  if (isValidated) {
    await prisma.patientDossier.update({
      where: { id: params.id },
      data: { status: 'EXTRACTED' },
    });
  }

  return NextResponse.json({ success: true, data: updated });
}
