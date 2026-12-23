// PUBLIC ROUTE — switched off, answers 404 to everyone (F48).
// Do not turn it back on before the repair is reviewed by Shuki.
import { NextResponse } from 'next/server'

const off = () => NextResponse.json({ error: 'Not found' }, { status: 404 })

export {
  off as GET,
  off as HEAD,
  off as POST,
  off as PUT,
  off as PATCH,
  off as DELETE,
  off as OPTIONS,
}
