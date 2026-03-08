import { useLanguage } from '../context/LanguageContext';

export default function LanguageSelector() {
    const { language, setLanguage, LANGUAGES } = useLanguage();

    return (
        <select
            className="lang-select-nav"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            style={{
                padding: '6px 28px 6px 12px',
                background: 'white',
                border: '1.5px solid #e2e8f0',
                borderRadius: '8px',
                fontSize: '0.8rem',
                fontWeight: '600',
                color: '#475569',
                cursor: 'pointer',
                appearance: 'none',
                backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\\\'http://www.w3.org/2000/svg\\\' fill=\\\'none\\\' viewBox=\\\'0 0 24 24\\\' stroke=\\\'%23475569\\\'%3E%3Cpath stroke-linecap=\\\'round\\\' stroke-linejoin=\\\'round\\\' stroke-width=\\\'2\\\' d=\\\'M19 9l-7 7-7-7\\\' /%3E%3C/svg%3E")',
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 8px center',
                backgroundSize: '12px',
                outline: 'none',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                marginRight: '8px'
            }}
        >
            {LANGUAGES.map(lang => (
                <option key={lang.code} value={lang.code}>
                    {lang.label}
                </option>
            ))}
        </select>
    );
}
