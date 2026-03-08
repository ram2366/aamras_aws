import { useState, useEffect, useRef } from 'react'
import api, { telemedicine, docs, auth } from '../api/client'
import VideoRoom from '../components/VideoRoom'
import { useLanguage } from '../context/LanguageContext'
import { useTranslation } from '../i18n/translations'
import logo from '../assets/janarogya-logo.png'
import LanguageSelector from '../components/LanguageSelector'


// ── Icons ───────────────────────────────────────────────────────────────────
const IconQueue = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
const IconConsultation = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon"><path d="M23 7l-7 5 7 5V7z" /><rect x="1" y="5" width="15" height="14" rx="2" ry="2" /></svg>
const IconNotes = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>
const IconLogout = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
const IconRefresh = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon-sm"><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>
const IconCheck = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 48, height: 48, color: '#10b981' }}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
const IconJoin = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon-sm"><path d="M15 3h6v6" /><path d="M10 14L21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg>
const IconEnd = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon-sm"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /></svg>
const IconMic = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon-sm"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></svg>
const IconMicOff = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon-sm"><line x1="1" y1="1" x2="23" y2="23" /><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" /><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></svg>
const IconCam = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon-sm"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg>
const IconCamOff = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon-sm"><line x1="1" y1="1" x2="23" y2="23" /><path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.34m-7.72-2.06a4 4 0 1 1-5.56-5.56" /></svg>
const IconUser = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 56, height: 56 }}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
const IconMagic = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon-sm"><path d="M12 2v2" /><path d="M12 20v2" /><path d="M4.93 4.93l1.41 1.41" /><path d="M17.66 17.66l1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="M6.34 17.66l-1.41 1.41" /><path d="M19.07 4.93l-1.41 1.41" /></svg>

