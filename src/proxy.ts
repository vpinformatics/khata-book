import { NextRequest, NextResponse } from 'next/server'

export function proxy(request: NextRequest) {
  const reqId = crypto.randomUUID()

  // Inject request ID so server components and server actions can read it via headers()
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-request-id', reqId)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('x-request-id', reqId)
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
