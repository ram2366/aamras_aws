import axios from 'axios'
const apiBase = import.meta.env.VITE_API_BASE_URL || ''
const baseUrl = (apiBase.endsWith('/api') ? apiBase : `${apiBase.replace(/\/$/, '')}/api`)


const api = axios.create({
    baseURL: baseUrl,
})

api.interceptors.request.use(cfg => {
    const token = localStorage.getItem('ja_token')
    if (token) {
        cfg.headers.Authorization = `Bearer ${token}`
    }
    return cfg
})
api.interceptors.response.use(
    response => response,
    error => {
        if (error.response?.status === 401) {
            localStorage.removeItem('ja_token')
            localStorage.removeItem('ja_user')
            window.location.href = '/login'
        }
        return Promise.reject(error)
    }
)

export default api

export const auth = {
    register: (body) => api.post('/auth/register', body),
    login: (body) => api.post('/auth/login', body),
    me: () => api.get('/auth/me'),
}

export const assess = {
    run: (body) => api.post('/assess', body),
    getOne: (id) => api.get(`/assess/${id}`),
    getCases: () => api.get('/assess'),
}

export const cases = {
    list: (params) => api.get('/cases', { params }),
    stats: () => api.get('/cases/stats'),
    outbreaks: () => api.get('/cases/outbreaks'),
    getOne: (id) => api.get(`/cases/${id}`),
}

export const knowledge = {
    get: (disease) => api.get(`/knowledge/${encodeURIComponent(disease)}`),
}

export const docs = {
    soap: (body) => api.post('/docs/soap', body),
    prescription: (body) => api.post('/docs/prescription', body),
    icd10: (body) => api.post('/docs/icd10', body),
    drugCheck: (body) => api.post('/docs/drug-check', body),
    save: (body) => api.post('/docs/save', body),
}

export const surveillance = {
    locations: () => api.get('/surveillance/locations'),
    stats: (params) => api.get('/surveillance/stats', { params }),
    district: (district) => api.get(`/surveillance/district/${district}`),
    alerts: () => api.get('/surveillance/alerts'),
    trends: (params) => api.get('/surveillance/trends', { params }),
}

export const patients = {
    search: (params) => api.get('/patients/search', { params }),
    create: (body) => api.post('/patients', body),
    history: (id) => api.get(`/patients/${id}/history`),
}

export const telemedicine = {
    connect: (body) => api.post('/telemedicine/connect', body),
    queue: () => api.get('/telemedicine/queue'),
    end: (id) => api.put(`/telemedicine/${id}/end`),
    token: (id) => api.get(`/telemedicine/token/${id}`),
    listDoctors: (params) => api.get('/telemedicine/doctors', { params }),
    history: () => api.get('/telemedicine/history'),
}
