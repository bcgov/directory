import type { ErrorComponentProps } from '@tanstack/react-router'
import { accessRefusalSchema } from '@directory/shared'
import AccessRefusalNotice from './AccessRefusalNotice'

export default function RouteError({ error }: Readonly<Partial<ErrorComponentProps>>) {
  // An AccessRefusedError from apiGet carries the refusal's code and request id.
  // Matched by the shared contract, so this component needn't import services (ADR 0011).
  const refusal = accessRefusalSchema.safeParse(error)
  if (refusal.success) {
    return <AccessRefusalNotice code={refusal.data.code} requestId={refusal.data.requestId} />
  }
  return (
    <div className="callout callout-danger" role="alert">
      <h1 className="m-0 text-lg font-bold">Something went wrong</h1>
      <p className="my-1">Reload the page, or call Service BC at 1-800-663-7867.</p>
    </div>
  )
}
