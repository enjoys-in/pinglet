export interface Step {
  step: string
  title: string
  description: string
  /** Illustrative snippet shown beside the step on the landing page. */
  file: string
  lang: string
  code: string
}

export const steps: Step[] = [
  {
    step: "01",
    title: "Quick Integration",
    description:
      "Add our lightweight SDK or use our REST API. Integration takes less than 5 minutes with comprehensive documentation.",
    file: "index.html",
    lang: "html",
    code: `<!-- Service worker (browser push) -->
<script src="https://pinglet.enjoys.in/api/v1/public/scripts/v0.0.3/sw.js"></script>

<!-- Pinglet SDK -->
<script
  type="module"
  src="https://pinglet.enjoys.in/api/v1/public/libs/pinglet-sse.js"
  data-project-id="YOUR_PROJECT_ID"
  data-configured-domain="yourdomain.com"
></script>`,
  },
  {
    step: "02",
    title: "Configure & Customize",
    description:
      "Set up notification templates, user segments, and targeting rules through our dashboard or programmatically via API.",
    file: "project.config.json",
    lang: "json",
    code: `{
  "position": "bottom-left",
  "transition": "fade",
  "duration": 5000,
  "maxVisible": 3,
  "stacking": true,
  "theme": { "mode": "auto" },
  "progressBar": { "show": true }
}`,
  },
  {
    step: "03",
    title: "Send & Optimize",
    description:
      "Launch campaigns and watch real-time analytics. AI continuously optimizes delivery times for maximum engagement.",
    file: "POST /api/v1/notifications/send",
    lang: "json",
    code: `{
  "projectId": "YOUR_PROJECT_ID",
  "type": "0",
  "body": {
    "title": "Order #4829 has shipped",
    "description": "Arriving Thursday.",
    "buttons": [
      { "text": "Track", "action": "redirect", "src": "https://…" }
    ]
  }
}`,
  },
]
