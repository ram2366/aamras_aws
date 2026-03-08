import { useState, useEffect } from 'react'
import { surveillance } from '../api/client'
import { useLanguage } from '../context/LanguageContext'
import { useTranslation } from '../i18n/translations'
import logo from '../assets/janarogya-logo.png'
import LanguageSelector from '../components/LanguageSelector'

// ── Icons ───────────────────────────────────────────────────────────────────
const IconAlerts = (props) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
const IconCases = (props) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><rect x="8" y="2" width="8" height="4" rx="1" ry="1" /><path d="M9 14l2 2 4-4" /></svg>
const IconDisease = (props) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M12 2v2" /><path d="M12 20v2" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="M4.93 4.93l1.41 1.41" /><path d="M17.66 17.66l1.41 1.41" /><path d="M2 18l2-2" /><path d="M20 6l2-2" /><path d="M5.83 17.17L4.41 18.59" /><path d="M18.17 5.83l1.41-1.41" /><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" /></svg>
const IconRefresh = (props) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M23 4v6h-6" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>
const IconOverview = (props) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>
const IconAlertCircle = (props) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
const IconTrends = (props) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>
const IconDistricts = (props) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
const IconLogout = (props) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
const IconCheck = (props) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><polyline points="20 6 9 17 4 12" /></svg>

export default function HealthDashboard({ onLogout }) {
    const { language } = useLanguage()
    const t = useTranslation(language)

    const [view, setView] = useState('Overview')
    const [alerts, setAlerts] = useState([])
    const [trends, setTrends] = useState({ data: [] })
    const [statsData, setStatsData] = useState({ diseases: [] })
    const [locations, setLocations] = useState({}) // { State: [Districts] }
    const [selectedState, setSelectedState] = useState('')
    const [selectedDistrict, setSelectedDistrict] = useState('')

    useEffect(() => {
        fetchAlerts()
        fetchLocations()

        const id = setInterval(fetchAlerts, 30000)
        return () => clearInterval(id)
    }, [])

    useEffect(() => {
        fetchTrends()
        fetchStats()
    }, [selectedState, selectedDistrict])

    async function fetchLocations() {
        try {
            const r = await surveillance.locations()
            setLocations(r.data.states || {})
            const firstState = Object.keys(r.data.states || {})[0]
            if (firstState) {
                setSelectedState(firstState)
            }
        } catch { }
    }

    async function fetchAlerts() {
        try {
            const r = await surveillance.alerts()
            setAlerts(r.data.alerts || [])
        } catch { }
    }

    async function fetchTrends() {
        try {
            const params = { days: 30 }
            if (selectedState) params.state = selectedState
            if (selectedDistrict) params.district = selectedDistrict
            const r = await surveillance.trends(params)
            setTrends(r.data)
        } catch { }
    }

    async function fetchStats() {
        try {
            const params = {}
            if (selectedState) params.state = selectedState
            if (selectedDistrict) params.district = selectedDistrict
            const r = await surveillance.stats(params)
            setStatsData(r.data)
        } catch { }
    }

    const stats = [
        { icon: <IconAlerts style={{ color: '#ef4444' }} />, val: alerts.filter(a => a.status === 'active').length, label: t.activeAlerts, cls: 'ho-stat-red' },
        { icon: <IconCases style={{ color: '#6366f1' }} />, val: statsData.total_cases || (statsData.diseases?.reduce((acc, d) => acc + d.total, 0)) || '—', label: t.totalCases, cls: 'ho-stat-indigo' },
        { icon: <IconDisease style={{ color: '#eab308' }} />, val: statsData.diseases?.length || 0, label: t.diseasesDetected, cls: 'ho-stat-yellow' },
        { icon: <IconAlerts style={{ color: '#22c55e' }} />, val: alerts.length, label: t.recordedAlerts, cls: 'ho-stat-green' },
    ]

    return (
        <div className="ho-app">
            <HOSidebar view={view} setView={setView} onLogout={onLogout} t={t} />
            <div className="ho-main">
                <div className="ho-topbar">
                    <div>
                        <div className="ho-topbar-title">{t[view.charAt(0).toLowerCase() + view.slice(1)] || view}</div>
                        <div className="ho-topbar-sub">{t.healthSurveillance} · {selectedDistrict ? `${selectedDistrict}, ` : ''}{selectedState || t.nationalView}</div>
                    </div>
                    <button className="ho-btn ho-btn-ghost ho-btn-sm" onClick={() => { fetchStats(); fetchTrends(); fetchAlerts(); }}><IconRefresh /> {t.refresh}</button>
                </div>
                <div className="ho-content fade-up">
                    <div className="ho-stats-grid">
                        {stats.map((s, i) => (
                            <div key={i} className={`ho-stat-card ${s.cls}`}>
                                <div className="ho-stat-icon">{s.icon}</div>
                                <div className="ho-stat-val">{s.val}</div>
                                <div className="ho-stat-label">{s.label}</div>
                            </div>
                        ))}
                    </div>

                    {view === 'Overview' && <OverviewView alerts={alerts} diseases={statsData.diseases || []} locationName={selectedDistrict || selectedState || t.region} t={t} />}
                    {view === 'Alerts' && <AlertsView alerts={alerts} t={t} />}
                    {view === 'Trends' && <TrendsView trends={trends} locationName={selectedDistrict || selectedState || t.region} t={t} />}
                    {view === 'Districts' && (
                        <DistrictView
                            locations={locations}
                            selectedState={selectedState}
                            setSelectedState={setSelectedState}
                            selectedDistrict={selectedDistrict}
                            setSelectedDistrict={setSelectedDistrict}
                            statsData={statsData}
                            t={t}
                        />
                    )}
                </div>
            </div>
        </div>
    )
}

