import { __config } from '@/constants/config'
import axios, { AxiosResponse } from 'axios'
import { Security } from '../security';
import { ApiResponse } from '../types';
import { LogoutUser } from '@/components/server-actions/handleLogoutUser';
import { clearCachedFetches } from '@/lib/use-cached-fetch';

const security = new Security();

const instance = axios.create({
    // Same-origin proxy in the browser (see constants/config.ts REQUEST_BASE_URL).
    baseURL: __config.APP.REQUEST_BASE_URL,
    withCredentials: true,
    // Prevent requests from hanging forever when the backend is slow/unreachable.
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': __config.APP.APP_ENV === "DEV" ? "http://localhost:9500" : "https://pinglet.enjoys.in",
    },
})
instance.defaults.headers["common"] = {
    "Accept": "application/json",
    "Content-Type": "application/json",
    'X-App-Version': '1.0.0',
    'X-App-Name': 'Pinglet',
    'x-api-key': __config.APP.API_KEY,
}

instance.interceptors.request.use(async (config) => {

    const signature = await security.GenerateSignature((config.method as string).toUpperCase(), `${config.baseURL}${config.url}` as string, config?.data);
    config.headers['X-Signature'] = signature;


    return config;
}, (error) => {
    return Promise.reject(error);
});
let redirectingToLogin = false

instance.interceptors.response.use(
    (response: AxiosResponse<ApiResponse<any>>) => response,
    async (error) => {
        // axios rejects non-2xx, so an expired/missing session lands here (not in the success handler).
        if (
            error?.response?.status === 401 &&
            typeof window !== 'undefined' &&
            !window.location.pathname.startsWith('/auth') &&
            !redirectingToLogin
        ) {
            redirectingToLogin = true
            clearCachedFetches()
            // Drop the stale cookie first, otherwise the proxy bounces /auth/login back to /u/*.
            await LogoutUser().catch(() => false)
            const next = encodeURIComponent(window.location.pathname + window.location.search)
            window.location.href = `/auth/login?next=${next}`
        }
        return Promise.reject(error);
    }
)
export { instance }