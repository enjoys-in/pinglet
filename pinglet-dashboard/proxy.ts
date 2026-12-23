import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'


export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const access_token = request.cookies.get('access_token')?.value;

    const isAuth = pathname.startsWith('/auth')
    const isProtectedPath = pathname.startsWith('/u');

    // Case 1: Logged in user accessing login page — redirect to dashboard
    if (access_token && isAuth) {
      
        return NextResponse.redirect(new URL('/u/dashboard', request.url));
    }

    // Case 2: Not logged in and accessing a protected page — redirect to login
    if (!access_token && isProtectedPath) {
        const loginUrl = new URL('/auth/login', request.url);
        loginUrl.searchParams.set('next', pathname + request.nextUrl.search);
        return NextResponse.redirect(loginUrl);
    }
    if (access_token && isProtectedPath) {
        
        if (pathname === '/u') {
            return NextResponse.redirect(new URL('/u/dashboard', request.url))
        }
        return NextResponse.next();
    }


    return NextResponse.next();
}

// Configure the middleware to match specific paths
export const config = {
    matcher: [
        '/auth/:path*',
        '/u/:path*',
    ],
}