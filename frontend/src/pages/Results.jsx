import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { telemedicine } from '../api/client'
import { useLanguage } from '../context/LanguageContext'
import { useTranslation } from '../i18n/translations'
import VideoRoom from '../components/VideoRoom'

export default function Results() {
    const nav = useNavigate()
    const { language } = useLanguage()
    const t = useTranslation(language)

    const [result, setResult] = useState(null)
    const [doctors, setDoctors] = useState([])
    const [loadingDocs, setLoadingDocs] = useState(false)
    const [connectingId, setConnectingId] = useState(null)
    const [videoSession, setVideoSession] = useState(null) // { token, roomName }

    const RISK_CONFIG = {
        EMERGENCY: { emoji: '', label: t.emergencyLabel, bg: '#fef2f2', action: t.emergencyAction },
        URGENT: { emoji: '', label: t.urgentLabel, bg: '#fffbeb', action: t.urgentAction },
        ROUTINE: { emoji: '', label: t.routine, bg: '#f0fdf4', action: t.routineAction },
    }

    useEffect(() => {
        const r = sessionStorage.getItem('mc_result')
        if (!r) { nav('/'); return }
        const parsed = JSON.parse(r)
        setResult(parsed)
        setLoadingDocs(true)
        telemedicine.listDoctors({ district: parsed.district || '', state: parsed.state || '' })
            .then(res => setDoctors(res.data))
            .catch(() => { })
            .finally(() => setLoadingDocs(false))
    }, [nav])

    async function handleConnect(doc) {
        if (!result) return
        setConnectingId(doc.id)
        try {
            const res = await telemedicine.connect({
                doctor_id: doc.id,
                patient_id: result.patient_id,
                assessment_id: result.assessment_id,
                district: result.district,
                state: result.state
            })
            const consultationId = res.data.consultation_id
            const tokenRes = await telemedicine.token(consultationId)
            setVideoSession({ token: tokenRes.data.token, roomName: tokenRes.data.room_name })
        } catch (err) {
            alert(err.response?.data?.detail || "Connection failed")
        } finally {
            setConnectingId(null)
        }
    }

    if (!result) return null

    // ── Full-screen video mode ─────────────────────────────────────────────
    if (videoSession) {
        return (
            <div style={{ minHeight: '100vh', background: '#0f172a', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ marginBottom: 16, color: '#94a3b8', fontSize: '0.9rem' }}>
                    🔴 Live Consultation — {videoSession.roomName}
                </div>
                <VideoRoom
                    token={videoSession.token}
                    roomName={videoSession.roomName}
                    onEnd={() => setVideoSession(null)}
                    isDoctor={false}
                />
            </div>
        )
    }

    const top = result.top_prediction
    const risk = RISK_CONFIG[result.risk_level] || RISK_CONFIG.ROUTINE
    const conf = Math.round((result.ensemble_confidence || top?.confidence || 0) * 100)
    const treat = result.treatment_plan || ''
    const hosp = result.nearest_hospitals?.[0]

    return (
        <div className="page">
            <div className="page-container fade-up" style={{ paddingBottom: 90, maxWidth: '600px', margin: '0 auto' }}>
                <div style={{ padding: '20px 0 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
                    <button onClick={() => nav('/')} style={{ background: '#f1f5f9', border: 'none', color: '#475569', width: 40, height: 40, borderRadius: 10, cursor: 'pointer', fontSize: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg style={{ width: 18, height: 18 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                    </button>
                    <div><div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#111827' }}>{t.diagnosisResult}</div></div>
                </div>

                <div style={{ background: risk.bg, border: `2px solid`, borderColor: result.risk_level === 'EMERGENCY' ? '#fca5a5' : result.risk_level === 'URGENT' ? '#fcd34d' : '#86efac', borderRadius: 14, padding: '18px 20px', marginBottom: 16, textAlign: 'center' }}>
                    <div style={{ fontSize: '2.5rem', marginBottom: 4 }}>{risk.emoji}</div>
                    <div style={{ fontWeight: 800, fontSize: '1.3rem', color: result.risk_level === 'EMERGENCY' ? '#dc2626' : result.risk_level === 'URGENT' ? '#d97706' : '#16a34a' }}>{risk.label}</div>
                    <div style={{ marginTop: 6, fontSize: '1rem', fontWeight: 600, color: '#374151' }}>{risk.action}</div>
                </div>

                <div className="card" style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                        <div>
                            <div style={{ fontSize: '.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: .5 }}>{t.primaryDiagnosis}</div>
                            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1e293b', marginTop: 2 }}>{top?.disease}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0d9488' }}>{conf}%</div>
                            <div style={{ fontSize: '.75rem', color: '#64748b' }}>{t.confidence}</div>
                        </div>
                    </div>
                    <div className="conf-bar" style={{ height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                        <div className="conf-fill" style={{ width: `${conf}%`, height: '100%', background: '#0d9488' }} />
                    </div>
                    {result.top_3?.length > 1 && (
                        <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
                            <div style={{ fontSize: '.8rem', color: '#64748b', fontWeight: 600, marginBottom: 12, letterSpacing: '0.5px' }}>{t.otherPossibilities}</div>
                            {result.top_3.slice(1).map((p, i) => (
                                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: '.9rem' }}>
                                    <span style={{ color: '#475569', fontWeight: 500 }}>{p.disease}</span>
                                    <span style={{ fontWeight: 700, color: '#64748b' }}>{Math.round(p.confidence * 100)}%</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {treat && (
                    <div className="card" style={{ marginBottom: 12 }}>
                        <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 16, display: 'flex', gap: 8, alignItems: 'center', color: '#1e293b' }}>{t.treatmentPlan}</div>
                        {treat.split('.').filter(Boolean).map((line, i) => (
                            <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 10, fontSize: '0.95rem', color: '#334155' }}>
                                <span style={{ color: '#0d9488', fontWeight: 'bold' }}>•</span>
                                <span>{line.trim()}</span>
                            </div>
                        ))}
                    </div>
                )}

                <div className="card" style={{ marginBottom: 12, background: result.risk_level === 'ROUTINE' ? 'white' : '#f8fafc', border: result.risk_level === 'ROUTINE' ? '1px solid #e2e8f0' : '2px solid #0d9488' }}>
                    <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 16, display: 'flex', gap: 8, alignItems: 'center', color: '#1e293b' }}>{t.connectWithSpecialist}</div>
                    {loadingDocs ? (
                        <div style={{ textAlign: 'center', padding: '12px' }}>
                            <div style={{ width: 24, height: 24, border: '3px solid #f3f3f3', borderTop: '3px solid #0d9488', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto' }} />
                        </div>
                    ) : doctors.length === 0 ? (
                        <div style={{ fontSize: '0.9rem', color: '#64748b', textAlign: 'center', padding: '12px 0' }}>{t.noDoctorsAvailable}</div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            {doctors.map(doc => (
                                <div key={doc.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', background: 'white', borderRadius: '10px', boxShadow: '0 1px 2px rgba(0,0,0,0.05)', border: '1px solid #f1f5f9' }}>
                                    <div>
                                        <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.95rem' }}>Dr. {doc.name}</div>
                                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{doc.district}, {doc.state}</div>
                                    </div>
                                    <button onClick={() => handleConnect(doc)} disabled={connectingId === doc.id}
                                        style={{ background: '#0d9488', border: 'none', color: 'white', padding: '6px 14px', borderRadius: '6px', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', opacity: connectingId === doc.id ? 0.7 : 1 }}>
                                        {connectingId === doc.id ? 'Joining...' : t.connectNow}
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {hosp && (
                    <div className="card" style={{ marginBottom: 12 }}>
                        <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 12, display: 'flex', gap: 8, alignItems: 'center', color: '#1e293b' }}>{t.nearestFacility}</div>
                        <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '1.05rem' }}>{hosp.name}</div>
                        {hosp.address && <div style={{ fontSize: '.875rem', color: '#64748b', marginTop: 4 }}>{hosp.address}</div>}
                        {hosp.phone && <a href={`tel:${hosp.phone}`} className="btn btn-outline" style={{ marginTop: 16, display: 'inline-flex', alignItems: 'center', gap: 8 }}>{hosp.phone}</a>}
                    </div>
                )}

                {result.risk_level === 'EMERGENCY' && (
                    <a href="tel:108" className="btn btn-danger btn-full btn-lg" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '16px' }}>
                        {t.call108Emergency}
                    </a>
                )}

                <button onClick={() => nav('/')} className="btn btn-outline btn-full" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <svg style={{ width: 18, height: 18 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                    {t.newAssessment}
                </button>
            </div>
        </div>
    )
}
