import { useEffect, useState } from 'react'
import { cases } from '../api/client'
import { useLanguage } from '../context/LanguageContext'
import { useTranslation } from '../i18n/translations'

export default function History() {
    const { language } = useLanguage()
    const t = useTranslation(language)

    const [caseData, setCaseData] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        async function fetchCases() {
            try {
                const res = await cases.list()
                setCaseData(res.data.cases || [])
            } catch (err) {
                console.error(err)
                setError(t.failedLoadHistory)
            } finally {
                setLoading(false)
            }
        }

        fetchCases()
    }, [t])

    return (
        <div className="page" style={{ padding: '20px' }}>
            <div className="page-container fade-up" style={{ paddingBottom: '40px', maxWidth: '600px', width: '100%' }}>

                <div style={{ padding: '24px 0 32px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '8px' }}>
                        <div style={{ background: '#0d9488', color: 'white', padding: '6px 10px', borderRadius: '10px', fontSize: '1.1rem', fontWeight: '800' }}>
                            <svg style={{ width: '20px', height: '20px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" />
                            </svg>
                        </div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '800', color: '#111827', letterSpacing: '-0.5px' }}>
                            {t.assessmentHistory}
                        </h1>
                    </div>
                    <p style={{ fontSize: '0.95rem', color: '#64748b', fontWeight: '500' }}>
                        {t.viewTrackAssessments}
                    </p>
                </div>

                {loading ? (
                    <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
                        <div className="spinner" style={{ margin: '0 auto 16px', borderTopColor: '#0d9488' }} />
                        <div style={{ color: '#64748b', fontWeight: '500' }}>{t.retrievingCases}</div>
                    </div>
                ) : error ? (
                    <div className="card" style={{ color: '#e11d48', textAlign: 'center', background: '#fff1f2', border: '1px solid #fecaca' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '600' }}>
                            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                            </svg>
                            {error}
                        </div>
                    </div>
                ) : caseData.length === 0 ? (
                    <div className="card" style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
                        <div style={{
                            width: '64px', height: '64px', background: '#f1f5f9', borderRadius: '50%',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px'
                        }}>
                            <svg style={{ width: '32px', height: '32px', color: '#94a3b8' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" />
                            </svg>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '1.1rem', color: '#334155' }}>{t.noAssessmentsFound}</div>
                        <p style={{ fontSize: '0.9rem', marginTop: '8px' }}>
                            {t.pastAssessmentsWillAppear}
                        </p>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {caseData.map((c) => (
                            <div key={c.id} className="card" style={{ padding: '16px 20px', border: '1px solid #e2e8f0', transition: 'transform 0.2s' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                                    <div>
                                        <div style={{ fontWeight: '800', fontSize: '1.05rem', color: '#1e293b' }}>{c.disease}</div>
                                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px', fontWeight: '600' }}>
                                            {t.patient}: {c.patient_age}y • {t[c.patient_gender] || c.patient_gender}
                                        </div>
                                    </div>
                                    <span style={{
                                        padding: '4px 10px',
                                        borderRadius: '100px',
                                        fontSize: '0.7rem',
                                        fontWeight: '800',
                                        letterSpacing: '0.5px',
                                        background:
                                            c.risk_level === 'HIGH' ? '#fef2f2' :
                                                c.risk_level === 'MEDIUM' ? '#fffbeb' : '#f0fdf4',
                                        color:
                                            c.risk_level === 'HIGH' ? '#ef4444' :
                                                c.risk_level === 'MEDIUM' ? '#d97706' : '#16a34a',
                                        border: `1px solid ${c.risk_level === 'HIGH' ? '#fee2e2' :
                                            c.risk_level === 'MEDIUM' ? '#fef3c7' : '#dcfce7'
                                            }`
                                    }}>
                                        {c.risk_level === 'HIGH' ? t.highRisk : c.risk_level === 'MEDIUM' ? t.mediumRisk : t.routine}
                                    </span>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                                    <div style={{ flex: '1', height: '6px', background: '#f1f5f9', borderRadius: '3px', overflow: 'hidden' }}>
                                        <div style={{ width: `${(c.confidence * 100).toFixed(0)}%`, height: '100%', background: '#0d9488', borderRadius: '3px' }} />
                                    </div>
                                    <span style={{ fontSize: '0.75rem', fontWeight: '700', color: '#475569', minWidth: '35px' }}>
                                        {(c.confidence * 100).toFixed(0)}%
                                    </span>
                                </div>

                                <div style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <svg style={{ width: '14px', height: '14px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                                    </svg>
                                    {new Date(c.created_at).toLocaleDateString(language, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}