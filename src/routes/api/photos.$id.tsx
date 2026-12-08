import { createFileRoute } from '@tanstack/react-router'
import { readPhoto } from '#/server/api'

export const Route = createFileRoute('/api/photos/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = Number(params.id)
        if (!Number.isInteger(id) || id <= 0) {
          return new Response('Not found', { status: 404 })
        }
        const photo = readPhoto(id)
        if (!photo) return new Response('Not found', { status: 404 })
        return new Response(Buffer.from(photo.data), {
          headers: {
            'content-type': photo.contentType,
            'cache-control': 'private, max-age=86400',
            'x-content-type-options': 'nosniff',
          },
        })
      },
    },
  },
})
