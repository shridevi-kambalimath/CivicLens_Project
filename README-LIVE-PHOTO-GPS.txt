CivicLens – Live Photo + GPS Capture Upgrade

NEW FEATURE
- Citizens can open the device camera inside the report form.
- The camera requests a fresh GPS position at the moment the photo is captured.
- The photo is captured as a JPEG with a visible CivicLens GPS-coordinate and capture-time watermark, then added to the existing complaint upload.
- Latitude and longitude are submitted with the same multipart form request.
- The existing backend saves the photo under backend/uploads and stores image_path, latitude and longitude in the complaints table.
- Citizens can preview the image, remove it, or use the existing file-upload fallback.
- Municipal complaint cards already display the submitted image and map coordinates.

RUN
1. Extract the ZIP.
2. Start the backend using the existing project instructions and configure backend/.env.
3. In a terminal, open the frontend folder and run: npm install
4. Run: npm run dev
5. Open the localhost URL printed by Vite (normally http://localhost:5173).
6. Sign in to the Citizen workspace, open Report an issue, then Open live camera.
7. Allow camera and location permissions. Click Capture photo + GPS.
8. Review the image and submit the complaint.

IMPORTANT
- Browser camera and geolocation require HTTPS or localhost. Use http://localhost:5173 for local development, not a plain LAN IP.
- On a phone, use the deployed HTTPS URL to access the rear camera.
- GPS accuracy depends on the device, browser, operating system and environment. The app records coordinates supplied by the device; it does not independently verify that the photo was taken at that location.
- GPS coordinates are stored as complaint fields in the database and also printed visibly on the captured JPEG. This is a visual watermark, not embedded EXIF metadata.
- The existing migration.sql must already have been applied so latitude, longitude and image_path columns exist.
- Camera capture requires a working camera and browser permission. Existing photo upload remains available as a fallback.
