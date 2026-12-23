import { clientsClaim } from 'workbox-core';
import { addPlugins, cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { RangeRequestsPlugin } from 'workbox-range-requests';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { NetworkFirst } from 'workbox-strategies';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

// Cache complete tracks at install. Audio elements often seek with byte ranges.
addPlugins([new RangeRequestsPlugin()]);
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    denylist: [/^\/api\//]
}));
registerRoute(
    ({ url }) => url.origin === self.location.origin && url.pathname === '/api/leaderboard',
    new NetworkFirst({
        cacheName: 'leaderboard-get',
        networkTimeoutSeconds: 8,
        plugins: [new CacheableResponsePlugin({ statuses: [0, 200] })]
    })
);
