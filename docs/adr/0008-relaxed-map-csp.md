# 0008 the content security policy allows map content from any https host

- Status: accepted
- Date: 2026-12-27

## context

The browser loads map styles, tiles, fonts and sprites straight from the map provider. An administrator adds map types while the instance runs, and a style document may name further hosts for its tiles and fonts. The content security policy, however, is a header written into the frontend image. A fixed list of hosts would need a new image for each map type, and routing every tile through the backend would cost bandwidth and hide the instance's visitors from the provider's usage rules behind one address.

## decision

`connect-src` and `img-src` allow `https:` in general, and `worker-src` allows `blob:` next to the app's own origin for the map renderer's worker. Everything that can run code or frame the app stays closed: `script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` and `frame-ancestors 'none'`. Map types must be https, and only holders of `write:settings` add them.

## consequences

A new map type works at once, without a deployment. Should a script ever be injected despite `script-src 'self'`, the policy no longer stops it from sending data to another https host, so user text must stay escaped everywhere. The map providers see the address of each visitor, which the privacy statement draft says. Loading map content is the only reason for a browser to contact another host; searching, routing and finding places go through the backend.
