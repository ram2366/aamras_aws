import asyncio
import os
import random
import json
import asyncpg
import ssl
from datetime import datetime, timedelta
from dotenv import load_dotenv

# Load environment variables from .env
dotenv_path = os.path.join(os.path.dirname(__file__), '.env')
load_dotenv(dotenv_path)

DATABASE_URL = os.getenv("DATABASE_URL")

SOAP_TEMPLATES = {
    "Malaria": {
        "subjective": "Patient reports high-grade fever with rigors for 3 days.",
        "objective": "Temp 101.5F, HR 98 bpm.",
        "assessment": "Confirmed Malaria.",
        "plan": "Start ACT therapy.",
        "meds": ["Artesunate", "Paracetamol"]
    },
    "Hypertension": {
        "subjective": "Headaches and dizziness.",
        "objective": "BP 155/95 mmHg.",
        "assessment": "Essential Hypertension.",
        "plan": "Salt restriction and Amlodipine.",
        "meds": ["Amlodipine 5mg"]
    },
    "Typhoid": {
        "subjective": "Persistent fever and abdominal pain.",
        "objective": "Coated tongue, abdominal tenderness.",
        "assessment": "Typhoid Fever suspected.",
        "plan": "Azithromycin course.",
        "meds": ["Azithromycin"]
    }
}

async def seed_doctor_data():
    print("--- Seeding Clinical Data for ALL Doctors ---")
    
    kwargs = {}
    dsn = DATABASE_URL
    if "sslmode=require" in DATABASE_URL:
        ssl_ctx = ssl.create_default_context()
        ssl_ctx.check_hostname = False
        ssl_ctx.verify_mode = ssl.CERT_NONE
        kwargs["ssl"] = ssl_ctx
        dsn = DATABASE_URL.replace("?sslmode=require", "").replace("&sslmode=require", "")

    conn = await asyncpg.connect(dsn, **kwargs)

    try:
        # 1. Get all doctors
        doctors = await conn.fetch("SELECT id, name, phone FROM users WHERE role='doctor'")
        if not doctors:
            print("No doctors found.")
            return
        
        # 2. Get all patients
        patients = await conn.fetch("SELECT id FROM patients")
        if not patients:
            print("No patients found.")
            return

        # 3. Get ASHA ID (needed for consultations)
        asha = await conn.fetchrow("SELECT id FROM users WHERE role='asha' LIMIT 1")
        asha_id = asha['id'] if asha else None

        print(f"Distributing data across {len(doctors)} doctors...")

        for doc in doctors:
            doc_id = doc['id']
            # Pick 2-3 random patients for this doctor
            selected_patients = random.sample(patients, min(3, len(patients)))
            
            for p in selected_patients:
                p_id = p['id']
                
                # Create a fresh assessment if needed, or link to existing
                # For simplicity, we create a consultation for an existing assessment
                # Find an assessment for this patient
                a_id = await conn.fetchval("SELECT id FROM assessments WHERE patient_id = $1 LIMIT 1", p_id)
                
                if not a_id:
                    # Create a dummy assessment
                    a_id = await conn.fetchval("""
                        INSERT INTO assessments (patient_id, asha_id, symptoms, language)
                        VALUES ($1, $2, $3, 'en')
                        RETURNING id
                    """, p_id, asha_id, json.dumps(["Fever", "Headache"]))
                
                # Check if clinical note already exists for this consultation (if we find one)
                # Better to just create a NEW consultation to ensure data shows up
                c_id = await conn.fetchval("""
                    INSERT INTO consultations (assessment_id, asha_id, doctor_id, patient_id, status, started_at, ended_at)
                    VALUES ($1, $2, $3, $4, 'completed', NOW() - INTERVAL '1 day', NOW())
                    RETURNING id
                """, a_id, asha_id, doc_id, p_id)
                
                disease = random.choice(list(SOAP_TEMPLATES.keys()))
                template = SOAP_TEMPLATES[disease]
                
                soap = {
                    "subjective": template["subjective"],
                    "objective": template["objective"],
                    "assessment": template["assessment"],
                    "plan": template["plan"]
                }
                
                await conn.execute("""
                    INSERT INTO clinical_notes (consultation_id, doctor_id, soap_notes, prescription)
                    VALUES ($1, $2, $3, $4)
                """, c_id, doc_id, json.dumps(soap), json.dumps({"meds": template["meds"]}))
                
                print(f"Seeded for {doc['name']} ({doc['phone']}) - Patient ID: {p_id}")

        print("--- Global Doctor Seeding Completed ---")

    except Exception as e:
        print(f"Error: {e}")
    finally:
        await conn.close()

if __name__ == "__main__":
    asyncio.run(seed_doctor_data())
