# CivicLens upgrade patch

This patch is based on the uploaded CivicLens project structure. It replaces:
- `backend/main.py`
- `backend/requirements.txt`
- `frontend/src/App.jsx`
- `frontend/src/ComplaintsList.jsx`
- `frontend/src/App.css`

It also includes `backend/migration.sql`.

## Important scope and limitations
- Duplicate detection is a heuristic (same predicted category plus similar location and description). It flags a possible duplicate; it does not merge/delete citizen reports.
- Photo handling validates, resizes and stores the uploaded image. It does not perform AI image recognition.
- Map pins require GPS coordinates. The frontend asks the browser for location permission. If permission is denied, a text address is still saved but cannot be mapped.
- Hotspot counts are approximate groups based on rounded GPS coordinates, not a geocoded municipal heatmap.
- The admin dashboard has no authentication/authorization. It is a local academic prototype, not safe for public deployment.
- Citizen tracking uses a random tracking code shown after submission. Existing historical rows have no tracking code unless backfilled.
- Existing complaint fields and priority/classification rules are retained.

## Apply the patch

1. Back up your current project folder.
2. Replace the five files listed above with the files in this patch.
3. In MySQL Workbench, select `civiclens_db` and run `backend/migration.sql` exactly once. If any column already exists, skip that one ALTER statement. If the index already exists, skip the CREATE UNIQUE INDEX statement.
4. In the backend terminal, activate your existing venv and run:
   `pip install -r requirements.txt`
5. In the frontend terminal, run:
   `npm install react-leaflet leaflet`
6. Start backend from `backend`:
   `uvicorn main:app --reload`
7. Start frontend from `frontend`:
   `npm run dev`

## Test order
1. Submit a report without photo/GPS; it should save and return a tracking code.
2. Submit a similar report with the same category/location and similar description; it should be flagged as a possible duplicate.
3. Submit a report with a photo; the admin card should display it.
4. Allow browser location permission on a new report; its GPS coordinates should appear on the map.
5. In the admin dashboard, save a department assignment and change status.
6. Enter the tracking code from the success message in Citizen Complaint Tracking.

## Environment
Keep your existing backend `.env` file private and unchanged. Required variables:
DB_HOST, DB_USER, DB_PASSWORD, DB_NAME
