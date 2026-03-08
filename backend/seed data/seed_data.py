import asyncio
import os
import json
import uuid
import random
from datetime import datetime, timedelta
import asyncpg
import ssl
from dotenv import load_dotenv

# Load environment variables from .env
dotenv_path = os.path.join(os.path.dirname(__file__), '.env')
load_dotenv(dotenv_path)

# Database connection settings
DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    print("Error: DATABASE_URL not found in environment or .env file.")
    exit(1)

MAHARASHTRA_DISTRICTS = [
    "Mumbai", "Pune", "Nagpur", "Nashik", "Thane", 
    "Aurangabad", "Solapur", "Amravati", "Kolhapur", "Akola"
]

KARNATAKA_DISTRICTS = [
    "Bengaluru", "Mysuru", "Hubballi", "Mangaluru", "Belagavi", 
    "Kalaburagi", "Davanagere", "Ballari", "Vijayapura", "Shivamogga"
]

DISEASES = [
    "Malaria", "Dengue", "Typhoid", "Chikungunya", "Influenza",
    "Gastroenteritis", "Hypertension", "Diabetes Type 2"
]

SYMPTOMS_MAP = {
    "Malaria": "High fever, chills, sweating, headache, nausea",
    "Dengue": "Severe headache, pain behind eyes, muscle/joint pain, rash",
    "Typhoid": "Prolonged fever, fatigue, headache, abdominal pain, diarrhea",
    "Chikungunya": "Sudden fever, severe joint pain, muscle pain, joint swelling",
    "Influenza": "Fever, cough, sore throat, runny nose, body aches",
}

SOAP_TEMPLATES = {
    "Malaria": {
        "subjective": "Patient reports high-grade fever with rigors for 3 days.",
        "objective": "Temp 101.5F, HR 98 bpm.",
        "assessment": "Confirmed Malaria.",
        "plan": "Artemisinin-based combination therapy (ACT).",
        "meds": ["Artesunate", "Paracetamol"]
    },
    "Hypertension": {
        "subjective": "Headaches and dizziness reported.",
        "objective": "BP 155/95 mmHg.",
        "assessment": "Essential Hypertension.",
        "plan": "DASH diet and Amlodipine.",
        "meds": ["Amlodipine 5mg"]
    },
    "Typhoid": {
        "subjective": "Persistent low-grade fever and abdominal pain.",
        "objective": "Coated tongue, abdominal tenderness.",
        "assessment": "Typhoid Fever suspected.",
        "plan": "Azithromycin course.",
        "meds": ["Azithromycin"]
    },
    "Dengue": {
        "subjective": "High fever with retro-orbital pain and body aches.",
        "objective": "Petechial rash on lower limbs.",
        "assessment": "Probable Dengue Fever.",
        "plan": "Aggressive hydration monitoring.",
        "meds": ["Paracetamol", "ORS"]
    },
    "Diabetes Type 2": {
        "subjective": "Increased thirst and frequent urination.",
        "objective": "Random blood glucose 210 mg/dL.",
        "assessment": "Type 2 Diabetes Mellitus.",
        "plan": "Metformin and dietary changes.",
        "meds": ["Metformin 500mg"]
    },
    "Influenza": {
        "subjective": "Dry cough, sore throat, and muscle pain.",
        "objective": "Clear lung sounds on auscultation.",
        "assessment": "Seasonal Influenza.",
        "plan": "Rest and plenty of fluids.",
        "meds": ["Antipyretics", "Vitamin C"]
    }
}

