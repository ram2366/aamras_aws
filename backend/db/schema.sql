CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone VARCHAR(15) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('asha', 'doctor', 'health_officer', 'admin')),
  name VARCHAR(100) NOT NULL,
  language VARCHAR(10) DEFAULT 'en',
  district VARCHAR(50),
  state VARCHAR(50),
  created_at TIMESTAMP DEFAULT NOW(),
  last_active TIMESTAMP,
  status VARCHAR(20) DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'busy'))
);

CREATE TABLE patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100),
  phone VARCHAR(15),
  age INT,
  gender VARCHAR(10),
  district VARCHAR(50),
  state VARCHAR(50),
  village VARCHAR(100),
  previous_conditions TEXT,
  medications TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_patients_phone ON patients(phone);

CREATE TABLE assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID REFERENCES patients(id),
  asha_id UUID REFERENCES users(id),
  symptoms JSONB NOT NULL,
  voice_note_url VARCHAR(255),
  image_url VARCHAR(255),
  transcription TEXT,
  language VARCHAR(10),
  created_at TIMESTAMP DEFAULT NOW(),
  is_offline BOOLEAN DEFAULT FALSE,
  synced_at TIMESTAMP
);

CREATE TABLE predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID REFERENCES assessments(id),
  disease VARCHAR(100) NOT NULL,
  confidence DECIMAL(5,4) NOT NULL,
  model_version VARCHAR(20) DEFAULT 'ensemble-v1.0',
  top_3_diseases JSONB,
  risk_level VARCHAR(20) CHECK (risk_level IN ('EMERGENCY', 'URGENT', 'ROUTINE')),
  treatment_plan TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE consultations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID REFERENCES assessments(id),
  asha_id UUID REFERENCES users(id),
  doctor_id UUID REFERENCES users(id),
  patient_id UUID REFERENCES patients(id),
  video_room_id VARCHAR(100),
  case_summary TEXT,
  started_at TIMESTAMP,
  ended_at TIMESTAMP,
  duration_seconds INT,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'completed', 'cancelled'))
);

CREATE TABLE clinical_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id UUID REFERENCES consultations(id),
  doctor_id UUID REFERENCES users(id),
  transcription TEXT,
  soap_notes JSONB,
  icd10_codes TEXT[],
  prescription JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP
);

CREATE TABLE surveillance_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  district VARCHAR(50) NOT NULL,
  state VARCHAR(50) NOT NULL,
  disease VARCHAR(100) NOT NULL,
  case_count INT DEFAULT 1,
  date DATE NOT NULL,
  week_number INT,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(district, disease, date)
);

CREATE TABLE outbreak_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  district VARCHAR(50) NOT NULL,
  state VARCHAR(50) NOT NULL,
  disease VARCHAR(100) NOT NULL,
  case_count INT NOT NULL,
  threshold INT NOT NULL DEFAULT 12,
  confidence DECIMAL(5,4),
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'false_alarm')),
  created_at TIMESTAMP DEFAULT NOW(),
  resolved_at TIMESTAMP
);

-- Indexes
CREATE INDEX idx_assessments_asha ON assessments(asha_id, created_at DESC);
CREATE INDEX idx_predictions_disease ON predictions(disease, created_at DESC);
CREATE INDEX idx_consultations_doctor ON consultations(doctor_id, status);
CREATE INDEX idx_surveillance_district_date ON surveillance_data(district, date DESC);
CREATE INDEX idx_surveillance_disease_date ON surveillance_data(disease, date DESC);
CREATE INDEX idx_users_role_status ON users(role, status);
