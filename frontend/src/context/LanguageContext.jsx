import { createContext, useContext, useState, useEffect } from 'react';

const LanguageContext = createContext();

const LANGUAGES = [
    { code: 'en', label: 'English', flag: '🇺🇸' },
    { code: 'hi', label: 'हिन्दी', flag: '🇮🇳' },
    { code: 'kn', label: 'ಕನ್ನಡ', flag: '🇮🇳' },
    { code: 'te', label: 'తెలుగు', flag: '🇮🇳' }
];

export const LanguageProvider = ({ children }) => {
    // Try to get language from user object first, then localStorage, then default to 'en'
    const getInitialLanguage = () => {
        const storedUser = localStorage.getItem('ja_user');
        if (storedUser) {
            try {
                const user = JSON.parse(storedUser);
                if (user.language) return user.language;
            } catch (e) { }
        }
        return localStorage.getItem('ja_lang') || 'en';
    };

    const [language, setLanguageState] = useState(getInitialLanguage());

    const setLanguage = (langCode) => {
        setLanguageState(langCode);
        localStorage.setItem('ja_lang', langCode);

        // Update user object if it exists
        const storedUser = localStorage.getItem('ja_user');
        if (storedUser) {
            try {
                const user = JSON.parse(storedUser);
                user.language = langCode;
                localStorage.setItem('ja_user', JSON.stringify(user));
            } catch (e) { }
        }
    };

    return (
        <LanguageContext.Provider value={{ language, setLanguage, LANGUAGES }}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
};
