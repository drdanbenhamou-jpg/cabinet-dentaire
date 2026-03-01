// src/app/api/auth/logout/route.ts
import { NextResponse } from 'next/server';

export async function POST(): Promise<NextResponse> {
  const response = NextResponse.json({ success: true });
  response.cookies.delete('dental_auth');
  return response;
}
