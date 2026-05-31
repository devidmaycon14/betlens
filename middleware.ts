import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/Jogo/')) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace('/Jogo/', '/jogo/');
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/Jogo/:path*'],
};
