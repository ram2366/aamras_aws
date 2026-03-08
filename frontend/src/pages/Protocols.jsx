import { useState } from 'react';
import { useLanguage } from '../context/LanguageContext'
import { useTranslation } from '../i18n/translations'

export default function Protocols() {
    const { language } = useLanguage()
    const t = useTranslation(language)
    const [selected, setSelected] = useState(null);

    const PROTOCOLS_LIST = [
        {
            id: 'outbreak',
            title: t.outbreakTitle,
            description: t.outbreakDesc,
            steps: [
                'Identify cluster (3+ cases with similar symptoms in 48h).',
                'Log all cases in the JanArogya Assessment tool.',
                'Notify the District Health Officer via the Alerts section.',
                'Advise household isolation for symptomatic patients.'
            ]
        },
        {
            id: 'maternal',
            title: t.maternalTitle,
            description: t.maternalDesc,
            steps: [
                'Verify completion of scheduled immunizations.',
                'Monitor nutritional intake and iron supplementation.',
                'Schedule next ANC/PNC visit at the local PHC.',
                'Educate on warning signs during pregnancy.'
            ]
        },
        {
            id: 'sanitation',
            title: t.sanitationTitle,
            description: t.sanitationDesc,
            steps: [
                'Identify stagnant water sources for vector control.',
                'Conduct door-to-door awareness on clean drinking water.',
                'Report sanitation hazards to the village health committee.',
                'Distribute chlorine tablets where necessary.'
            ]
        }
    ];

    return (
        <div className="page" style={{ padding: '20px' }}>
            <div className="page-container fade-up" style={{ paddingBottom: '40px', maxWidth: '600px', width: '100%' }}>

                <div style={{ padding: '24px 0 32px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '8px' }}>
                        <div style={{ background: '#0d9488', color: 'white', padding: '6px 10px', borderRadius: '10px', fontSize: '1.1rem', fontWeight: '800' }}>
                            <svg style={{ width: '20px', height: '20px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                            </svg>
                        </div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '800', color: '#111827', letterSpacing: '-0.5px' }}>
                            {t.medicalProtocols}
                        </h1>
                    </div>
                    <p style={{ fontSize: '0.95rem', color: '#64748b', fontWeight: '500' }}>
                        {t.communityHealthGuidelines}
                    </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {PROTOCOLS_LIST.map((p) => (
                        <div
                            key={p.id}
                            className="card"
                            style={{
                                padding: '20px',
                                border: '1px solid #e2e8f0',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                ...(selected === p.id ? { borderColor: '#0d9488', boxShadow: '0 4px 12px rgba(13,148,136,0.1)' } : {})
                            }}
                            onClick={() => setSelected(selected === p.id ? null : p.id)}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <h3 style={{ fontWeight: '800', color: '#1e293b', fontSize: '1.1rem' }}>{p.title}</h3>
                                <svg
                                    style={{
                                        width: '20px', height: '20px', color: '#94a3b8',
                                        transform: selected === p.id ? 'rotate(180deg)' : 'none',
                                        transition: 'transform 0.2s'
                                    }}
                                    viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                                >
                                    <polyline points="6 9 12 15 18 9" />
                                </svg>
                            </div>
                            <p style={{ fontSize: '0.9rem', color: '#64748b', marginTop: '8px', lineHeight: '1.5' }}>
                                {p.description}
                            </p>

                            {selected === p.id && (
                                <div className="fade-up" style={{ marginTop: '20px', paddingTop: '20px', borderTop: '1px dashed #e2e8f0' }}>
                                    <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0d9488', letterSpacing: '0.5px', marginBottom: '12px' }}>
                                        {t.actionSteps}
                                    </h4>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        {p.steps.map((step, i) => (
                                            <div key={i} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                                <div style={{
                                                    minWidth: '22px', height: '22px', borderRadius: '50%', background: '#f0fdfa',
                                                    color: '#0d9488', fontSize: '0.75rem', fontWeight: '800', display: 'flex',
                                                    alignItems: 'center', justifyContent: 'center', marginTop: '2px'
                                                }}>
                                                    {i + 1}
                                                </div>
                                                <p style={{ fontSize: '0.9rem', color: '#334155', lineHeight: '1.5' }}>{step}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                <div className="card" style={{ marginTop: '32px', background: '#fdf2f8', border: '1px solid #fce7f3', textAlign: 'center', padding: '16px' }}>
                    <p style={{ fontSize: '0.85rem', color: '#9d174d', fontWeight: '600' }}>
                        {t.severeEmergencyContact}
                    </p>
                </div>
            </div>
        </div>
    );
}
