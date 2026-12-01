import os
import mysql.connector
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

load_dotenv()

app = FastAPI(title="CivicLens API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Complaint(BaseModel):
    category: str
    description: str
    location: str


def get_db_connection():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        database=os.getenv("DB_NAME"),
    )


@app.get("/")
def home():
    return {"message": "CivicLens Backend is running!"}


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post("/complaints")
def submit_complaint(complaint: Complaint):
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        query = """
            INSERT INTO complaints (category, description, location)
            VALUES (%s, %s, %s)
        """

        values = (
            complaint.category,
            complaint.description,
            complaint.location,
        )

        cursor.execute(query, values)
        connection.commit()

        complaint_id = cursor.lastrowid

        return {
            "message": "Complaint saved successfully!",
            "complaint_id": complaint_id,
            "complaint": complaint,
        }

    finally:
        cursor.close()
        connection.close()


@app.get("/complaints")
def get_complaints():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT *
            FROM complaints
            ORDER BY created_at DESC
        """)

        complaints = cursor.fetchall()

        return complaints

    finally:
        cursor.close()
        connection.close()