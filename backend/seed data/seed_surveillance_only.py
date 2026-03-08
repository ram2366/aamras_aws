import asyncio
import os
import random
from datetime import datetime, timedelta
import asyncpg
import ssl
from dotenv import load_dotenv

# Load environment variables from .env
dotenv_path = os.path.join(os.path.dirname(__file__), '.env')
load_dotenv(dotenv_path)

DATABASE_URL = os.getenv("DATABASE_URL")

MAHARASHTRA_DISTRICTS = ["Mumbai", "Pune", "Nagpur", "Nashik", "Thane", "Aurangabad", "Solapur", "Amravati", "Kolhapur", "Akola"]
KARNATAKA_DISTRICTS = ["Bengaluru", "Mysuru", "Hubballi", "Mangaluru", "Belagavi", "Kalaburagi", "Davanagere", "Ballari", "Vijayapura", "Shivamogga"]
DISEASES = ["Malaria", "Dengue", "Typhoid", "Chikungunya"]

async def seed_surveillance():
    print("--- Seeding Surveillance Data (MH & KA) ONLY ---")
    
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
        # 1. Seed Surveillance Data
        print("Seeding surveillance trends...")
        for state, districts in [("Maharashtra", MAHARASHTRA_DISTRICTS), ("Karnataka", KARNATAKA_DISTRICTS)]:
            for district in districts:
                for disease in DISEASES:
                    # Seed last 14 days
                    for day in range(14):
                        target_date = datetime.now().date() - timedelta(days=day)
                        # Higher numbers for recent dates to show a slight upward trend
                        base_cases = random.randint(5, 15) if day < 5 else random.randint(2, 7)
                        
                        await conn.execute("""
                            INSERT INTO surveillance_data (state, district, disease, case_count, date, week_number)
                            VALUES ($1, $2, $3, $4, $5, $6)
                            ON CONFLICT (district, disease, date)
                            DO UPDATE 
                            SET case_count = surveillance_data.case_count + $4
                        """, state, district, disease, base_cases, target_date, target_date.isocalendar()[1])

        # 2. Seed Outbreak Alerts
        print("Seeding outbreak alerts...")
        for i in range(8):
            state = random.choice(["Maharashtra", "Karnataka"])
            districts = MAHARASHTRA_DISTRICTS if state == "Maharashtra" else KARNATAKA_DISTRICTS
            district = random.choice(districts)
            disease = random.choice(DISEASES)
            status = random.choice(["active", "active", "resolved"])
            case_count = random.randint(20, 50)
            threshold = 15
            confidence = random.uniform(0.8, 0.99)
            
            await conn.execute("""
                INSERT INTO outbreak_alerts (district, state, disease, case_count, threshold, confidence, status)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
            """, district, state, disease, case_count, threshold, confidence, status)
            print(f"Added {status} alert: {disease} in {district}, {state}")

        print("--- Surveillance Seeding Completed ---")

    except Exception as e:
        print(f"Error during seeding: {e}")
    finally:
        await conn.close()

if __name__ == "__main__":
    asyncio.run(seed_surveillance())
