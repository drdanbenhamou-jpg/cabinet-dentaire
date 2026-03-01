// src/app/api/auth/login/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyPassword, signJWT } from '@/lib/security';
import { LoginSchema } from '@/lib/schemas';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = await req.json();
    const validation = LoginSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json({ success: false, error: 'Données invalides' }, { status: 400 });
    }

    const { email, password } = validation.data;

    const dentist = await prisma.dentist.findUnique({ where: { email } });
    if (!dentist) {
      // Constant time response to prevent enumeration
      await new Promise(r => setTimeout(r, 500));
      return NextResponse.json({ success: false, error: 'Email ou mot de passe incorrect' }, { status: 401 });
    }

    const valid = await verifyPassword(password, dentist.passwordHash);
    if (!valid) {
      return NextResponse.json({ success: false, error: 'Email ou mot de passe incorrect' }, { status: 401 });
    }

    const token = await signJWT({ dentistId: dentist.id, email: dentist.email }, '8h');

    const response = NextResponse.json({
      success: true,
      data: { dentistId: dentist.id, name: dentist.name, cabinetName: dentist.cabinetName },
    });

    // Set HTTP-only cookie
    response.cookies.set('dental_auth', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 8, // 8h
      path: '/',
    });

    return response;
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return NextResponse.json({ success: false, error: 'Erreur serveur' }, { status: 500 });
  }
}

// src/app/api/auth/logout/route.ts is inline below as a separate file
