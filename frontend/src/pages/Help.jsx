import { useLanguage } from '../context/LanguageContext'
import { useTranslation } from '../i18n/translations'

export default function Help() {
    const { language } = useLanguage()
    const t = useTranslation(language)

    const FAQS = [
        {
            q: 'How do I record patient symptoms?',
            a: 'On the Home screen, tap the microphone button to start recording. Speak clearly about the symptoms. Tap it again to stop and analyze.'
        },
        {
            q: 'Can I use the app without internet?',
            a: 'Yes, basic symptom logging works offline. However, AI analysis and data syncing require an active internet connection.'
        },
        {
            q: 'Where can I find my previous assessments?',
            a: 'All your past work is securely stored in the History tab at the bottom of the screen.'
        },
        {
            q: 'How do I report a bug?',
            a: 'Please contact your District IT Coordinator or use the support hotline listed below.'
        }
    ];

    return (
        <div className="page" style={{ padding: '20px' }}>
            <div className="page-container fade-up" style={{ paddingBottom: '40px', maxWidth: '600px', width: '100%' }}>

                <div style={{ padding: '24px 0 32px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '8px' }}>
                        <div style={{ background: '#0d9488', color: 'white', padding: '6px 10px', borderRadius: '10px', fontSize: '1.1rem', fontWeight: '800' }}>
                            <svg style={{ width: '20px', height: '20px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" />
                            </svg>
                        </div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '800', color: '#111827', letterSpacing: '-0.5px' }}>
                            {t.helpSupport}
                        </h1>
                    </div>
                    <p style={{ fontSize: '0.95rem', color: '#64748b', fontWeight: '500' }}>
                        {t.commonQuestions}
                    </p>
                </div>

                <div className="card" style={{ padding: '24px', marginBottom: '24px', border: '1px solid #e2e8f0' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#111827', marginBottom: '20px' }}>{t.faqs}</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        {FAQS.map((faq, i) => (
                            <div key={i}>
                                <div style={{ fontWeight: '700', color: '#334155', fontSize: '0.95rem', marginBottom: '6px' }}>{faq.q}</div>
                                <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: '1.5' }}>{faq.a}</p>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="card" style={{ padding: '24px', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#111827', marginBottom: '16px' }}>{t.stillNeedHelp}</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{ color: '#0d9488' }}>
                                <svg style={{ width: '18px', height: '18px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                                </svg>
                            </div>
                            <div style={{ fontSize: '0.9rem', color: '#475569', fontWeight: '600' }}>{t.supportHotline}: 1800-456-7890</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{ color: '#0d9488' }}>
                                <svg style={{ width: '18px', height: '18px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
                                </svg>
                            </div>
                            <div style={{ fontSize: '0.9rem', color: '#475569', fontWeight: '600' }}>{t.email}: support@janarogya.ai</div>
                        </div>
                    </div>
                </div>

                <p style={{ textAlign: 'center', fontSize: '0.8rem', color: '#94a3b8', marginTop: '32px' }}>
                    {t.portalVersion}
                </p>
            </div>
        </div>
    );
}