function HOSidebar({ view, setView, onLogout, t }) {
    const items = [
        { id: 'Overview', icon: <IconOverview />, label: t.overview },
        { id: 'Alerts', icon: <IconAlertCircle />, label: t.outbreakAlerts },
        { id: 'Districts', icon: <IconDistricts />, label: t.districtData },
        { id: 'Trends', icon: <IconTrends />, label: t.publicTrends },
    ]
    return (
        <div className="ho-sidebar">
            <div className="ho-sidebar-logo">
                <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                    <img src={logo} alt="JanArogya" style={{ height: '40px', width: 'auto' }} />
                </div>
                {/* <h1>{t.appName}</h1> */}
                <p>{t.healthSurveillance}</p>
            </div>
            <div className="ho-sidebar-nav">
                <div style={{ padding: '0 12px 16px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#94a3b8', marginBottom: '6px', paddingLeft: '4px' }}>{t.language}</div>
                    <LanguageSelector />
                </div>
                {items.map(n => (
                    <button key={n.id} className={`ho-nav-item${view === n.id ? ' active' : ''}`} onClick={() => setView(n.id)}>
                        <span className="ho-nav-icon">{n.icon}</span>{n.label}
                    </button>
                ))}
            </div>
            <div style={{ padding: '12px 12px 20px' }}>
                <button className="ho-nav-item logout-btn" onClick={onLogout}>
                    <span className="ho-nav-icon"><IconLogout /></span> {t.logout}
                </button>
            </div>
        </div>
    )
}

