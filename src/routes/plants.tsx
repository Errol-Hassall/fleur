import { Outlet, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/plants')({
  component: PlantsLayout,
})

function PlantsLayout() {
  return <Outlet />
}
