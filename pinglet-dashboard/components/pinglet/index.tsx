"use client";
import { __config } from "@/constants/config";
import Script from "next/script";

const PingletWidget = () => {
    const PID =
        __config.APP.APP_ENV == "DEV"
            ? "0e5c2a5f527acdbe13791234"
            : "84d5cbb85cf887d76b55492f";
    const URL =
        __config.APP.APP_ENV == "DEV"
            ? "http://localhost:8888/api/v1/notifications"
            : __config.NOTIFICATIONS_API_URL ||
            "http://pinglet.enjoys.in/api/v1/notifications";

    // Was hard-coded "localhost" even in production; use the dashboard's own host.
    let configuredDomain = "localhost"
    try {
        configuredDomain = new globalThis.URL(__config.APP.APP_URL).hostname
    } catch { }

    return (
        
        <Script
            type="module"
            crossOrigin="anonymous"
            src={__config.CDN_URL}
            data-endpoint={URL}
            data-configured-domain={configuredDomain}
            data-project-id={PID}
            // data-testimonials="false"
            data-templates="1"
            data-pinglet-id="BLTiMxJVA2V0fFRXEJ1UZV-zVMxpRuYSmzeMF0WSP33Dd-wlQ-mzUqBb_gGKbrZiCeDsQsK6DJ4LCGop0zkekOE"
            data-checksum="sha384-bt2+37hfBbS8dxEUfbyk7QYPqeaSU/22+ZdVPh3xC1lMUeTKGl1UPg6wjiW0EkkN"
            // Browsers refuse cross-origin service workers; app/pinglet-sw.js serves a
            // same-origin one that importScripts() the API's worker.
            data-sw-path="/pinglet-sw.js"

        />
    );
};

export default PingletWidget;
