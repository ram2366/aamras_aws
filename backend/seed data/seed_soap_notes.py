import asyncio
import os
import random
import json
import asyncpg
import ssl
from dotenv import load_dotenv

# Load environment variables from .env
dotenv_path = os.path.join(os.path.dirname(__file__), '.env')
load_dotenv(dotenv_path)

DATABASE_URL = os.getenv("DATABASE_URL")

SOAP_TEMPLATES = {
    "Malaria": {
        "subjective": "Patient reports high-grade fever with rigors for 3 days. Complains of fatigue and loss of appetite.",
        "objective": "Temp 101.5F, HR 98 bpm. Mild splenomegaly noted on palpation.",
        "assessment": "Confirmed Malaria based on symptom profile and risk area.",
        "plan": "Start Artemisinin-based combination therapy (ACT). Advised hydration and follow-up in 48 hours.",
        "meds": ["Artesunate", "Paracetamol", "ORS"]
    },
    "Typhoid": {
        "subjective": "Persistent low-grade fever, abdominal pain, and constipation for 5 days. General malaise.",
        "objective": "Coated tongue, rose spots on abdomen, bradycardia relative to fever.",
        "assessment": "Enteric fever (Typhoid) suspected.",
        "plan": "Prescribed Azithromycin. Advised high-calorie soft diet and boiled water.",
        "meds": ["Azithromycin", "Cefixime", "B-Complex"]
    },
    "Dengue": {
        "subjective": "Sudden onset of high fever with retro-orbital pain and severe body aches ('breakbone fever').",
        "objective": "Petechial rash on lower limbs. Positive tourniquet test.",
        "assessment": "Probable Dengue Fever.",
        "plan": "Strict fluid intake monitoring. Tepid sponging. Avoid Aspirin/NSAIDs. Monitor platelet count daily.",
        "meds": ["Paracetamol", "Electrolyte Solution"]
    },
    "Hypertension": {
        "subjective": "Complaining of occasional morning headaches and dizziness. Sedentary lifestyle reported.",
        "objective": "BP 155/95 mmHg (sitting), Repeat 152/92. BMI 28.5.",
        "assessment": "Stage 1 Essential Hypertension.",
        "plan": "DASH diet initiation. Salt restriction <5g/day. Start low-dose Amlodipine. Re-evaluate in 2 weeks.",
        "meds": ["Amlodipine 5mg", "Low salt diet advice"]
    },
    "Diabetes Type 2": {
        "subjective": "Increased thirst, frequent urination at night, and unexplained fatigue over last 2 months.",
        "objective": "Fast blood glucose 145 mg/dL. Skin dryness noted. BP stable.",
        "assessment": "Newly diagnosed Type 2 Diabetes Mellitus.",
        "plan": "Metformin initiation. Nutritional counseling for low GI diet. Regular walking 30 mins/day.",
        "meds": ["Metformin 500mg BID", "Dietary chart provided"]
    },
    "Influenza": {
        "subjective": "Dry cough, sore throat, and nasal congestion. High fever onset yesterday. Muscle pain.",
        "objective": "Pharyngeal congestion. Clear lung sounds on auscultation. Viral prodrome.",
        "assessment": "Seasonal Influenza / Viral URI.",
        "plan": "Rest and plenty of fluids. Steam inhalation. Review if respiratory distress develops.",
        "meds": ["Antipyretics", "Cough suppressant", "Vitamin C"]
    },
    "Gastroenteritis": {
        "subjective": "Multiple episodes of watery diarrhea and vomiting since last night. Abdominal cramping.",
        "objective": "Sunken eyes, dry mucous membranes. Poor skin turgor. Hyperactive bowel sounds.",
        "assessment": "Acute Gastroenteritis with moderate dehydration.",
        "plan": "Oral Rehydration Therapy (ORS) aggressively. Zinc supplements. Bland diet (BRAT).",
        "meds": ["ORS", "Zinc 20mg", "Loperamide (if severe)"]
    },
    "Default": {
        "subjective": "Patient presents with general weakness and mild symptoms.",
        "objective": "Vital signs within normal limits. General physical exam unremarkable.",
        "assessment": "Mild viral infection or exhaustion.",
        "plan": "Adequate rest, hydration, and symptomatic treatment.",
        "meds": ["Paracetamol", "Rest"]
    }
}

async def seed_soap_notes():
    print("--- Seeding Clinical SOAP Notes ---")
    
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
        # Find consultations without clinical notes
        rows = await conn.fetch("""
            SELECT c.id, c.doctor_id, pr.disease 
            FROM consultations c
            JOIN assessments a ON c.assessment_id = a.id
            LEFT JOIN predictions pr ON a.id = pr.assessment_id
            LEFT JOIN clinical_notes cn ON c.id = cn.consultation_id
            WHERE cn.id IS NULL
        """)

        if not rows:
            print("No pending consultations found that need SOAP notes.")
            return

        print(f"Found {len(rows)} consultations needing SOAP notes.")

        for row in rows:
            c_id = row['id']
            d_id = row['doctor_id']
            disease = row['disease']
            
            template = SOAP_TEMPLATES.get(disease, SOAP_TEMPLATES["Default"])
            
            soap_notes = {
                "subjective": template["subjective"],
                "objective": template["objective"],
                "assessment": template["assessment"],
                "plan": template["plan"]
            }
            prescription = {"meds": template["meds"]}

            await conn.execute("""
                INSERT INTO clinical_notes (consultation_id, doctor_id, soap_notes, prescription)
                VALUES ($1, $2, $3, $4)
            """, c_id, d_id, json.dumps(soap_notes), json.dumps(prescription))
            
            # Update consultation status to completed
            await conn.execute("UPDATE consultations SET status = 'completed', ended_at = NOW() WHERE id = $1", c_id)
            
            print(f"Added SOAP notes for consultation {c_id} ({disease})")

        print("--- SOAP Notes Seeding Completed ---")

    except Exception as e:
        print(f"Error during seeding: {e}")
    finally:
        await conn.close()

if __name__ == "__main__":
    asyncio.run(seed_soap_notes())
