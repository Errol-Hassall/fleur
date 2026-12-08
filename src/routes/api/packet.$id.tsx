import { createFileRoute } from '@tanstack/react-router'
import { readPacketPhoto } from '#/server/api'

export const Route = createFileRoute('/api/packet/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = Number(params.id)
        if (!Number.isInteger(id) || id <= 0) {
          return new Response('Not found', { status: 404 })
        }
        const photo = readPacketPhoto(id)
        if (!photo) return new Response('Not found', { status: 404 })
        return new Response(Buffer.from(photo.data), {
          headers: {
            'content-type': photo.contentType,
            'cache-control': 'no-store',
            'x-content-type-options': 'nosniff',
          },
        })
      },
    },
  },
})
