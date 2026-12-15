import type { ReactNode } from 'react'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { render } from '@/test-utils'

/**
 * Renders `ui` where a `Link` can resolve, for component tests. Only the routes a card links to
 * exist, and they render nothing. Awaited, so the router has loaded before the first assertion.
 */
export async function renderWithRouter(ui: ReactNode) {
  const root = createRootRoute({ component: Outlet })
  const page = createRoute({ getParentRoute: () => root, path: '/', component: () => ui })
  const browse = createRoute({
    getParentRoute: () => root,
    path: '/browse-ministries',
    component: () => null,
  })
  const ministry = createRoute({
    getParentRoute: () => root,
    path: '/browse-ministries/$publicId',
    component: () => null,
  })
  const router = createRouter({
    routeTree: root.addChildren([page, browse, ministry]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  return render(<RouterProvider router={router} />)
}