function OverviewView({ alerts, diseases, locationName, t }) {
    const maxCount = Math.max(...diseases.map(d => d.total || 1), 1)
    return (
        <div className="ho-grid-2">
            <div>
                <div className="ho-card">
                    <div className="ho-card-title"><IconDisease style={{ width: 18 }} /> {t.diseaseBreakdown} — {locationName}</div>
                    {diseases.length === 0
                        ? <div style={{ color: '#64748b', fontSize: '.9rem', textAlign: 'center', padding: '20px 0' }}>{t.noEpidemiologicalData}</div>
                        : diseases.map((d, i) => (
                            <div key={i} className="ho-bar-row">
                                <div className="ho-bar-label">{d.disease}</div>
                                <div className="ho-bar-track">
                                    <div className="ho-bar-fill" style={{ width: `${Math.round(d.total / maxCount * 100)}%` }} />
                                </div>
                                <div className="ho-bar-val">{d.total}</div>
                            </div>
                        ))
                    }
                </div>
            </div>
            <div>
                <div className="ho-card">
                    <div className="ho-card-title"><IconAlertCircle style={{ width: 18, color: '#ef4444' }} /> {t.criticalOutbreaks}</div>
                    {alerts.filter(a => a.status === 'active').slice(0, 5).map((a, i) => (
                        <div key={i} className="ho-alert-row">
                            <IconAlertCircle style={{ color: '#ef4444' }} />
                            <div className="ho-alert-info">
                                <div className="ho-alert-title">{a.disease} — {a.district}</div>
                                <div className="ho-alert-meta">{a.case_count} {t.casesLower} · Threshold: {a.threshold}</div>
                            </div>
                            <span className="ho-badge ho-badge-alert">{t.active}</span>
                        </div>
                    ))}
                    {alerts.filter(a => a.status === 'active').length === 0 && (
                        <div style={{ textAlign: 'center', color: '#64748b', paddingTop: 20 }}>
                            <IconCheck style={{ color: '#10b981', marginBottom: 8 }} />
                            <div>{t.allDistrictsMonitored}</div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

function AlertsView({ alerts, t }) {
    return (
        <div className="ho-card">
            <div className="ho-card-title"><IconAlertCircle style={{ width: 18 }} /> {t.surveillanceLogs}</div>
            {alerts.length === 0
                ? <div style={{ color: '#64748b', textAlign: 'center', padding: '40px 0' }}>{t.noAlertsRecorded}</div>
                : alerts.map((a, i) => (
                    <div key={i} className="ho-alert-row" style={{
                        borderColor: a.status === 'active' ? 'rgba(239,68,68,0.2)' : 'rgba(100,116,139,0.1)',
                        background: a.status === 'active' ? 'rgba(239,68,68,0.02)' : 'rgba(100,116,139,0.02)'
                    }}>
                        {a.status === 'active' ? <IconAlertCircle style={{ color: '#ef4444' }} /> : <IconCheck style={{ color: '#10b981' }} />}
                        <div className="ho-alert-info">
                            <div className="ho-alert-title">{a.disease} — {a.district}, {a.state}</div>
                            <div className="ho-alert-meta">{a.case_count} {t.casesLower} · Threshold: {a.threshold} · Confidence: {a.confidence ? Math.round(a.confidence * 100) + '%' : 'N/A'}</div>
                        </div>
                        <span className={`ho-badge ho-badge-${a.status === 'active' ? 'alert' : 'resolved'}`}>{t[a.status] || a.status}</span>
                    </div>
                ))}
        </div>
    )
}

function TrendsView({ trends, locationName, t }) {
    const data = trends.data || []
    const dates = [...new Set(data.map(d => d.date))].sort().slice(-14) // Last 14 days for cleaner line chart
    const allDiseases = [...new Set(data.map(d => d.disease))]
    const [selectedDisease, setSelectedDisease] = useState(allDiseases[0] || '')
    const COLORS = ['#14b8a6', '#6366f1', '#f97316', '#eab308', '#ef4444', '#22c55e']

    // Data for line chart
    const filteredData = data.filter(d => d.disease === selectedDisease)
    const byDate = {}
    filteredData.forEach(d => byDate[d.date] = d.count)
    const vals = dates.map(d => byDate[d] || 0)
    const maxVal = Math.max(...vals, 1)

    // SVG scaling
    const width = 800
    const height = 200
    const padding = 40

    const points = vals.map((v, i) => {
        const x = padding + (i * (width - 2 * padding) / (dates.length - 1))
        const y = (height - padding) - (v / maxVal * (height - 2 * padding))
        return `${x},${y}`
    }).join(' ')

    return (
        <div className="ho-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <div className="ho-card-title" style={{ marginBottom: 0 }}><IconTrends style={{ width: 18 }} /> {locationName} {t.thirtyDayTrends}</div>
                <select
                    value={selectedDisease}
                    onChange={(e) => setSelectedDisease(e.target.value)}
                    style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: '0.85rem', fontWeight: 600, color: '#475569', outline: 'none' }}
                >
                    {allDiseases.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
            </div>

            {data.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#64748b', padding: '60px 0' }}>
                    <div style={{ marginBottom: 20, opacity: 0.3 }}><IconTrends style={{ width: 64, height: 64 }} /></div>
                    <div>{t.noSurveillanceData}</div>
                </div>
            ) : (
                <div style={{ background: '#f8fafc', borderRadius: 12, padding: '24px 16px', border: '1px solid #f1f5f9' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, alignItems: 'baseline' }}>
                        <div style={{ color: '#0d9488', fontWeight: 800, fontSize: '1.2rem' }}>{selectedDisease}</div>
                        <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>{t.last14Days}</div>
                    </div>

                    {/* SVG Trend Line Chart */}
                    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                        {/* Grid Lines */}
                        {[0, 0.5, 1].map(p => (
                            <line key={p} x1={padding} y1={height - padding - p * (height - 2 * padding)} x2={width - padding} y2={height - padding - p * (height - 2 * padding)}
                                stroke="#e2e8f0" strokeDasharray="4" />
                        ))}

                        {/* The Path */}
                        <polyline
                            fill="none"
                            stroke="#14b8a6"
                            strokeWidth="4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={points}
                            style={{ transition: 'all 0.5s ease' }}
                        />

                        {/* Data Points */}
                        {vals.map((v, i) => {
                            const [x, y] = points.split(' ')[i].split(',')
                            return (
                                <g key={i}>
                                    <circle cx={x} cy={y} r="6" fill="white" stroke="#14b8a6" strokeWidth="2" />
                                    <text x={x} y={y - 12} textAnchor="middle" style={{ fontSize: '12px', fill: '#64748b', fontWeight: 700 }}>{v}</text>
                                </g>
                            )
                        })}
                    </svg>

                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, padding: `0 ${padding}px` }}>
                        {dates.map((d, i) => (
                            <div key={i} style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>
                                {new Date(d).toLocaleDateString(undefined, { day: '2-digit', month: 'short' })}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}

function DistrictView({ locations, selectedState, setSelectedState, selectedDistrict, setSelectedDistrict, statsData, t }) {
    const states = Object.keys(locations)
    const districts = locations[selectedState] || []

    return (
        <div className="ho-grid-2">
            <div className="ho-card">
                <div className="ho-card-title"><IconDistricts style={{ width: 18 }} /> {t.regionalMonitoring}</div>

                <div style={{ marginBottom: 20 }}>
                    <div style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', marginBottom: 8 }}>{t.states}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {states.map(s => (
                            <button key={s} onClick={() => { setSelectedState(s); setSelectedDistrict(''); }}
                                className={`ho-btn ho-btn-sm ${s === selectedState ? 'ho-btn-indigo' : 'ho-btn-ghost'}`}>
                                {s}
                            </button>
                        ))}
                    </div>
                </div>

                {selectedState && (
                    <div>
                        <div style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', marginBottom: 8 }}>{t.districtsIn} {selectedState}</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            <button onClick={() => setSelectedDistrict('')}
                                className={`ho-btn ho-btn-sm ${selectedDistrict === '' ? 'ho-btn-indigo' : 'ho-btn-ghost'}`}>
                                {t.allDistricts}
                            </button>
                            {districts.map(d => (
                                <button key={d} onClick={() => setSelectedDistrict(d)}
                                    className={`ho-btn ho-btn-sm ${d === selectedDistrict ? 'ho-btn-indigo' : 'ho-btn-ghost'}`}>
                                    {d}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
            <div className="ho-card">
                <div className="ho-card-title"><IconOverview style={{ width: 18 }} /> {selectedDistrict || selectedState} {t.statsSummary}</div>
                {(statsData.diseases || []).length === 0
                    ? <div style={{ color: '#64748b', textAlign: 'center', padding: '20px 0', fontSize: '.9rem' }}>{t.noDataForArea}</div>
                    : (statsData.diseases || []).map((d, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #f1f5f9', fontSize: '.95rem' }}>
                            <span style={{ color: '#1e293b', fontWeight: 500 }}>{d.disease}</span>
                            <span style={{ color: '#2563eb', fontWeight: 700 }}>{d.total} {t.casesLower}</span>
                        </div>
                    ))
                }

                {statsData.total_cases > 0 && (
                    <div style={{ marginTop: 12, fontSize: '.85rem', color: '#64748b', fontWeight: 500 }}>
                        {t.totalRecordedCases.replace('{count}', statsData.total_cases)}
                    </div>
                )}
            </div>
        </div>
    )
}

// export default function HealthDashboard({ onLogout }) {
//     return (
//         <div style={{ padding: 100, textAlign: 'center' }}>
//             <h1 style={{ color: '#6366f1', fontSize: '3rem', marginBottom: 20 }}>Health Dashboard</h1>
//             <p style={{ fontSize: '1.5rem', color: '#64748b' }}>Minimal Test Mode is LIVE.</p>
//             <p style={{ marginTop: 20 }}>If you see this, basic rendering is working!</p>
//         </div>
//     )
// }
