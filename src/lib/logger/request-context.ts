import { headers } from 'next/headers'

export interface RequestContext {
  reqId: string
  ip: string | null
  user: string | null // TODO: populate from auth session when auth is implemented
}

export async function getRequestContext(): Promise<RequestContext> {
  const h = await headers()
  return {
    reqId: h.get('x-request-id') ?? crypto.randomUUID(),
    ip: h.get('x-forwarded-for')?.split(',')[0].trim()
      ?? h.get('x-real-ip')
      ?? null,
    user: null, // TODO: replace with session?.user?.id
  }
}
