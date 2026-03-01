// src/app/api/dentist/dossiers/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireDentistAuth } from '@/lib/security';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const auth = await requireDentistAuth(req);
  if (auth instanceof NextResponse) return auth;

  const dossiers = await prisma.patientDossier.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: 'desc' },
    include: {
      extractions: { select: { overallConfidence: true }, orderBy: { createdAt: 'desc' }, take: 1 },
      _count: { select: { documents: true } },
    },
  });

  const data = dossiers.map(d => ({
    id: d.id,
    token: d.token,
    email: d.email,
    firstName: d.firstName,
    insurerName: d.insurerName,
    status: d.status,
    confidenceScore: d.extractions[0]?.overallConfidence ?? null,
    documentsCount: d._count.documents,
    createdAt: d.createdAt,
  }));

  return NextResponse.json({ success: true, data });
}
