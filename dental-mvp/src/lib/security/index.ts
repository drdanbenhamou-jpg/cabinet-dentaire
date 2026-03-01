// src/lib/security/index.ts
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'CHANGE_ME_IN_PRODUCTION_USE_RANDOM_256BIT_KEY'
);

// ─── JWT (dentist auth) ───────────────────────────────────────────────────────

export async function signJWT(payload: Record<string, unknown>, expiresIn = '8h'): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(JWT_SECRET);
}

export async function verifyJWT(token: string): Promise<Record<string, unknown> | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as Record<string, unknown>;
  } catch {
    return null;
  }
}

// ─── Bcrypt ───────────────────────────────────────────────────────────────────

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ─── Secure tokens ────────────────────────────────────────────────────────────

export function generateSecureToken(bytes = 32): string {
  return randomBytes(bytes).toString('hex');
}

// ─── Storage path obfuscation ─────────────────────────────────────────────────
// Simple: store files with hashed names, never original filenames on disk

export function obfuscatePath(dossierId: string, filename: string): string {
  const ext = filename.split('.').pop() || 'bin';
  const hash = generateSecureToken(16);
  return `${dossierId}/${hash}.${ext}`;
}

// ─── Input sanitization ───────────────────────────────────────────────────────

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').substring(0, 100);
}

export function isAllowedMimeType(mime: string): boolean {
  const allowed = [
    'application/pdf',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/heic',
    'image/heif',
    'image/webp',
  ];
  return allowed.includes(mime.toLowerCase());
}

export function isAllowedFileSize(bytes: number, maxMb = 20): boolean {
  return bytes <= maxMb * 1024 * 1024;
}

// ─── Auth middleware helper ───────────────────────────────────────────────────

import { NextRequest, NextResponse } from 'next/server';

export async function requireDentistAuth(
  req: NextRequest
): Promise<{ dentistId: string; email: string } | NextResponse> {
  const authHeader = req.headers.get('authorization');
  const cookieToken = req.cookies.get('dental_auth')?.value;
  
  const token = authHeader?.replace('Bearer ', '') || cookieToken;
  
  if (!token) {
    return NextResponse.json({ success: false, error: 'Non authentifié' }, { status: 401 });
  }

  const payload = await verifyJWT(token);
  if (!payload || typeof payload.dentistId !== 'string') {
    return NextResponse.json({ success: false, error: 'Token invalide ou expiré' }, { status: 401 });
  }

  return { dentistId: payload.dentistId, email: payload.email as string };
}
