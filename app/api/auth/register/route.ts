import { NextResponse } from 'next/server';
import { AUTH_COOKIE, createSessionToken, SESSION_MAX_AGE } from '@/app/lib/session';
import { createSiteUser } from '@/app/lib/site-users';

function safeRedirectPath(value: FormDataEntryValue | null) {
  const text = typeof value === 'string' ? value : '';

  if (!text || !text.startsWith('/') || text.startsWith('//')) {
    return '/';
  }

  if (text.startsWith('/login') || text.startsWith('/api/auth')) {
    return '/';
  }

  return text;
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const username = String(formData.get('username') || '');
  const password = String(formData.get('password') || '');
  const confirmPassword = String(formData.get('confirmPassword') || '');
  const redirectTo = safeRedirectPath(formData.get('redirect'));
  const result = await createSiteUser(username, password, confirmPassword);

  if (!result.ok || !result.username) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('modo', 'cadastro');
    loginUrl.searchParams.set('erro', 'cadastro');
    loginUrl.searchParams.set('mensagem', result.message || 'Não foi possível criar essa conta.');
    if (redirectTo !== '/') loginUrl.searchParams.set('redirect', redirectTo);
    return NextResponse.redirect(loginUrl, 303);
  }

  const response = NextResponse.redirect(new URL(redirectTo, request.url), 303);
  response.cookies.set({
    name: AUTH_COOKIE,
    value: await createSessionToken(result.username),
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });

  return response;
}
