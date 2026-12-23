import { __config } from '@/constants/config';
import axios from 'axios';

import { Security } from '../security';
import { cookies } from 'next/headers';
 
const security = new Security();
const serverAxios = axios.create({
    baseURL: __config.APP.BASE_URL,
    withCredentials: true,
    // Fail fast if the backend stalls. Without a timeout (axios default is 0 = wait
    // forever) a slow/hung backend leaves SSR requests open indefinitely, piling up
    // until the Next.js server runs out of resources and stops responding.
    timeout: 15000,
    headers: {
        'X-App-Version': '1.0.0',
        'X-App-Name': 'AirSend',
        'x-api-key': __config.APP.API_KEY,
    }
});

serverAxios.interceptors.request.use(async (config) => {
    const cookieStore = await cookies();
    // const toGet = (config.url as string).includes('/admin') ? 'admin_access_token' : 'access_token';
    const token = cookieStore.get("access_token")?.value;
    if (token) {
        config.headers['Authorization'] = token
    }

    const signature = await security.GenerateSignature((config.method as string).toUpperCase(), config.baseURL as string, config.data);
    config.headers['X-Signature'] = signature;
    return config;
}, (error) => {
    return Promise.reject(error);
});
serverAxios.interceptors.response.use(async function (response) {

    // if (response.data.message = "Login required") {
    //     await serverAxios.get("/imap/relogin")
    //     await manualDelay(3000)

    // }
    return response;
}, function (error) {
    // Protected routes answer 401 for a missing/expired session. Server components
    // render the `success:false` body as before instead of crashing into error.tsx;
    // the client instance handles the actual redirect to /auth/login.
    if (error?.response?.status === 401) {
        return error.response;
    }
    return Promise.reject(error);
});

export default serverAxios;