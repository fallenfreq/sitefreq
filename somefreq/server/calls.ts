// Somefreq's own calls, joined to the platform's at /trpc (server/index.ts), all under one
// `somefreq` name so a platform update can never clash with them (docs/sites.md, "Its calls").
import { router, secureProcedure } from '@sitefreq/api/server'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { markersRouter } from './map/markers.ts'

const mapSettings = z.object({ GOOGLE_MAPS_API_KEY: z.string().min(1) })

export const somefreqCalls = router({
	somefreq: router({
		mapMarker: markersRouter,
		keys: router({
			// The map's key, for signed-in people. Without it only the map stops: it says so.
			googleMapsApiKey: secureProcedure.query(({ ctx }) => {
				const settings = mapSettings.safeParse(ctx.env)
				if (!settings.success)
					throw new TRPCError({
						code: 'PRECONDITION_FAILED',
						message: "The map isn't set up: it has no Google Maps key.",
					})
				return settings.data.GOOGLE_MAPS_API_KEY
			}),
		}),
	}),
})
