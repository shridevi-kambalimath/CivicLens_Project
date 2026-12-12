CivicLens GPS location update

What changed:
- GPS capture now has a high-accuracy attempt and a lower-accuracy retry.
- Permission, unavailable-position, timeout, and insecure-context errors are shown clearly.
- Captured coordinates are saved in the complaint form.
- The app attempts OpenStreetMap reverse geocoding to fill a readable address. If address lookup is unavailable, GPS coordinates remain in the location field.

How to test in Chrome/Edge on Windows:
1. Start the frontend with npm run dev.
2. Open http://localhost:5173 (or the localhost URL printed by Vite). Do not use a plain LAN IP address for GPS; browsers generally require HTTPS or localhost.
3. Open the Citizen workspace and choose Report a civic issue.
4. Click Use my current location.
5. When the browser asks, choose Allow.
6. If permission was previously blocked, click the site controls icon beside the address bar, set Location to Allow, reload, and try again.
7. If Windows cannot determine location, enable Settings > Privacy & security > Location and turn on Location services. Wi-Fi can improve location accuracy.

Note: GPS availability depends on the device, browser permission, Windows location services, and network. The application cannot force a device to provide GPS coordinates when the operating system or browser blocks access.