export default function DoctorDashboard({ onLogout }) {
    const { language } = useLanguage()
    const t = useTranslation(language)
    const [view, setView] = useState('Queue')
    const [user, setUser] = useState({})

    const [queue, setQueue] = useState([])
    const [active, setActive] = useState(null)
    const [history, setHistory] = useState([])

    const [transcript, setTranscript] = useState('')
    const [soap, setSoap] = useState(null)
    const [prescription, setPrescription] = useState([])
    const [loadSoap, setLoadSoap] = useState(false)
    const [videoSession, setVideoSession] = useState(null) // { token, roomName }

    useEffect(() => {
        auth.me().then(r => setUser(r.data)).catch(() => { })
        fetchQueue()
        fetchHistory()
        const id = setInterval(fetchQueue, 15000)
        return () => clearInterval(id)
    }, [])
    useEffect(() => {
        api.put('/auth/status', { status: 'online' })
        const heartbeat = setInterval(() => {
            api.put('/auth/status', { status: 'online' })
        }, 90000)
        const handleUnload = () => api.put('/auth/status', { status: 'offline' })
        window.addEventListener('beforeunload', handleUnload)
        return () => {
            clearInterval(heartbeat)
            window.removeEventListener('beforeunload', handleUnload)
            api.put('/auth/status', { status: 'offline' })
        }
    }, [])

    async function fetchQueue() {
        try {
            const r = await telemedicine.queue()
            setQueue(r.data || [])
        } catch { }
    }

    async function fetchHistory() {
        try {
            const r = await telemedicine.history()
            setHistory(r.data || [])
        } catch { }
    }

    async function generateSoap(providedTranscript) {
        const textToUse = providedTranscript || transcript
        if (!textToUse?.trim() || textToUse === '[Processing audio...]') return
        setLoadSoap(true)
        try {
            const [soapRes, presRes] = await Promise.all([
                docs.soap({ transcription: textToUse }),
                docs.prescription({ transcription: textToUse })
            ])
            setSoap(soapRes.data)
            setPrescription(presRes.data.medications || [])
            setView('Notes')
        } catch (err) {
            console.error("SOAP generation failed:", err)
            alert("AI analysis failed. Please try again or type notes manually.")
        }
        setLoadSoap(false)
    }

    async function handleSaveNotes() {
        if (!active) return
        try {
            await docs.save({
                consultation_id: active.id,
                doctor_id: user.id,
                patient_id: active.patient_id || null, // Ensure we send null if missing instead of undefined
                transcription: transcript,
                soap_notes: soap || {},
                prescription: prescription || []
            })
            alert("Clinical notes saved to patient history.")
            setActive(null)
            setSoap(null)
            setTranscript('')
            setPrescription([])
            fetchHistory()
            setView('Queue')
        } catch (err) {
            console.error("Save failed:", err.response?.data)
            alert("Failed to save notes. Error: " + (err.response?.data?.detail || "Unknown error"))
        }
    }

    async function accept(item) {
        setActive(item)
        setSoap(null)
        setTranscript('')
        setPrescription([])
        // NOTE: Do NOT set videoSession(null) here — that would unmount VideoRoom
        // and release camera/mic, then immediately re-acquire on remount, causing
        // a race condition that turns both cameras black.
        try {
            const res = await telemedicine.token(item.id)
            setVideoSession({ token: res.data.token, roomName: res.data.room_name })
            setView('Consultation')
        } catch (err) {
            alert("Failed to join video room")
            setActive(null)
        }
    }

    function endCall() {
        console.log("Ending call for patient:", active?.id)
        if (active) {
            telemedicine.end(active.id).catch(e => console.error("End call API failed:", e))
            console.log("Transitioning to Notes view...")
            setView('Notes')
        } else {
            console.warn("endCall called but no active patient")
            setView('Queue')
            setVideoSession(null)
        }
    }

    const stats = [
        { val: queue.length, label: t.pending },
        { val: queue.filter(q => q.risk_level === 'EMERGENCY').length, label: t.emergency },
        { val: queue.filter(q => q.risk_level === 'URGENT').length, label: t.urgent },
        { val: queue.filter(q => q.risk_level === 'ROUTINE').length, label: t.routine },
    ]

    return (
        <div className="dr-app">
            <DoctorSidebar view={view} setView={setView} user={user} onLogout={onLogout} active={active} t={t} />
            <div className="dr-main">
                {view === 'Queue' && <QueueView stats={stats} queue={queue} onAccept={accept} fetchQueue={fetchQueue} t={t} />}

                {(view === 'Consultation' || videoSession) && (
                    <div style={{ display: view === 'Consultation' ? 'block' : 'none' }}>
                        <ConsultView
                            active={active}
                            onEnd={endCall}
                            videoSession={videoSession}
                            isEnded={view === 'Notes'}
                            t={t}
                        />
                    </div>
                )}

                {view === 'Notes' && (
                    <NotesView
                        active={active}
                        transcript={transcript} setTranscript={setTranscript}
                        soap={soap} loading={loadSoap}
                        onGenerate={() => generateSoap(transcript)}
                        onSave={handleSaveNotes}
                        prescription={prescription}
                        videoSession={videoSession}
                        setVideoSession={setVideoSession}
                        t={t}
                    />
                )}

                {view === 'History' && <HistoryView history={history} fetchHistory={fetchHistory} t={t} />}
            </div>
        </div>
    )
}

function DoctorSidebar({ view, setView, user, onLogout, active, t }) {
    const navItems = [
        { id: 'Queue', icon: <IconQueue />, label: t.patientQueue },
        { id: 'History', icon: <IconNotes />, label: t.pastPatients },
        { id: 'Consultation', icon: <IconConsultation />, label: t.activeCall, badge: active ? '●' : null },
    ]
    return (
        <div className="dr-sidebar">
            <div className="dr-sidebar-logo">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                    <img src={logo} alt="JanArogya" style={{ height: '48px', width: 'auto' }} />
                </div>
                {/* <h1>JanArogya</h1> */}
                <p>Dr. {user.name || 'Username'}</p>
            </div>
            <div className="dr-sidebar-nav">
                <div style={{ padding: '0 12px 16px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#94a3b8', marginBottom: '6px', paddingLeft: '4px' }}>{t.language}</div>
                    <LanguageSelector />
                </div>
                {navItems.map(n => (
                    <button key={n.id} className={`dr-nav-item${view === n.id ? ' active' : ''}`} onClick={() => setView(n.id)}>
                        <span className="dr-nav-icon">{n.icon}</span>
                        {n.label}
                        {n.badge && <span style={{ marginLeft: 'auto', color: '#4ade80', fontSize: '.7rem' }}>{n.badge}</span>}
                    </button>
                ))}
            </div>
            <div style={{ padding: '12px 12px 20px' }}>
                <button className="dr-nav-item logout-btn" onClick={onLogout}>
                    <span className="dr-nav-icon"><IconLogout /></span> {t.logout}
                </button>
            </div>
        </div>
    )
}

