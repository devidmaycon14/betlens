import { NextResponse } from 'next/server';
import { AUTH_COOKIE, createSessionToken, SESSION_MAX_AGE } from '@/app/lib/session';
import { authenticateSiteUser } from '@/app/lib/site-users';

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
  const username = String(formData.get('username') || '').trim();
  const password = String(formData.get('password') || '');
  const redirectTo = safeRedirectPath(formData.get('redirect'));
  const user = await authenticateSiteUser(username, password);

  if (!user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('erro', 'login');
    if (redirectTo !== '/') loginUrl.searchParams.set('redirect', redirectTo);
    return NextResponse.redirect(loginUrl, 303);
  }

  const response = NextResponse.redirect(new URL(redirectTo, request.url), 303);
  response.cookies.set({
    name: AUTH_COOKIE,
    value: await createSessionToken(user.username),
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });

  return response;
}
