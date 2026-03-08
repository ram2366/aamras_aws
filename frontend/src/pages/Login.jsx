import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import api from '../api/client'
import { useLanguage } from '../context/LanguageContext'
import { useTranslation } from '../i18n/translations'
import logo from '../assets/janarogya-logo.png'

export default function Login() {
    const nav = useNavigate()
    const [searchParams] = useSearchParams()
    const { language, setLanguage, LANGUAGES } = useLanguage()
    const t = useTranslation(language)

    const DISTRICTS_BY_STATE = {
        Maharashtra: [
            'Ahmednagar', 'Akola', 'Amravati', 'Aurangabad (Chhatrapati Sambhajinagar)', 'Beed',
            'Bhandara', 'Buldhana', 'Chandrapur', 'Dhule', 'Gadchiroli', 'Gondia', 'Hingoli',
            'Jalgaon', 'Jalna', 'Kolhapur', 'Latur', 'Mumbai City', 'Mumbai Suburban',
            'Nagpur', 'Nanded', 'Nandurbar', 'Nashik', 'Osmanabad (Dharashiv)', 'Palghar',
            'Parbhani', 'Pune', 'Raigad', 'Ratnagiri', 'Sangli', 'Satara',
            'Sindhudurg', 'Solapur', 'Thane', 'Wardha', 'Washim', 'Yavatmal'
        ],
        Karnataka: [
            'Bagalkot', 'Ballari', 'Belagavi', 'Bengaluru Rural', 'Bengaluru Urban',
            'Bidar', 'Chamarajanagar', 'Chikkaballapur', 'Chikkamagaluru', 'Chitradurga',
            'Dakshina Kannada', 'Davanagere', 'Dharwad', 'Gadag', 'Hassan', 'Haveri',
            'Kalaburagi', 'Kodagu', 'Kolar', 'Koppal', 'Mandya', 'Mysuru',
            'Raichur', 'Ramanagara', 'Shivamogga', 'Tumakuru', 'Udupi',
            'Uttara Kannada', 'Vijayapura', 'Yadgir'
        ]
    }

    const ROLES = [
        { id: 'asha', label: t.ashaWorker, subtitle: t.communityPortal },
        { id: 'doctor', label: t.doctor, subtitle: t.telemedicineDashboard },
        { id: 'health_officer', label: t.healthOfficer, subtitle: t.diseaseSurveillance },
    ]

    const [step, setStep] = useState('role')
    const [selectedRole, setSelectedRole] = useState(null)

    const [mode, setMode] = useState('login')

    const [phone, setPhone] = useState('')
    const [password, setPassword] = useState('')
    const [name, setName] = useState('')
    const [district, setDistrict] = useState('')
    const [stateField, setStateField] = useState('')

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        const preRole = searchParams.get('role')
        if (preRole) {
            const found = ROLES.find(r => r.id === preRole)
            if (found) {
                // We need to re-find it with the translated label if needed, 
                // but ID is stable
                setSelectedRole(found)
                setStep('form')
            }
        }
    }, [])

    function goBack() {
        if (step === 'form' && mode === 'register' && name !== '') {
            setMode('login')
            return
        }
        setStep('role')
        setMode('login')
        setError('')
        setPhone('')
        setPassword('')
        setName('')
        setDistrict('')
        setStateField('')
    }

    async function handleSubmit(e) {
        e.preventDefault()
        setLoading(true)
        setError('')

        try {
            const endpoint =
                mode === 'login'
                    ? '/auth/login'
                    : '/auth/register'

            const payload =
                mode === 'login'
                    ? {
                        phone,
                        password,
                        role: selectedRole.id,
                    }
                    : {
                        phone,
                        password,
                        name,
                        role: selectedRole.id,
                        language,
                        district,
                        state: stateField,
                    }

            const res = await api.post(endpoint, payload)
            const data = res.data

            localStorage.setItem('ja_token', data.access_token)

            // Build full user object from the response
            const userData = data.user || {
                id: data.user_id,
                name: data.name,
                role: data.role,
                district: data.district || '',
                state: data.state || '',
                // Prefer the dynamically set language context, then fallback to backend if missed
                language: language || data.language || 'en',
            }
            localStorage.setItem('ja_user', JSON.stringify(userData))

            // Also persist language directly
            localStorage.setItem('ja_lang', userData.language)

            window.location.href = '/'

        } catch (err) {
            setError(
                err.response?.data?.detail ||
                (mode === 'login'
                    ? t.invalidCredentials
                    : t.regFailed)
            )
        } finally {
            setLoading(false)
        }
    }

    const role = selectedRole

    const getRoleColor = () => {
        if (!role) return '#2563eb'
        if (role.id === 'asha') return '#14b8a6' // Teal
        if (role.id === 'doctor') return '#2563eb' // Blue
        if (role.id === 'health_officer') return '#4338ca' // Indigo
        return '#2563eb'
    }

    const roleColor = getRoleColor()

    return (
        <div className="auth-page">
            <style>{`
                .auth-wrapper {
                    min-height: 100vh;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 20px;
                    background: linear-gradient(135deg,#f97316,#16a34a);
                }

                .auth-card {
                    width: 100%;
                    max-width: 500px;
                    background: #ffffff;
                    border-radius: 24px;
                    padding: 40px;
                    box-shadow: 0 25px 50px -12px rgba(0,0,0,0.15);
                    position: relative;
                    overflow: visible;
                }

                .auth-card::before {
                    content: '';
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    height: 8px;
                    background: ${roleColor};
                    border-radius: 24px 24px 0 0;
                }

                .lang-select {
                    padding: 8px 32px 8px 12px;
                    background: white;
                    border: 1.5px solid #e2e8f0;
                    border-radius: 12px;
                    font-size: 0.85rem;
                    font-weight: 700;
                    color: #475569;
                    cursor: pointer;
                    transition: all 0.2s;
                    box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
                    appearance: none;
                    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23475569'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7' /%3E%3C/svg%3E");
                    background-repeat: no-repeat;
                    background-position: right 10px center;
                    background-size: 14px;
                }

                .lang-select:hover {
                    border-color: #94a3b8;
                    box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);
                }

                .lang-select:focus {
                    border-color: ${roleColor};
                    outline: none;
                    box-shadow: 0 0 0 3px ${roleColor}20;
                }

                .lang-toggle-wrap {
                    position: absolute;
                    top: 20px;
                    right: 20px;
                    z-index: 100;
                }

                .auth-header {
                    text-align: center;
                    margin-bottom: 16px;
                }

                .auth-sub {
                    font-size: 0.95rem;
                    color: #6b7280;
                    margin-top: -4px;
                }

                .role-list {
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                }

                .role-btn {
                    padding: 18px 20px;
                    border-radius: 16px;
                    border: 1.5px solid #e5e7eb;
                    background: #ffffff;
                    cursor: pointer;
                    text-align: left;
                    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
                    display: flex;
                    flex-direction: column;
                }

                .role-btn:hover {
                    border-color: #2563eb;
                    background: #f8faff;
                    transform: translateX(4px);
                    box-shadow: 0 4px 12px rgba(37,99,235,0.08);
                }

                .role-label {
                    font-weight: 800;
                    color: #111827;
                    font-size: 1.1rem;
                }

                .role-sub-text {
                    font-size: 0.9rem;
                    color: #6b7280;
                    margin-top: 4px;
                }

                .form-section {
                    display: flex;
                    flex-direction: column;
                    gap: 16px;
                }

                .input-group {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                }

                .form-label {
                    font-size: 0.85rem;
                    font-weight: 700;
                    color: #374151;
                    text-transform: uppercase;
                    letter-spacing: 0.025em;
                }

                .input {
                    width: 100%;
                    padding: 14px 16px;
                    border-radius: 12px;
                    border: 2px solid #e5e7eb;
                    font-size: 1rem;
                    outline: none;
                    transition: all 0.2s;
                    background: #f9fafb;
                    color: #111827;
                }

                .input:focus {
                    border-color: ${roleColor};
                    background: #ffffff;
                    box-shadow: 0 0 0 4px ${roleColor}15;
                }

                .grid-2 {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 12px;
                }

                .btn-primary {
                    width: 100%;
                    padding: 16px;
                    background: ${roleColor};
                    color: white;
                    border: none;
                    border-radius: 14px;
                    font-weight: 800;
                    font-size: 1.05rem;
                    cursor: pointer;
                    transition: all 0.2s;
                    margin-top: 8px;
                    box-shadow: 0 10px 15px -3px ${roleColor}30;
                }

                .btn-primary:hover:not(:disabled) {
                    filter: brightness(1.05);
                    transform: translateY(-2px);
                    box-shadow: 0 20px 25px -5px ${roleColor}40;
                }

                .btn-primary:active {
                    transform: translateY(0);
                }

                .btn-primary:disabled {
                    opacity: 0.6;
                    cursor: not-allowed;
                }

                .error-box {
                    background: #fff1f2;
                    border: 1.5px solid #fecaca;
                    padding: 12px 16px;
                    border-radius: 12px;
                    font-size: 0.9rem;
                    color: #be123c;
                    font-weight: 600;
                    margin-bottom: 24px;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }

                .back-btn {
                    background: none;
                    border: none;
                    font-size: 1rem;
                    color: #64748b;
                    font-weight: 700;
                    cursor: pointer;
                    margin-bottom: 24px;
                    padding: 0;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    transition: color 0.2s;
                }

                .back-btn:hover {
                    color: #1e293b;
                }

                .footer-link {
                    text-align: center;
                    margin-top: 28px;
                    font-size: 0.95rem;
                    color: #64748b;
                    font-weight: 500;
                }

                .link-btn {
                    background: none;
                    border: none;
                    color: ${roleColor};
                    font-weight: 800;
                    cursor: pointer;
                    padding: 0;
                    margin-left: 6px;
                }

                .link-btn:hover {
                    text-decoration: underline;
                }
                
                .brand-header {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    margin-bottom: 24px;
                    background: white;
                    padding: 32px 40px;
                    border-radius: 32px;
                    box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);
                    width: 100%;
                    max-width: 500px;
                    box-sizing: border-box;
                }

                .brand-logo {
                    width: 120px;
                    height: auto;
                    margin-bottom: 6px;
                }

                .brand-logo-large {
                    width: 280px;
                    height: auto;
                    margin-bottom: 12px;
                }

                .tagline {
                    position: absolute;
                    bottom: 24px;
                    left: 0;
                    right: 0;
                    text-align: center;
                    color: #000000;
                    font-size: 0.75rem;
                    font-weight: 700;
                    letter-spacing: 2px;
                    text-transform: uppercase;
                }
            `}</style>

            <div className="auth-wrapper">
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>

                    {step === 'role' && (
                        <div className="brand-header">
                            <img src={logo} className="brand-logo-large" alt="JanArogya Logo" />
                            <div className="auth-sub" style={{ color: '#16a34a', fontWeight: 800, fontSize: '1.5rem', marginTop: '0' }}>
                                स्वास्थ्य सबके लिए
                            </div>
                        </div>
                    )}

                    <div className="auth-card">
                        <div className="lang-toggle-wrap">
                            <select
                                className="lang-select"
                                value={language}
                                onChange={(e) => setLanguage(e.target.value)}
                            >
                                {LANGUAGES.map(lang => (
                                    <option key={lang.code} value={lang.code}>
                                        {lang.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {step === 'role' && (
                            <>
                                <div className="role-list" style={{ marginTop: '20px' }}>
                                    <p style={{ fontSize: '0.85rem', fontWeight: 800, color: '#94a3b8', marginBottom: 4, letterSpacing: '0.05em' }}>
                                        {t.portalSelect}
                                    </p>
                                    {ROLES.map(r => (
                                        <button
                                            key={r.id}
                                            className="role-btn"
                                            onClick={() => {
                                                setSelectedRole(r)
                                                setStep('form')
                                            }}
                                        >
                                            <div className="role-label">{r.label}</div>
                                            <div className="role-sub-text">{r.subtitle}</div>
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}

                        {step === 'form' && role && (
                            <>
                                <button className="back-btn" onClick={goBack}>
                                    <span>←</span> {mode === 'register' ? t.back : t.changeRole}
                                </button>

                                <div className="auth-header" style={{ textAlign: 'left', marginBottom: 28 }}>
                                    <h1 style={{ fontSize: '1.8rem', fontWeight: 900, marginBottom: '4px', color: '#111827' }}>
                                        {mode === 'login' ? t.welcomeBack : t.joinJanArogya}
                                    </h1>
                                    <div className="auth-sub">
                                        {mode === 'login'
                                            ? t.signInToAccount
                                            : t.createProfile
                                        }
                                    </div>
                                </div>

                                {error && (
                                    <div className="error-box">
                                        <span>⚠️</span> {error}
                                    </div>
                                )}

                                <form onSubmit={handleSubmit} className="form-section">
                                    {mode === 'register' && (
                                        <div className="input-group">
                                            <label className="form-label">{t.fullName}</label>
                                            <input
                                                className="input"
                                                placeholder={t.fullNamePlaceholder}
                                                required
                                                value={name}
                                                onChange={e => setName(e.target.value)}
                                            />
                                        </div>
                                    )}

                                    <div className="input-group">
                                        <label className="form-label">{t.phoneNumber}</label>
                                        <input
                                            className="input"
                                            type="tel"
                                            placeholder={t.phonePlaceholder}
                                            required
                                            value={phone}
                                            onChange={e => setPhone(e.target.value)}
                                        />
                                    </div>

                                    <div className="input-group">
                                        <label className="form-label">{t.password}</label>
                                        <input
                                            className="input"
                                            type="password"
                                            placeholder={t.passwordPlaceholder}
                                            required
                                            value={password}
                                            onChange={e => setPassword(e.target.value)}
                                        />
                                    </div>

                                    {mode === 'register' && (
                                        <>
                                            <div className="grid-2">

                                                <div className="input-group">
                                                    <label className="form-label">{t.state}</label>

                                                    <select
                                                        className="input"
                                                        value={stateField}
                                                        onChange={(e) => {
                                                            setStateField(e.target.value)
                                                            setDistrict('')
                                                        }}
                                                        required
                                                    >
                                                        <option value="">Select State</option>

                                                        {Object.keys(DISTRICTS_BY_STATE).map(state => (
                                                            <option key={state} value={state}>
                                                                {state}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div className="input-group">
                                                    <label className="form-label">{t.district}</label>

                                                    <select
                                                        className="input"
                                                        value={district}
                                                        onChange={(e) => setDistrict(e.target.value)}
                                                        disabled={!stateField}
                                                        required
                                                    >
                                                        <option value="">Select District</option>

                                                        {(DISTRICTS_BY_STATE[stateField] || [])
                                                            .slice()
                                                            .sort()
                                                            .map(d => (
                                                                <option key={d} value={d}>
                                                                    {d}
                                                                </option>
                                                            ))}

                                                    </select>

                                                </div>

                                            </div>
                                        </>
                                    )}

                                    <button
                                        type="submit"
                                        className="btn-primary"
                                        disabled={loading}
                                    >
                                        {loading
                                            ? t.processing
                                            : mode === 'login'
                                                ? t.signIn
                                                : t.createAccount}
                                    </button>
                                </form>

                                <div className="footer-link">
                                    {mode === 'login'
                                        ? t.dontHaveAccount
                                        : t.alreadyHaveAccount}
                                    <button
                                        className="link-btn"
                                        onClick={() => {
                                            setMode(mode === 'login' ? 'register' : 'login')
                                            setError('')
                                        }}
                                    >
                                        {mode === 'login' ? t.register : t.login}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                    <div className="tagline">स्वास्थ्य सबके लिए</div>
                </div>
            </div>
        </div>
    )
}