async def seed():
    print("--- Starting Database Seeding (Maharashtra) ---")
    
    # Handle SSL for RDS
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
        # 1. Truncate existing patient-related data
        print("Cleaning existing data...")
        await conn.execute("""
            TRUNCATE TABLE outbreak_alerts, surveillance_data, clinical_notes, 
                           consultations, predictions, assessments, patients CASCADE
        """)

        # 2. Get active users
        asha = await conn.fetchrow("SELECT id FROM users WHERE role='asha' LIMIT 1")
        doctors = await conn.fetch("SELECT id, name FROM users WHERE role='doctor'")
        
        if not asha or not doctors:
            print("Error: Required users (asha/doctor) not found in database.")
            return

        asha_id = asha['id']
        print(f"Using ASHA ID: {asha_id}. Found {len(doctors)} doctors.")

        # 3. Seed Patients (Maharashtra & Karnataka)
        print("Seeding patients...")
        patient_ids = []
        for i in range(30):
            state = random.choice(["Maharashtra", "Karnataka"])
            districts = MAHARASHTRA_DISTRICTS if state == "Maharashtra" else KARNATAKA_DISTRICTS
            district = random.choice(districts)
            
            name = f"Patient {i+1} ({state})"
            phone = f"98765{i+1:05d}"
            age = random.randint(5, 75)
            gender = random.choice(["female", "male"])
            village = f"{district} Village {random.randint(1, 10)}"
            
            p_id = await conn.fetchval("""
                INSERT INTO patients (name, phone, age, gender, district, state, village, created_by)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                RETURNING id
            """, name, phone, age, gender, district, state, village, asha_id)
            patient_ids.append((p_id, district, age, gender, state))

        # 4. Seed Assessments & Predictions
        print("Seeding assessments and predictions...")
        assessment_ids = []
        for p_id, district, age, gender, state in patient_ids:
            disease = random.choice(DISEASES)
            symptoms = SYMPTOMS_MAP.get(disease, "Fever, weakness, headache")
            risk_level = random.choice(["EMERGENCY", "URGENT", "ROUTINE"])
            confidence = random.uniform(0.7, 0.98)
            
            # Create Assessment
            a_id = await conn.fetchval("""
                INSERT INTO assessments (patient_id, asha_id, symptoms, language)
                VALUES ($1, $2, $3, 'en')
                RETURNING id
            """, p_id, asha_id, json.dumps([symptoms]))
            
            # Create Prediction
            await conn.execute("""
                INSERT INTO predictions (assessment_id, disease, confidence, risk_level, treatment_plan)
                VALUES ($1, $2, $3, $4, $5)
            """, a_id, disease, confidence, risk_level, f"Treatment plan for {disease}")
            
            assessment_ids.append((a_id, p_id, disease, risk_level, district, state))

        # 5. Seed Consultations & Clinical Notes (Distributed across ALL doctors)
        print("Seeding clinical notes and patient queue for all doctors...")
        for i, (a_id, p_id, disease, risk, district, state) in enumerate(assessment_ids):
            # Pick a doctor in a round-robin or random fashion
            doc = doctors[i % len(doctors)]
            doc_id = doc['id']
            
            # The first 15 assessments will be 'completed' with SOAP notes
            # The remaining assessments will be 'pending' to populate the Doctor Queue
            status = 'completed' if i < 15 else 'pending'
            started_at = datetime.now() - timedelta(days=1) if status == 'completed' else None
            ended_at = datetime.now() if status == 'completed' else None

            c_id = await conn.fetchval("""
                INSERT INTO consultations (assessment_id, asha_id, doctor_id, patient_id, status, started_at, ended_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                RETURNING id
            """, a_id, asha_id, doc_id, p_id, status, started_at, ended_at)
            
            if status == 'completed':
                # Use template for disease
                temp = SOAP_TEMPLATES.get(disease, SOAP_TEMPLATES["Malaria"])
                
                soap = {
                    "subjective": temp["subjective"],
                    "objective": temp["objective"],
                    "assessment": temp["assessment"],
                    "plan": temp["plan"]
                }
                
                await conn.execute("""
                    INSERT INTO clinical_notes (consultation_id, doctor_id, soap_notes, prescription)
                    VALUES ($1, $2, $3, $4)
                """, c_id, doc_id, json.dumps(soap), json.dumps({"meds": temp["meds"]}))
                print(f"Seeded completed consultation for {doc['name']}")
            else:
                print(f"Seeded PENDING consultation (Queue) for {doc['name']}")

        # 6. Seed Surveillance Data (Maharashtra & Karnataka)
        print("Seeding surveillance data...")
        for state, districts in [("Maharashtra", MAHARASHTRA_DISTRICTS), ("Karnataka", KARNATAKA_DISTRICTS)]:
            for district in districts:
                for disease in DISEASES[:4]:
                    # Seed last 14 days
                    for day in range(14):
                        target_date = datetime.now().date() - timedelta(days=day)
                        await conn.execute("""
                            INSERT INTO surveillance_data (district, state, disease, case_count, date, week_number)
                            VALUES ($1, $2, $3, $4, $5, $6)
                            ON CONFLICT (district, state, disease, date) DO UPDATE 
                            SET case_count = surveillance_data.case_count + $4
                        """, district, state, disease, random.randint(5, 15), target_date, target_date.isocalendar()[1])

        # 7. Seed Outbreak Alerts
        print("Seeding outbreak alerts...")
        for i in range(10):
            state = random.choice(["Maharashtra", "Karnataka"])
            districts = MAHARASHTRA_DISTRICTS if state == "Maharashtra" else KARNATAKA_DISTRICTS
            district = random.choice(districts)
            disease = random.choice(DISEASES[:4])
            status = random.choice(["active", "active", "resolved"])
            case_count = random.randint(15, 40)
            threshold = 12
            confidence = random.uniform(0.75, 0.95)
            
            await conn.execute("""
                INSERT INTO outbreak_alerts (district, state, disease, case_count, threshold, confidence, status)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
            """, district, state, disease, case_count, threshold, confidence, status)

        print("--- Seeding Completed Successfully ---")

    except Exception as e:
        print(f"Error during seeding: {e}")
    finally:
        await conn.close()

if __name__ == "__main__":
    asyncio.run(seed())
