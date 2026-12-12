CIVICLENS â€” Civic Issue Intelligence Platform
==============================================

This package contains the rebuilt React frontend and the existing FastAPI + MySQL backend.

FEATURES
- Separate Citizen and Municipal Authority workspaces at the first screen.
- Citizen issue submission with category, description, address, optional photo upload with an instant preview, and optional GPS coordinates captured using the browser location permission.
- Municipal complaint details show the submitted photo and provide a direct map link when GPS coordinates are available.
- The login email field uses the clear prompt â€œEnter your emailâ€.
- Unique tracking code and complaint status lookup.
- Municipal complaint table, search, status filters, department assignment and status updates.
- Existing backend keyword-based category prediction and priority scoring.
- Possible duplicate detection and linked-report counts.
- GPS map pins and approximate repeated-location clusters (hotspot view).
- Overview analytics for reports, open issues, high priority and resolved reports.

IMPORTANT AUTHENTICATION NOTE
The role-specific sign-in screen in this academic build is a demo access gate. It checks that a role, email and non-empty password are entered, then opens the selected workspace. It does NOT authenticate users against a secure account store or protect municipal API endpoints. Do not expose this build to the public internet or present the login as production-grade security. Production authentication requires backend user accounts, password hashing, secure sessions/JWT, role-based authorization on every protected API route, and HTTPS.

IMPORTANT AI / ANALYTICS NOTE
The backend currently performs keyword-based category prediction and a rule-based priority heuristic. Duplicate detection is a similarity heuristic using category, location and description. Hotspots are approximate clusters formed by rounding saved GPS coordinates; they are not geocoded municipal heatmaps. These are explainable prototype intelligence functions, not a trained computer-vision model or predictive ML system. Do not claim otherwise in the university presentation.

REQUIREMENTS
- Python 3.10+ recommended
- Node.js 18+ recommended
- MySQL with the existing civiclens_db database and complaints table

SETUP â€” BACKEND
1. Open a terminal in the backend folder.
2. Create/activate a virtual environment.
3. Install dependencies:
     pip install -r requirements.txt
4. Copy .env.example to .env and fill in your own MySQL credentials.
5. If your database does not yet have the added fields, run backend/migration.sql in MySQL Workbench after selecting civiclens_db. Run it only once; skip ALTER statements for columns that already exist.
6. Start the API from the backend folder:
     uvicorn main:app --reload
7. API documentation: http://127.0.0.1:8000/docs

SETUP â€” FRONTEND
1. Open a second terminal in CivicLens/frontend.
2. Install packages:
     npm install
3. Start the development server:
     npm run dev
4. Open the local URL printed by Vite (normally http://localhost:5173).

OPTIONAL FRONTEND API URL
Create frontend/.env with:
  VITE_API_URL=http://127.0.0.1:8000

DEMO WALKTHROUGH
1. Select Citizen, enter any demo email and non-empty password.
2. Submit a civic report with a clear description and area. Allow location permission if you want it plotted on the map. A photo is optional; selected photos are previewed before submission. GPS capture is optional; use the location button and allow browser permission to save coordinates.
3. Copy the tracking code displayed after submission and test it in Track complaint.
4. Sign out and select Municipal authority.
5. Open Complaint management, select a report, assign a department and update its status.
6. Open Civic intelligence to inspect possible duplicates, repeated GPS clusters and priority distribution.

NOTES
- The login is a visual/demo role gate, not secure authentication.
- Location permission is optional. Without GPS coordinates the report is saved with its typed address but will not appear on the map or GPS hotspot clusters.
- The browser must be able to reach the backend API. Keep the backend running while using the frontend.
- Do not share your .env file or commit real credentials.
