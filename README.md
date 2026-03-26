# JanArogya AI

> Bridging the rural-urban healthcare divide with AWS-powered intelligence.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![AWS Bedrock](https://img.shields.io/badge/AWS-Bedrock%20Nova%20Pro-FF9900?logo=amazon-aws)](https://aws.amazon.com/bedrock/)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/Frontend-React%2018-61DAFB?logo=react)](https://react.dev/)

In rural India, the doctor-to-patient ratio can be as low as **1:25,000**. JanArogya AI gives ASHA (Accredited Social Health Activist) workers clinical-grade AI tools — so that geography is no longer a barrier to quality healthcare.

---

## What It Does

| Capability | How |
|---|---|
| **Preliminary Diagnosis** | Amazon Bedrock (Nova Pro) analyzes symptoms and stratifies risk: Emergency / Urgent / Routine |
| **Automated SOAP Notes** | Consultation transcripts are transformed into structured clinical documentation instantly |
| **Smart Prescriptions** | Medication details and frequencies are extracted from natural conversation |
| **ICD-10 Mapping** | Clinical findings are automatically mapped to standard codes for billing and reporting |
| **Medical Transcription** | Near real-time, HIPAA-aware speech-to-text via AWS Transcribe Medical |
| **Video Consultations** | WebRTC-powered telemedicine optimized for low-bandwidth rural networks (Twilio Video) |
| **Disease Surveillance** | District-level outbreak monitoring with automated alerts |
| **WhatsApp Bot** | Patient intake, follow-ups, and health education via Twilio WhatsApp |

---

## Architecture

```mermaid
graph TD
    A[ASHA Worker / Patient] -->|Symptoms & Audio| B(API Gateway)
    B --> C[AWS Lambda — FastAPI]
    C -->|Audio Storage| D[(Amazon S3)]
    C -->|Transcription| E[AWS Transcribe Medical]
    C -->|Clinical AI| F[Amazon Bedrock Nova Pro]
    C -->|Records| G[(PostgreSQL)]
    C -->|Video| H[Twilio Video SDK]
    C -->|Notifications| I[Twilio WhatsApp API]
    J[Specialist Doctor] <-->|Consultation| H
    J -->|Reviews AI Docs| C
```

---

## Tech Stack

**Cloud & AI**
- [Amazon Bedrock](https://aws.amazon.com/bedrock/) (Nova Pro) — generative clinical reasoning
- [AWS Transcribe Medical](https://aws.amazon.com/transcribe/medical/) — clinical speech-to-text
- [AWS Lambda](https://aws.amazon.com/lambda/) + [API Gateway](https://aws.amazon.com/api-gateway/) — serverless compute (SAM-ready)
- [Amazon S3](https://aws.amazon.com/s3/) — encrypted medical audio storage

**Application**
- **Backend**: FastAPI (async Python)
- **Frontend**: React 18 + Vite with role-based dashboards
- **Communication**: Twilio Video & WhatsApp APIs
- **Data**: PostgreSQL 15 (primary) · Redis 7 (cache & session state)
- **Proxy**: Nginx

---

## Project Structure

```
janarogya-ai/
├── backend/
│   ├── db/             # Migrations & connection pooling
│   ├── models/         # Pydantic schemas & data models
│   ├── routers/        # API endpoint definitions
│   ├── services/       # AI & business logic (Bedrock, Transcribe)
│   ├── main.py         # FastAPI entry point
│   ├── Dockerfile
│   └── template.yaml   # AWS SAM deployment template
├── frontend/
│   └── src/
│       ├── components/ # Reusable UI (VideoRoom, etc.)
│       ├── pages/      # Role dashboards (ASHA, Doctor, Admin)
│       └── api/        # Centralized API client
├── whatsapp-bot/       # Twilio webhook handler
├── nginx/nginx.conf    # Reverse proxy routing
├── docker-compose.yml
└── start.sh            # Automated setup script
```

---

## Getting Started

### Prerequisites

- Docker & Docker Compose
- AWS credentials with Bedrock and Transcribe Medical access
- Twilio Account SID & Auth Token

### Setup

```bash
# 1. Clone the repo
git clone https://github.com/your-username/janarogya-ai.git
cd janarogya-ai

# 2. Configure environment variables
cp .env.example .env
# Edit .env with your AWS and Twilio credentials

# 3. Start all services
docker-compose up --build
```

Open `http://localhost` — Nginx will route you to the correct portal based on your role.

### Default Portals

| Role | URL |
|---|---|
| ASHA Worker | `http://localhost` → ASHA Dashboard |
| Specialist Doctor | `http://localhost` → Doctor Dashboard |
| Admin | `http://localhost` → Admin Panel |

---

## Impact

- **40% less documentation time** — doctors spend more time with patients, not paperwork
- **Hours, not weeks** — outbreak surveillance cuts disease response time dramatically  
- **No travel required** — patients receive specialist input from their village

---

## Security

- **JWT authentication** with role-based access control (RBAC)
- **Encrypted at rest** — all S3 objects use server-side encryption
- **HIPAA-aware** transcription pipeline

---

## License

[MIT](LICENSE)
