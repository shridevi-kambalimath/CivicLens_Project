import os
import re
import uuid
from pathlib import Path
from typing import Optional

import mysql.connector
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from PIL import Image, UnidentifiedImageError

load_dotenv(dotenv_path=Path(__file__).with_name(".env"), override=True)

app = FastAPI(title="CivicLens API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = Path(__file__).parent / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

ALLOWED_STATUSES = ["Reported", "Verified", "Assigned", "In Progress", "Resolved"]

class StatusUpdate(BaseModel):
    status: str

class AssignmentUpdate(BaseModel):
    department: str

def get_db_connection():
    # On Windows, MySQL Connector can interpret `.` as a request to use the
    # default named pipe. Use TCP for local connections instead.
    db_host = os.getenv("DB_HOST", "127.0.0.1").strip()
    if db_host in {".", "localhost"}:
        db_host = "127.0.0.1"
    db_user = os.getenv("DB_USER", "").strip()
    db_name = os.getenv("DB_NAME", "").strip()
    db_password = os.getenv("DB_PASSWORD")
    if not db_user or not db_name or db_password is None:
        raise RuntimeError(
            "Database credentials are not configured. Copy backend/.env.example "
            "to backend/.env and set DB_USER, DB_PASSWORD, and DB_NAME."
        )
    return mysql.connector.connect(
        host=db_host,
        user=db_user,
        password=db_password,
        database=db_name,
    )

def classify_complaint(description: str, selected_category: str) -> str:
    text = description.lower()
    keywords = {
        "Pothole": ["pothole", "road damage", "broken road", "crater", "road crack", "damaged road"],
        "Garbage": ["garbage", "waste", "rubbish", "dump", "trash", "litter"],
        "Streetlight": ["streetlight", "street light", "lamp post", "dark road", "no lighting", "light not working"],
        "Drainage": ["drain", "drainage", "sewage", "blocked pipe", "overflowing drain", "waterlogging", "water logging"],
        "Water Leakage": ["water leakage", "water leak", "pipe burst", "leaking pipe", "water wastage", "pipeline leak"],
    }
    for category, terms in keywords.items():
        if any(term in text for term in terms):
            return category
    return selected_category

def calculate_priority(description: str, location: str):
    text, place = description.lower(), location.lower()
    score, reasons = 0, []
    for word in ["accident", "injury", "dangerous", "emergency", "collapsed", "exposed wire", "fire", "overflowing sewage"]:
        if word in text:
            score += 3
            reasons.append("High safety risk detected")
            break
    for word in ["severe", "heavy", "large", "blocked", "overflow", "broken", "spreading", "continuous"]:
        if word in text:
            score += 1
            reasons.append("Moderate issue severity detected")
            break
    for word in ["school", "college", "hospital", "main road", "highway", "bus stand", "bus stop", "market"]:
        if word in place or word in text:
            score += 2
            reasons.append("Issue affects a sensitive public location")
            break
    for word in ["many people", "public", "children", "residents", "pedestrians", "daily commuters"]:
        if word in text:
            score += 1
            reasons.append("Potential impact on the public")
            break
    priority = "High" if score >= 3 else "Medium" if score >= 1 else "Low"
    return priority, "; ".join(reasons) if reasons else "No major risk indicators detected"

def recommend_department(category: str) -> str:
    return {
        "Pothole": "Road Maintenance Department",
        "Garbage": "Sanitation Department",
        "Streetlight": "Electrical Department",
        "Drainage": "Drainage Department",
        "Water Leakage": "Water Supply Department",
    }.get(category, "General Civic Department")

def words(value: str):
    return set(re.findall(r"[a-z0-9]+", (value or "").lower()))

def similarity(a: str, b: str) -> float:
    wa, wb = words(a), words(b)
    if not wa or not wb:
        return 0.0
    return len(wa & wb) / len(wa | wb)

def detect_possible_duplicate(cursor, category: str, description: str, location: str):
    # Compare only recent records in the same predicted category.
    cursor.execute(
        """SELECT complaint_id, description, location, duplicate_of_id
           FROM complaints
           WHERE predicted_category = %s
           ORDER BY complaint_id DESC LIMIT 300""",
        (category,),
    )
    for row in cursor.fetchall():
        same_location = similarity(location, row["location"]) >= 0.70
        same_description = similarity(description, row["description"]) >= 0.40
        if same_location and same_description:
            return row["duplicate_of_id"] or row["complaint_id"]
    return None

def save_image(upload: Optional[UploadFile]) -> Optional[str]:
    if upload is None or not upload.filename:
        return None
    try:
        image = Image.open(upload.file)
        image.verify()
        upload.file.seek(0)
        image = Image.open(upload.file).convert("RGB")
        image.thumbnail((1600, 1600))
        filename = f"{uuid.uuid4().hex}.jpg"
        image.save(UPLOAD_DIR / filename, format="JPEG", quality=82, optimize=True)
        return f"/uploads/{filename}"
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid image.")

@app.get("/")
def home():
    return {"message": "CivicLens Backend is running!"}

@app.get("/health")
def health():
    return {"status": "healthy"}

@app.post("/complaints")
def submit_complaint(
    category: str = Form(...),
    description: str = Form(...),
    location: str = Form(...),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    image: Optional[UploadFile] = File(None),
):
    if category not in ["Pothole", "Garbage", "Streetlight", "Drainage", "Water Leakage"]:
        raise HTTPException(status_code=400, detail="Invalid complaint category.")
    if (latitude is None) != (longitude is None):
        raise HTTPException(status_code=400, detail="Both latitude and longitude are required together.")
    if latitude is not None and not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise HTTPException(status_code=400, detail="Invalid coordinates.")

    predicted_category = classify_complaint(description, category)
    priority_level, priority_reason = calculate_priority(description, location)
    recommended_department = recommend_department(predicted_category)
    tracking_code = uuid.uuid4().hex[:12].upper()
    image_path = save_image(image)

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        duplicate_of_id = detect_possible_duplicate(cursor, predicted_category, description, location)
        query = """
            INSERT INTO complaints
            (category, description, location, predicted_category, priority_level,
             priority_reason, recommended_department, latitude, longitude,
             image_path, duplicate_of_id, duplicate_count, tracking_code)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 0, %s)
        """
        values = (
            category, description, location, predicted_category, priority_level,
            priority_reason, recommended_department, latitude, longitude,
            image_path, duplicate_of_id, tracking_code,
        )
        cursor.execute(query, values)
        complaint_id = cursor.lastrowid
        if duplicate_of_id:
            cursor.execute(
                "UPDATE complaints SET duplicate_count = duplicate_count + 1 WHERE complaint_id = %s",
                (duplicate_of_id,),
            )
        connection.commit()
        return {
            "message": "Complaint saved successfully. Possible duplicate flagged for review." if duplicate_of_id else "Complaint saved and analysed successfully!",
            "complaint_id": complaint_id,
            "tracking_code": tracking_code,
            "predicted_category": predicted_category,
            "priority_level": priority_level,
            "priority_reason": priority_reason,
            "recommended_department": recommended_department,
            "duplicate_of_id": duplicate_of_id,
            "image_url": image_path,
        }
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
        connection.close()

@app.get("/complaints")
def get_complaints():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM complaints ORDER BY created_at DESC")
        return cursor.fetchall()
    finally:
        cursor.close()
        connection.close()

@app.put("/complaints/{complaint_id}/status")
def update_complaint_status(complaint_id: int, status_update: StatusUpdate):
    if status_update.status not in ALLOWED_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid complaint status.")
    connection = get_db_connection()
    cursor = connection.cursor()
    try:
        cursor.execute("UPDATE complaints SET status=%s WHERE complaint_id=%s", (status_update.status, complaint_id))
        if cursor.rowcount == 0:
            cursor.execute("SELECT complaint_id FROM complaints WHERE complaint_id=%s", (complaint_id,))
            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Complaint not found.")
        connection.commit()
        return {"complaint_id": complaint_id, "status": status_update.status}
    finally:
        cursor.close()
        connection.close()

@app.put("/complaints/{complaint_id}/assign")
def assign_department(complaint_id: int, assignment: AssignmentUpdate):
    department = assignment.department.strip()
    if not department:
        raise HTTPException(status_code=400, detail="Department cannot be empty.")
    connection = get_db_connection()
    cursor = connection.cursor()
    try:
        cursor.execute(
            "UPDATE complaints SET assigned_to=%s, status='Assigned' WHERE complaint_id=%s",
            (department, complaint_id),
        )
        if cursor.rowcount == 0:
            cursor.execute("SELECT complaint_id FROM complaints WHERE complaint_id=%s", (complaint_id,))
            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Complaint not found.")
        connection.commit()
        return {"complaint_id": complaint_id, "assigned_to": department, "status": "Assigned"}
    finally:
        cursor.close()
        connection.close()

@app.get("/track/{tracking_code}")
def track_complaint(tracking_code: str):
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            """SELECT complaint_id, category, predicted_category, location, status,
                      priority_level, recommended_department, assigned_to,
                      created_at, duplicate_of_id
               FROM complaints WHERE tracking_code=%s""",
            (tracking_code.upper(),),
        )
        result = cursor.fetchone()
        if not result:
            raise HTTPException(status_code=404, detail="Tracking code not found.")
        return result
    finally:
        cursor.close()
        connection.close()
