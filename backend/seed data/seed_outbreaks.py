import asyncio
import os
import random
import asyncpg
import ssl
from dotenv import load_dotenv

# Load environment variables from .env
dotenv_path = os.path.join(os.path.dirname(__file__), '.env')
load_dotenv(dotenv_path)

DATABASE_URL = os.getenv("DATABASE_URL")

MAHARASHTRA_DISTRICTS = ["Mumbai", "Pune", "Nagpur", "Nashik", "Thane", "Aurangabad", "Solapur", "Amravati", "Kolhapur", "Akola"]
DISEASES = ["Malaria", "Dengue", "Typhoid", "Chikungunya"]

async def seed_outbreaks():
    print("--- Seeding ONLY Outbreak Alerts ---")
    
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
        for i in range(5):
            district = random.choice(MAHARASHTRA_DISTRICTS)
            disease = random.choice(DISEASES)
            status = random.choice(["active", "active", "resolved"])
            case_count = random.randint(15, 45)
            threshold = 12
            confidence = random.uniform(0.75, 0.98)
            
            await conn.execute("""
                INSERT INTO outbreak_alerts (district, state, disease, case_count, threshold, confidence, status)
                VALUES ($1, 'Maharashtra', $2, $3, $4, $5, $6)
            """, district, disease, case_count, threshold, confidence, status)
            print(f"Added {status} alert: {disease} in {district} ({case_count} cases)")

        print("--- Outbreak Seeding Completed ---")

    except Exception as e:
        print(f"Error during seeding: {e}")
    finally:
        await conn.close()

if __name__ == "__main__":
    asyncio.run(seed_outbreaks())