function QueueView({ stats, queue, onAccept, fetchQueue, t }) {
    return (
        <div>
            <div className="dr-topbar">
                <div>
                    <div className="dr-topbar-title">{t.patientQueue}</div>
                    <div className="dr-topbar-sub">{t.liveRequests}</div>
                </div>
                <button className="dr-btn dr-btn-ghost dr-btn-sm" onClick={fetchQueue}><IconRefresh /> {t.refresh}</button>
            </div>
            <div className="dr-content">
                <div className="dr-stats-grid">
                    {stats.map((s, i) => (
                        <div key={i} className="dr-stat-card">
                            <div className="dr-stat-val">{s.val}</div>
                            <div className="dr-stat-label">{s.label}</div>
                        </div>
                    ))}
                </div>

                <div className="dr-card-title">{t.incomingRequests}</div>
                {queue.length === 0 ? (
                    <div className="dr-card" style={{ textAlign: 'center', padding: '80px 20px' }}>
                        <div style={{ marginBottom: 20, opacity: 0.5 }}><IconCheck /></div>
                        <div style={{ fontWeight: 700, fontSize: '1.2rem', color: '#1e293b' }}>{t.queueIsClear}</div>
                        <div style={{ fontSize: '.9rem', marginTop: 8, color: '#64748b' }}>{t.noRequestsNote}</div>
                    </div>
                ) : queue.map((q, i) => (
                    <div key={i} className="dr-queue-row fade-up" style={{ animationDelay: `${i * 0.05}s` }}>
                        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                            <div style={{ width: 44, height: 44, borderRadius: 12, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#64748b' }}>
                                {q.age || '?'}
                            </div>
                            <div>
                                <div className="dr-queue-disease">{q.disease || 'Unknown Symptoms'}</div>
                                <div className="dr-queue-meta">{q.gender || ''} · {q.district || ''} · Patient Ref: {q.id.slice(0, 8)}</div>
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                            <span className={`dr-badge dr-badge-${(q.risk_level || 'routine').toLowerCase()}`}>{t[(q.risk_level || 'routine').toLowerCase()]}</span>
                            <button className="dr-btn dr-btn-teal dr-btn-sm" onClick={() => onAccept(q)}><IconJoin /> {t.joinCall}</button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

function ConsultView({ active, onEnd, videoSession, isEnded, t }) {
    if (!active) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#64748b' }}>
            <div style={{ textAlign: 'center' }}>
                <div style={{ marginBottom: 24, opacity: 0.3 }}><IconConsultation style={{ width: 64, height: 64 }} /></div>
                <div style={{ fontWeight: 700, fontSize: '1.4rem', color: '#1e293b' }}>{t.joinConsultation}</div>
                <div style={{ fontSize: '1rem', marginTop: 10 }}>{t.selectPatientQueue}</div>
            </div>
        </div>
    )

    return (
        <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
            <div className="dr-topbar" style={{ flexShrink: 0 }}>
                <div>
                    <div className="dr-topbar-title">{t.consultingWith}: {active.disease || t.patient}</div>
                    <div className="dr-topbar-sub">
                        <span className={`dr-badge dr-badge-${(active.risk_level || 'routine').toLowerCase()}`} style={{ marginRight: 8 }}>{t[(active.risk_level || 'routine').toLowerCase()]}</span>
                        {t.id}: {active.id.slice(0, 8)} · {active.district}
                    </div>
                </div>
                <button className="dr-btn dr-btn-red" onClick={onEnd}><IconEnd /> {t.endConsultation}</button>
            </div>

            <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, padding: 20, overflow: 'hidden' }}>
                <div style={{ background: '#0f172a', borderRadius: 24, overflow: 'hidden', position: 'relative' }}>
                    {videoSession ? (
                        <VideoRoom
                            token={videoSession.token}
                            roomName={videoSession.roomName}
                            onEnd={onEnd}
                            isEnded={isEnded}
                            isDoctor={true}
                        />
                    ) : (
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', flexDirection: 'column', gap: 16 }}>
                            <div className="spinner" style={{ borderColor: 'rgba(255,255,255,0.1)', borderTopColor: 'white' }} />
                            <div style={{ opacity: 0.6, fontSize: '.9rem' }}>{t.initializingBridge}</div>
                        </div>
                    )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <div className="dr-card" style={{ margin: 0, padding: 20 }}>
                        <div style={{ fontSize: '.75rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: 1, marginBottom: 12 }}>{t.patientProfile}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                            <div style={{ width: 48, height: 48, borderRadius: 14, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>👤</div>
                            <div>
                                <div style={{ fontWeight: 800, color: '#1e293b' }}>{active.gender}, {active.age}y</div>
                                <div style={{ fontSize: '.8rem', color: '#64748b' }}>{active.district}</div>
                            </div>
                        </div>
                        <div style={{ padding: '12px', background: '#f8fafc', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                            <div style={{ fontSize: '.7rem', fontWeight: 700, color: '#0d9488', marginBottom: 4 }}>{t.symptomaticMatch}</div>
                            <div style={{ fontWeight: 700, fontSize: '.95rem', color: '#1e293b' }}>{active.disease}</div>
                        </div>
                    </div>

                    <div className="dr-card" style={{ margin: 0, flex: 1, padding: 20 }}>
                        <div style={{ fontSize: '.75rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: 1, marginBottom: 12 }}>{t.caseContext}</div>
                        <p style={{ fontSize: '.9rem', color: '#334151', lineHeight: 1.6 }}>
                            {t.ashaScreeningNote.replace('{risk}', t[(active.risk_level || 'routine').toLowerCase()])}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}

function NotesView({ active, transcript, setTranscript, soap, loading, onGenerate, onSave, prescription, videoSession, setVideoSession, t }) {
    return (
        <div>
            <div className="dr-topbar">
                <div>
                    <div className="dr-topbar-title">{t.clinicalDocumentation}</div>
                    <div className="dr-topbar-sub">{t.forPatientId}: {active?.id?.slice(0, 8)}</div>
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                    {(soap || (transcript && transcript.trim())) && (
                        <button className="dr-btn dr-btn-teal" onClick={onSave}>
                            <IconCheck style={{ width: 18, height: 18, color: 'white' }} /> {t.finalizeSave}
                        </button>
                    )}
                </div>
            </div>
            <div className="dr-content">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                    <div className="dr-card" style={{ margin: 0 }}>
                        <label className="dr-input-label">{t.consultationNotes}</label>
                        <textarea
                            className="dr-input"
                            rows={15}
                            placeholder={t.writeNotesHere}
                            value={transcript}
                            onChange={e => setTranscript(e.target.value)}
                            style={{ marginBottom: 16, fontSize: '1rem', lineHeight: '1.6' }}
                        />

                        <div style={{ display: 'flex', gap: 12 }}>
                            <button className="dr-btn dr-btn-teal" onClick={onGenerate} disabled={loading || !transcript.trim()}>
                                {loading ? <div className="spinner" /> : <IconMagic />}
                                {loading ? t.analyzingSymbols : t.generateSoapStructure}
                            </button>
                        </div>
                    </div>

                    <div>
                        {soap ? (
                            <div className="dr-card-white fade-up" style={{ margin: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
                                    <div style={{ background: '#f0fdfa', width: 42, height: 42, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <IconNotes style={{ color: '#0d9488' }} />
                                    </div>
                                    <h3 style={{ fontWeight: 800, color: '#1e3a5f', margin: 0 }}>{t.aiAugmentedSoap}</h3>
                                </div>
                                {['subjective', 'objective', 'assessment', 'plan'].map(k => (
                                    <div key={k} style={{ marginBottom: 20 }}>
                                        <div style={{ fontWeight: 800, fontSize: '.75rem', textTransform: 'uppercase', letterSpacing: 1, color: '#0d9488', marginBottom: 6 }}>{k}</div>
                                        <div style={{ fontSize: '.95rem', color: '#1e293b', lineHeight: 1.6, background: '#f8fafc', padding: '12px 16px', borderRadius: 12, border: '1px solid #f1f5f9' }}>
                                            {soap[k] || '—'}
                                        </div>
                                    </div>
                                ))}

                                {prescription && prescription.length > 0 && (
                                    <div style={{ marginTop: 24, borderTop: '2px dashed #e2e8f0', paddingTop: 24 }}>
                                        <div style={{ fontWeight: 800, fontSize: '.75rem', textTransform: 'uppercase', color: '#0d9488', marginBottom: 16 }}>{t.detectedPrescriptions}</div>
                                        {prescription.map((m, i) => (
                                            <div key={i} style={{ background: '#f0fdfa', padding: 14, borderRadius: 14, marginBottom: 10, border: '1px solid #ccfbf1' }}>
                                                <div style={{ fontWeight: 800, fontSize: '1rem', color: '#134e4a' }}>{m.name}</div>
                                                <div style={{ color: '#0d9488', fontSize: '.85rem', fontWeight: 600, marginTop: 2 }}>{m.dosage} · {m.frequency} · {m.duration}</div>
                                                {m.instructions && <div style={{ marginTop: 8, fontStyle: 'italic', fontSize: '.8rem', color: '#4b5563' }}>{m.instructions}</div>}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div style={{ height: '100%', border: '2px dashed #e2e8f0', borderRadius: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', textAlign: 'center', padding: 40 }}>
                                <div>
                                    <IconMagic style={{ width: 48, height: 48, opacity: 0.2, marginBottom: 16 }} />
                                    <div style={{ fontWeight: 700 }}>{t.soapPreview}</div>
                                    <div style={{ fontSize: '.85rem', marginTop: 8 }}>{t.aiSoapNote}</div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

function HistoryView({ history, fetchHistory, t }) {
    const [selected, setSelected] = useState(null)

    // Helper to handle both object and string JSON from backend
    const ensureJSON = (val) => {
        if (!val) return null
        if (typeof val === 'object') return val
        try { return JSON.parse(val) } catch { return null }
    }

    if (selected) {
        const soap = ensureJSON(selected.soap_notes)
        const meds = ensureJSON(selected.prescription)

        return (
            <div className="fade-in">
                <div className="dr-topbar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <button onClick={() => setSelected(null)} className="dr-btn dr-btn-ghost dr-btn-sm" style={{ padding: '8px' }}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: 18, height: 18 }}><polyline points="15 18 9 12 15 6" /></svg>
                        </button>
                        <div>
                            <div className="dr-topbar-title">{t.consultationRecord}</div>
                            <div className="dr-topbar-sub">{t.endedAt} {new Date(selected.ended_at || selected.started_at).toLocaleString()}</div>
                        </div>
                    </div>
                </div>

                <div className="dr-content">
                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: 24, maxWidth: 1200 }}>
                        {/* Clinical Summary */}
                        <div className="dr-card-white" style={{ margin: 0, padding: 32, borderRadius: 24 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 32 }}>
                                <div style={{ background: '#f0fdf4', width: 48, height: 48, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>📋</div>
                                <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#1e293b', margin: 0 }}>{t.soapDocumentation}</h2>
                            </div>

                            {soap ? (
                                ['subjective', 'objective', 'assessment', 'plan'].map(k => (
                                    <div key={k} style={{ marginBottom: 28 }}>
                                        <div style={{ fontWeight: 800, fontSize: '.75rem', textTransform: 'uppercase', letterSpacing: 1.5, color: '#16a34a', marginBottom: 10 }}>{t[k]}</div>
                                        <div style={{ fontSize: '1.05rem', color: '#334155', lineHeight: 1.7, background: '#f8fafc', padding: '20px', borderRadius: 16, border: '1px solid #f1f5f9' }}>
                                            {soap[k] || '—'}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', fontStyle: 'italic', background: '#f8fafc', borderRadius: 16 }}>{t.notesNotFinalized}</div>
                            )}

                            {selected.transcription && (
                                <div style={{ marginTop: 32, paddingTop: 32, borderTop: '2px dashed #f1f5f9' }}>
                                    <div style={{ fontWeight: 800, fontSize: '.75rem', textTransform: 'uppercase', letterSpacing: 1.5, color: '#64748b', marginBottom: 12 }}>{t.consultationTranscript}</div>
                                    <p style={{ fontSize: '.95rem', color: '#475569', lineHeight: 1.6, fontStyle: 'italic' }}>"{selected.transcription}"</p>
                                </div>
                            )}
                        </div>

                        {/* Patient & Prescription */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                            <div className="dr-card" style={{ margin: 0, padding: 32, borderRadius: 24, border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: '.75rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: 1.5, marginBottom: 20 }}>{t.patientProfile}</div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                                    <div style={{ width: 64, height: 64, borderRadius: 20, background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem', color: 'white', boxShadow: '0 8px 16px rgba(13, 148, 136, 0.2)' }}>
                                        {selected.patient_name?.[0] || 'P'}
                                    </div>
                                    <div>
                                        <div style={{ fontWeight: 800, fontSize: '1.4rem', color: '#1e293b' }}>{selected.patient_name || t.anonymousPatient}</div>
                                        <div style={{ fontSize: '1rem', color: '#64748b', marginTop: 4 }}>{selected.age} yrs · {selected.gender} · {selected.district}</div>
                                    </div>
                                </div>
                            </div>

                            {meds && meds.length > 0 && (
                                <div className="dr-card" style={{ margin: 0, padding: 32, borderRadius: 24, background: '#f0fdfa', border: '1px solid #ccfbf1' }}>
                                    <div style={{ fontSize: '.75rem', fontWeight: 800, textTransform: 'uppercase', color: '#0d9488', letterSpacing: 1.5, marginBottom: 20 }}>{t.prescribedMedications}</div>
                                    {meds.map((m, i) => (
                                        <div key={i} style={{ background: 'white', padding: 20, borderRadius: 16, marginBottom: 16, border: '1px solid #99f6e4', boxShadow: '0 4px 6px rgba(0,0,0,0.02)' }}>
                                            <div style={{ fontWeight: 800, color: '#134e4a', fontSize: '1.1rem' }}>💊 {m.name}</div>
                                            <div style={{ color: '#0d9488', fontSize: '.95rem', fontWeight: 700, marginTop: 6, display: 'flex', gap: 12 }}>
                                                <span>{m.dosage}</span>
                                                <span style={{ opacity: 0.3 }}>|</span>
                                                <span>{m.frequency}</span>
                                                <span style={{ opacity: 0.3 }}>|</span>
                                                <span>{m.duration}</span>
                                            </div>
                                            {m.instructions && (
                                                <div style={{ marginTop: 12, background: '#f8fafc', padding: '10px 14px', borderRadius: 10, fontSize: '.85rem', color: '#4b5563', borderLeft: '4px solid #0d9488' }}>
                                                    {m.instructions}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div>
            <div className="dr-topbar">
                <div>
                    <div className="dr-topbar-title">{t.consultationHistory}</div>
                    <div className="dr-topbar-sub">{t.reviewPastDocs}</div>
                </div>
                <button className="dr-btn dr-btn-ghost dr-btn-sm" onClick={fetchHistory}><IconRefresh /> {t.refresh}</button>
            </div>
            <div className="dr-content">
                {history.length === 0 ? (
                    <div className="dr-card" style={{ textAlign: 'center', padding: '100px 20px', borderRadius: 24 }}>
                        <div style={{ marginBottom: 24, fontSize: '4rem', opacity: 0.5 }}>📚</div>
                        <div style={{ fontWeight: 800, fontSize: '1.5rem', color: '#1e293b' }}>{t.noClinicalHistory}</div>
                        <div style={{ fontSize: '1rem', marginTop: 12, color: '#64748b', maxWidth: 400, margin: '12px auto 0' }}>{t.autoDocumentedNote}</div>
                    </div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(420px, 1fr))', gap: 24 }}>
                        {history.map((h, i) => {
                            const soap = ensureJSON(h.soap_notes)
                            const meds = ensureJSON(h.prescription)
                            return (
                                <div key={i} className="dr-card fade-up"
                                    onClick={() => setSelected(h)}
                                    style={{ margin: 0, padding: 32, cursor: 'pointer', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', borderRadius: 24, border: '1px solid #eef2f6' }}
                                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-8px)'; e.currentTarget.style.boxShadow = '0 20px 40px rgba(0,0,0,0.08)'; e.currentTarget.style.borderColor = '#0d9488' }}
                                    onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.borderColor = '#eef2f6' }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
                                        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                                            <div style={{ width: 52, height: 52, borderRadius: 16, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem' }}>👤</div>
                                            <div>
                                                <div style={{ fontWeight: 800, fontSize: '1.25rem', color: '#1e293b' }}>{h.patient_name || t.unknownPatient}</div>
                                                <div style={{ fontSize: '.8rem', fontWeight: 700, color: '#0d9488', letterSpacing: 1 }}>{new Date(h.ended_at || h.started_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                                            </div>
                                        </div>
                                        <span className={`dr-badge dr-badge-${(h.risk_level || 'routine').toLowerCase()}`} style={{ padding: '6px 12px', fontSize: '.75rem', borderRadius: 10 }}>{t[(h.risk_level || 'routine').toLowerCase()]}</span>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 24 }}>
                                        <div style={{ background: '#f8fafc', padding: '12px', borderRadius: 14, textAlign: 'center' }}>
                                            <div style={{ fontSize: '.65rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>{t.age}</div>
                                            <div style={{ fontWeight: 700, color: '#475569' }}>{h.age}y</div>
                                        </div>
                                        <div style={{ background: '#f8fafc', padding: '12px', borderRadius: 14, textAlign: 'center' }}>
                                            <div style={{ fontSize: '.65rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>{t.sex}</div>
                                            <div style={{ fontWeight: 700, color: '#475569' }}>{h.gender?.[0]?.toUpperCase()}</div>
                                        </div>
                                        <div style={{ background: '#f8fafc', padding: '12px', borderRadius: 14, textAlign: 'center' }}>
                                            <div style={{ fontSize: '.65rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>{t.location}</div>
                                            <div style={{ fontWeight: 700, color: '#475569' }}>{h.district?.slice(0, 6)}..</div>
                                        </div>
                                    </div>

                                    <div style={{ marginBottom: 24, padding: '16px', background: 'linear-gradient(to bottom right, #ffffff, #f9fafb)', borderRadius: 16, border: '1px solid #f1f5f9' }}>
                                        <div style={{ fontSize: '.7rem', fontWeight: 800, color: '#64748b', marginBottom: 8, letterSpacing: 1 }}>{t.analysis}</div>
                                        <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '.95rem', marginBottom: 6 }}>{t.probableCase}: {h.disease || t.generalConsult}</div>
                                        {soap && soap.assessment && (
                                            <p style={{ fontSize: '.85rem', color: '#64748b', lineHeight: 1.6, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', margin: 0 }}>
                                                {soap.assessment}
                                            </p>
                                        )}
                                    </div>

                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            {meds && meds.length > 0 ? (
                                                meds.slice(0, 2).map((p, j) => (
                                                    <span key={j} style={{ fontSize: '.7rem', fontWeight: 800, background: '#f0fdfa', color: '#0d9488', padding: '6px 12px', borderRadius: 10 }}>
                                                        💊 {p.name}
                                                    </span>
                                                ))
                                            ) : (
                                                <span style={{ fontSize: '.7rem', fontWeight: 700, color: '#94a3b8' }}>{t.noPrescriptions}</span>
                                            )}
                                            {meds && meds.length > 2 && <span style={{ fontSize: '.7rem', alignSelf: 'center', color: '#94a3b8' }}>+{meds.length - 2}</span>}
                                        </div>
                                        <div style={{ fontSize: '.85rem', fontWeight: 800, color: '#0d9488', display: 'flex', alignItems: 'center', gap: 4 }}>
                                            {t.openRecord} <svg style={{ width: 14, height: 14 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
                                        </div>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>
        </div>
    )
}


// export default function DoctorDashboard() {
//     return (
//         <div style={{ padding: 100, textAlign: 'center' }}>
//             <h1 style={{ color: '#0d9488', fontSize: '3rem', marginBottom: 20 }}>Doctor Dashboard</h1>
//             <p style={{ fontSize: '1.5rem', color: '#64748b' }}>Minimal Test Mode is LIVE.</p>
//             <p style={{ marginTop: 20 }}>If you see this, basic rendering is working!</p>
//         </div>
//     )
// }