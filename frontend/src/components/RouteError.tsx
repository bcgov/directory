/** What a route shows when its loader or render fails. */
export default function RouteError() {
  return (
    <div className="callout callout-danger" role="alert">
      <h1 className="m-0 text-lg font-bold">Something went wrong</h1>
      <p className="my-1">Reload the page, or call Service BC at 1-800-663-7867.</p>
    </div>
  )
}
