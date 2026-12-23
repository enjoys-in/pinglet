import { Cors } from "@/app/common/Cors";
import { Limiter } from "@/app/common/Limiter";
import pushNtfyController from "@/handlers/controllers/push-ntfy.controller";
import { ActivityController, UserAuthController } from "@/handlers/controllers/user";
import { JwtAuth } from "@/middlewares/auth.Middleware";
import cors from "cors";
import { Router } from "express";

const router = Router();
const sdkCors = cors(Cors.publicOptions());

// ── CORS preflight for SDK / public routes ──
// The global cors(protectedOptions) in application.ts answers preflights only for
// allowed dashboard origins; for any other origin it calls next() without CORS
// headers and the OPTIONS request would fall through to the JWT-protected router.
// Customer sites POST JSON (→ preflight) to these paths, so answer them with the
// public (origin *, no credentials) policy. Scoped to the exact SDK paths so that
// /auth/* and protected dashboard routes keep the credentialed CORS policy.
const SDK_PREFLIGHT_PATHS = [
	"/notifications/load/templates",
	"/notifications/load/projects",
	"/notifications/subscribe",
	"/notifications/unsubscribe",
	"/notifications/sse",
	"/notifications/sw.js",
	"/notifications/log/event",
	"/notifications/log/track",
	"/notifications/send",
	"/notifications/track/activity",
	"/notifications/track/session",
	"/load-widget-v1/:wid?",
	"/load-widget-v2/:wid?",
	"/pinglet-sound.mp3",
	"/inbox",
];
router.options(SDK_PREFLIGHT_PATHS, sdkCors);

// ── Auth routes (use global protected CORS — restricted origins + credentials) ──
router.post(
	"/auth/login",
	Limiter.forRoute("/auth/login", {
		windowMs: 15 * 60 * 1000,
		max: 10,
		standardHeaders: "draft-7",
		legacyHeaders: false,
	}),
	UserAuthController.default.Login,
);
router.post("/auth/google", UserAuthController.default.GoogleLogin);
router.post("/auth/register", UserAuthController.default.Register);
router.get("/auth/callback", UserAuthController.default.Callback);
router.post("/auth/logout", UserAuthController.default.Logout);
router.post(
	"/auth/forget-password",
	Limiter.forRoute("/auth/forget-password", {
		windowMs: 15 * 60 * 1000,
		max: 5,
		standardHeaders: "draft-7",
		legacyHeaders: false,
	}),
	UserAuthController.default.ForgotPassword,
);
router.post(
	"/auth/reset-password",
	Limiter.forRoute("/auth/reset-password", {
		windowMs: 15 * 60 * 1000,
		max: 10,
		standardHeaders: "draft-7",
		legacyHeaders: false,
	}),
	UserAuthController.default.ResetPassword,
);
router.get("/auth/profile", JwtAuth.Me);
router.post(
	"/auth/verify-email",
	Limiter.forRoute("/auth/verify-email", {
		windowMs: 15 * 60 * 1000,
		max: 20,
		standardHeaders: "draft-7",
		legacyHeaders: false,
	}),
	UserAuthController.default.VerifyEmail,
);

// ── SDK / Public routes (open CORS: origin *, no credentials) ──
router.get("/notifications/load/templates", sdkCors, pushNtfyController.loadTemplates);
router.get("/notifications/load/projects", sdkCors, pushNtfyController.loadConfig);
router.post(
	"/notifications/subscribe",
	sdkCors,
	pushNtfyController.subscribeNotificatons,
);
router.post(
	"/notifications/unsubscribe",
	sdkCors,
	pushNtfyController.unsubscribeNotificatons,
);
router.get("/notifications/sse", sdkCors, pushNtfyController.customNotificatons);
router.get("/notifications/sw.js", sdkCors, pushNtfyController.swJSFile);
router.get("/load-widget-v1/:wid?", sdkCors, pushNtfyController.loadWidgetJsV1File);
router.get("/load-widget-v2/:wid?", sdkCors, pushNtfyController.loadWidgetJsV2File);
router.post("/notifications/log/event", sdkCors, pushNtfyController.logEvent);
router.post("/notifications/log/track", sdkCors, pushNtfyController.logEvent);
// API to trigger a notification
router.post(
	"/notifications/send",
	sdkCors,
	Limiter.forRoute("/notifications/send", {
		windowMs: 1 * 60 * 1000, // 1 minutes
		max: 30,
		standardHeaders: "draft-7",
		legacyHeaders: false,
	}),
	pushNtfyController.triggerNotification,
);
// Public marketing /demo page — no secret key, but only the DEMO_PROJECT_ID
// project can be targeted (404 when unset) and it is strictly rate limited per IP.
router.post(
	"/notifications/demo-send",
	sdkCors,
	Limiter.forRoute("/notifications/demo-send", {
		windowMs: 1 * 60 * 1000,
		max: 5,
		standardHeaders: "draft-7",
		legacyHeaders: false,
	}),
	pushNtfyController.demoSend,
);
router.get("/pinglet-sound.mp3", sdkCors, pushNtfyController.sound);

// Public SDK endpoints for activity tracking & session recording
router.post("/notifications/track/activity", sdkCors, ActivityController.default.ingestActivity);
router.post("/notifications/track/session", sdkCors, ActivityController.default.ingestSession);

// Public notification inbox endpoint (for SDK bell icon widget).
// NOTE: this public route is registered before the JWT-protected router, so it
// shadows any protected GET /inbox. It only serves broadcast items of an active
// project (see getPublicInbox). The dashboard uses GET /dashboard-inbox.
router.get("/inbox", sdkCors, pushNtfyController.getPublicInbox);

export default router;
