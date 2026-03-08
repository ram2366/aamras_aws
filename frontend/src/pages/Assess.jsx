import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { assess, patients } from '../api/client'
import { useLanguage } from '../context/LanguageContext'
import { useTranslation } from '../i18n/translations'

export default function Assess() {
    const nav = useNavigate()
    const { language } = useLanguage()
    const t = useTranslation(language)

    const [user] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('mc_user') || '{}')
        } catch {
            return {}
        }
    })

    // Multi-step state: 'lookup' | 'register' | 'history' | 'assess'
    const [step, setStep] = useState('lookup')
    const [patient, setPatient] = useState(null)
    const [patientHistory, setPatientHistory] = useState([])

    // Form states
    const [phone, setPhone] = useState('')
    const [patientName, setPatientName] = useState('')
    const [age, setAge] = useState('')
    const [gender, setGender] = useState('female')
    const [village, setVillage] = useState('')
    const [prevConditions, setPrevConditions] = useState('')
    const [meds, setMeds] = useState('')
    const [symptoms, setSymptoms] = useState('')

    // UI states
    const [recording, setRec] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const mediaRef = useRef(null)
    const chunksRef = useRef([])

    // Lookup patient by phone
    async function handleLookup(e) {
        e.preventDefault()
        if (phone.length < 10) { setError(t.enterPhone); return }
        setLoading(true); setError('')
        try {
            const res = await patients.search({ phone })
            if (res.data.length > 0) {
                const p = res.data[0]
                setPatient(p)
                // Fetch history
                const hRes = await patients.history(p.id)
                setPatientHistory(hRes.data)
                setStep('history')
            } else {
                setError(t.patientNotFound)
                // Allow user to register
            }
        } catch (err) {
            setError(t.patientNotFound)
        } finally {
            setLoading(false)
        }
    }

    // Register new patient
    async function handleRegister(e) {
        e.preventDefault()
        if (!patientName) { setError(t.fullName + ' is required.'); return }
        setLoading(true); setError('')
        try {
            const res = await patients.create({
                name: patientName,
                phone,
                age: parseInt(age),
                gender,
                district: user.district || 'Unknown',
                state: user.state || 'Maharashtra',
                village,
                previous_conditions: prevConditions,
                medications: meds
            })
            setPatient(res.data)
            setStep('assess')
        } catch (err) {
            setError(err.response?.data?.detail || 'Registration failed.')
        } finally {
            setLoading(false)
        }
    }

    async function toggleMic() {
        if (recording) {
            mediaRef.current?.stop()
            setRec(false)
            return
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
            const mr = new MediaRecorder(stream)
            chunksRef.current = []
            mr.ondataavailable = e => chunksRef.current.push(e.data)
            mr.onstop = async () => {
                stream.getTracks().forEach(t_track => t_track.stop())

                const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
                const formData = new FormData()
                formData.append('file', blob, 'recording.webm')
                formData.append('language', language || 'en')

                setSymptoms('[Transcribing...]')
                try {
                    const res = await api.post('/transcribe', formData)
                    setSymptoms(res.data.text || '')
                } catch (err) {
                    setSymptoms('')
                    setError('Transcription failed. Please type symptoms manually.')
                }
            }

            mediaRef.current = mr
            mr.start()
            setRec(true)
        } catch {
            setError('Microphone access denied.')
        }
    }

    async function handleAssessSubmit(e) {
        e.preventDefault()
        if (!symptoms.trim()) { setError(t.describeSymptoms); return }
        setLoading(true); setError('')
        try {
            const res = await assess.run({
                text: symptoms,
                language: language || 'en',
                patient_id: patient.id,
                patient_age: patient.age,
                patient_gender: patient.gender,
                district: user.district || 'Unknown',
                state: user.state || 'Maharashtra',
            })
            sessionStorage.setItem('mc_result', JSON.stringify(res.data))
            nav('/results')
        } catch (err) {
            setError(err.response?.data?.detail || 'Assessment failed.')
        } finally {
            setLoading(false)
        }
    }

    const reset = () => {
        setStep('lookup')
        setPatient(null)
        setPatientHistory([])
        setPhone('')
        setPatientName('')
        setAge('')
        setVillage('')
        setPrevConditions('')
        setMeds('')
        setSymptoms('')
        setError('')
    }

    return (
        <div className="page" style={{ background: '#f8fafc', padding: '20px' }}>
            <div className="page-container fade-up" style={{ paddingBottom: 100, maxWidth: '600px', width: '100%' }}>

                {/* STEP 1: LOOKUP */}
                {step === 'lookup' && (
                    <div className="card" style={{ padding: '32px', textAlign: 'center' }}>
                        <div style={{ background: '#f0fdfa', color: '#0d9488', width: '64px', height: '64px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                            <svg className="icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                        </div>
                        <h2 style={{ fontSize: '1.5rem', fontWeight: '800', marginBottom: '8px' }}>{t.patientLookup}</h2>
                        <p style={{ color: '#64748b', marginBottom: '32px' }}>{t.searchPhoneNumber}</p>

                        <form onSubmit={handleLookup}>
                            <div className="input-group" style={{ marginBottom: '24px' }}>
                                <input
                                    className="input"
                                    type="tel"
                                    placeholder={t.enterPhone}
                                    value={phone}
                                    onChange={e => setPhone(e.target.value)}
                                    style={{ textAlign: 'center', fontSize: '1.1rem', letterSpacing: '1px' }}
                                    autoFocus
                                />
                            </div>
                            {error && <div style={{ color: '#ef4444', fontSize: '0.875rem', marginBottom: '16px', fontWeight: '600' }}>{error}</div>}
                            <button className="btn btn-primary btn-full" disabled={loading} type="submit" style={{ marginBottom: '12px' }}>
                                {loading ? <div className="spinner" /> : t.findPatient}
                            </button>

                            {(error || phone.length >= 10) && (
                                <button
                                    className="btn btn-full"
                                    type="button"
                                    onClick={() => setStep('register')}
                                    style={{ background: '#f1f5f9', color: '#475569' }}
                                >
                                    {t.registerNewPatient}
                                </button>
                            )}
                        </form>
                    </div>
                )}

                {/* STEP 2A: HISTORY / FOUND */}
                {step === 'history' && (
                    <div className="fade-up">
                        <div className="card" style={{ padding: '24px', marginBottom: '20px', border: '1px solid #0d9488' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                    <h2 style={{ fontSize: '1.25rem', fontWeight: '800' }}>{patient.name}</h2>
                                    <p style={{ color: '#64748b', fontSize: '0.85rem' }}>{patient.phone} • {patient.age}y • {t[patient.gender] || patient.gender}</p>
                                </div>
                                <button onClick={reset} style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '0.8rem', cursor: 'pointer' }}>{t.change}</button>
                            </div>
                        </div>

                        <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
                            <h3 style={{ fontSize: '0.9rem', fontWeight: '800', color: '#1e293b', marginBottom: '16px', letterSpacing: '0.5px' }}>{t.pastAssessments}</h3>
                            {patientHistory.length === 0 ? (
                                <p style={{ color: '#94a3b8', fontSize: '0.9rem', fontStyle: 'italic' }}>{t.noPreviousAssessments}</p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    {patientHistory.map((h, i) => (
                                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', borderRadius: '12px', background: '#f8fafc' }}>
                                            <div>
                                                <div style={{ fontWeight: '700', fontSize: '0.9rem' }}>{h.disease}</div>
                                                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{new Date(h.created_at).toLocaleDateString()}</div>
                                            </div>
                                            <span style={{ fontSize: '0.75rem', fontWeight: '800', color: h.risk_level === 'HIGH' ? '#ef4444' : '#16a34a' }}>{h.risk_level === 'HIGH' ? t.highRisk : h.risk_level === 'MEDIUM' ? t.mediumRisk : t.routine}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <button className="btn btn-primary btn-full" onClick={() => setStep('assess')}>
                            {t.startNewAssessment}
                        </button>
                    </div>
                )}

                {/* STEP 2B: REGISTER */}
                {step === 'register' && (
                    <div className="card fade-up" style={{ padding: '32px' }}>
                        <h2 style={{ fontSize: '1.5rem', fontWeight: '800', marginBottom: '8px' }}>{t.newPatient}</h2>
                        <p style={{ color: '#64748b', marginBottom: '32px' }}>{t.noRecordFound.replace('{phone}', phone)}</p>

                        <form onSubmit={handleRegister}>
                            <div className="input-group" style={{ marginBottom: '20px' }}>
                                <label className="input-label">{t.fullName}</label>
                                <input
                                    className="input"
                                    type="text"
                                    required
                                    placeholder={t.fullName}
                                    value={patientName}
                                    onChange={e => setPatientName(e.target.value)}
                                />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                                <div className="input-group">
                                    <label className="input-label">{t.age}</label>
                                    <select
                                        className="input"
                                        required
                                        value={age}
                                        onChange={e => setAge(e.target.value)}
                                    >
                                        <option value="">{t.selectAge || 'Select Age'}</option>
                                        {[...Array(121).keys()].map(i => (
                                            <option key={i} value={i}>{i}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="input-group">
                                    <label className="input-label">{t.gender}</label>
                                    <select className="input" value={gender} onChange={e => setGender(e.target.value)}>
                                        <option value="female">{t.female}</option>
                                        <option value="male">{t.male}</option>
                                        <option value="other">{t.other}</option>
                                    </select>
                                </div>
                            </div>

                            <div className="input-group" style={{ marginBottom: '20px' }}>
                                <label className="input-label">{t.village}</label>
                                <input
                                    className="input"
                                    type="text"
                                    placeholder={t.village}
                                    value={village}
                                    onChange={e => setVillage(e.target.value)}
                                />
                            </div>

                            <div className="input-group" style={{ marginBottom: '20px' }}>
                                <label className="input-label">{t.previousConditions}</label>
                                <textarea
                                    className="input"
                                    rows={2}
                                    placeholder="e.g. Diabetes, Hypertension..."
                                    value={prevConditions}
                                    onChange={e => setPrevConditions(e.target.value)}
                                    style={{ resize: 'none' }}
                                />
                            </div>

                            <div className="input-group" style={{ marginBottom: '24px' }}>
                                <label className="input-label">{t.currentMedications}</label>
                                <textarea
                                    className="input"
                                    rows={2}
                                    placeholder="e.g. Metformin 500mg..."
                                    value={meds}
                                    onChange={e => setMeds(e.target.value)}
                                    style={{ resize: 'none' }}
                                />
                            </div>
                            {error && <div style={{ color: '#ef4444', fontSize: '0.875rem', marginBottom: '16px' }}>{error}</div>}
                            <div style={{ display: 'flex', gap: '12px' }}>
                                <button className="btn" type="button" onClick={reset} style={{ flex: 1 }}>{t.back}</button>
                                <button className="btn btn-primary" disabled={loading} type="submit" style={{ flex: 2 }}>
                                    {loading ? <div className="spinner" /> : t.registerAndProceed}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* STEP 3: ASSESS */}
                {step === 'assess' && (
                    <div className="fade-up">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
                            <button onClick={reset} style={{ background: '#f1f5f9', border: 'none', width: '36px', height: '36px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <svg style={{ width: 18, height: 18 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                            </button>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: '800' }}>{t.assessmentTitle.replace('{name}', patient.name)}</h2>
                        </div>

                        {/* Voice Interaction Card */}
                        <div
                            style={{
                                background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                                padding: '32px 24px',
                                borderRadius: '24px',
                                color: 'white',
                                textAlign: 'center',
                                marginBottom: '24px',
                                boxShadow: '0 10px 25px rgba(13, 148, 136, 0.2)'
                            }}
                        >
                            <div style={{ fontSize: '0.95rem', fontWeight: '600', marginBottom: '24px', opacity: 0.9 }}>
                                {recording ? t.recordingSymptoms : t.tapMicRecord}
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'center' }}>
                                <button
                                    className={`mic-btn ${recording ? 'recording' : ''}`}
                                    style={{ width: '100px', height: '100px', background: 'white', color: recording ? '#ef4444' : '#0d9488' }}
                                    onClick={toggleMic}
                                    type="button"
                                >
                                    {recording ? (
                                        <svg className="icon-xl" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
                                    ) : (
                                        <svg className="icon-xl" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                                            <path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" x2="12" y1="19" y2="22" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className="card" style={{ padding: '28px' }}>
                            <form onSubmit={handleAssessSubmit}>
                                <div className="input-group" style={{ marginBottom: '24px' }}>
                                    <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                                        {t.currentSymptoms}
                                    </label>
                                    <textarea
                                        className="input"
                                        rows={4}
                                        required
                                        placeholder={t.describeSymptoms}
                                        value={symptoms}
                                        onChange={e => setSymptoms(e.target.value)}
                                        style={{ resize: 'none', background: '#f8fafc' }}
                                    />
                                </div>

                                {error && <div style={{ background: '#fff1f2', color: '#e11d48', padding: '14px', borderRadius: '12px', fontSize: '0.875rem', marginBottom: '20px', fontWeight: '600' }}>{error}</div>}

                                <button className="btn btn-primary btn-full" type="submit" disabled={loading || recording}>
                                    {loading ? <div className="spinner" /> : t.runAiDiagnosis}
                                </button>
                            </form>
                        </div>
                    </div>
                )}

            </div>
        </div>
    )
}
