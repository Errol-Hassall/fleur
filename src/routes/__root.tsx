import type { ReactNode } from 'react'
import {
  BookOpen,
  Flower2,
  LayoutDashboard,
  Leaf,
  Plus,
  Settings,
  Sprout,
} from 'lucide-react'
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import appCss from '#/styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Fleur — gardening journal' },
      {
        name: 'description',
        content:
          'A calm, self-hosted garden journal: track plants, photos and care, check zone fit and know when to replant.',
      },
      { name: 'theme-color', content: '#065f46' },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  component: RootComponent,
  errorComponent: ({ error }) => <RootError error={error} />,
  notFoundComponent: RootNotFound,
})

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/plants', label: 'Plants', icon: Sprout },
  { to: '/catalog', label: 'Catalog', icon: BookOpen },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  )
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en-AU">
      <head>
        <HeadContent />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-emerald-800 focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to content
        </a>
        <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-stone-50/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
            <Link
              to="/"
              className="flex items-center gap-2 rounded-lg font-serif text-lg font-semibold tracking-tight text-emerald-900"
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-emerald-800 text-white">
                <Flower2 className="size-4" aria-hidden />
              </span>
              Fleur
            </Link>
            <nav
              aria-label="Main"
              className="ml-auto flex items-center gap-1 overflow-x-auto"
            >
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  activeOptions={{ exact: item.to === '/' }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-stone-600 transition hover:bg-stone-200/70 hover:text-stone-900"
                  activeProps={{
                    className:
                      'bg-emerald-100 text-emerald-900 hover:bg-emerald-100 hover:text-emerald-950',
                  }}
                >
                  <item.icon className="size-4" aria-hidden />
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sr-only sm:hidden">{item.label}</span>
                </Link>
              ))}
              <Link
                to="/plants/new"
                className="btn-primary ml-1 shrink-0 px-3 py-2"
              >
                <Plus className="size-4" aria-hidden />
                <span className="hidden sm:inline">Add plant</span>
                <span className="sr-only sm:hidden">Add plant</span>
              </Link>
            </nav>
          </div>
        </header>
        <main
          id="main"
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8"
        >
          {children}
        </main>
        <footer className="border-t border-stone-200 py-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-4 text-xs text-stone-500">
            <Leaf className="size-3.5 text-emerald-700" aria-hidden />
            <span>Fleur · self-hosted garden journal</span>
            <span className="text-stone-300">·</span>
            <span>Your photos and notes stay in your own database.</span>
          </div>
        </footer>
        <Scripts />
      </body>
    </html>
  )
}

export function RootError({ error }: { error: unknown }) {
  return (
    <div className="card mx-auto max-w-xl px-6 py-10 text-center">
      <h1 className="text-xl font-semibold text-stone-900">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm text-stone-600">
        {error instanceof Error && error.message
          ? error.message
          : 'The page could not be loaded.'}
      </p>
      <a href="/" className="btn-primary mt-5">
        Back to dashboard
      </a>
    </div>
  )
}

export function RootNotFound() {
  return (
    <div className="card mx-auto max-w-xl px-6 py-10 text-center">
      <h1 className="text-xl font-semibold text-stone-900">Page not found</h1>
      <p className="mt-2 text-sm text-stone-600">
        That page doesn’t exist — it may have been moved or renamed.
      </p>
      <a href="/" className="btn-primary mt-5">
        Back to dashboard
      </a>
    </div>
  )
}
