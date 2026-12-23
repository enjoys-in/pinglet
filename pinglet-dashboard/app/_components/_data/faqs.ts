export interface FAQ {
  question: string
  answer: string
}

export const faqs: FAQ[] = [
  {
    question: "How does the free plan work?",
    answer:
      "Our free plan gives you up to 10,000 notifications per month with basic analytics. No credit card required to get started.",
  },
  {
    question: "Can I change plans later?",
    answer:
      "Paid plans are currently activated on request — contact us and we'll upgrade your account. You can move back to the free plan at any time from your account.",
  },
  {
    question: "Can I add team members?",
    answer:
      "Each Pinglet account is single-user today. Plans differ in projects, notifications per month, widgets, webhooks and features — see the comparison table above. Team seats are on the roadmap.",
  },
  {
    question: "Do you offer discounts for indie hackers or open-source?",
    answer:
      "Yes! We have special discounts for open-source projects and indie hackers. Just reach out to us and we'll sort it out.",
  },
  {
    question: "How secure is my data?",
    answer:
      "All data is encrypted in transit and at rest. We follow industry-standard security practices and are compliant with GDPR and CCPA.",
  },
  {
    question: "What kind of support do you offer?",
    answer:
      "All plans include email support. Professional includes priority responses, and Enterprise gets dedicated Slack or Discord support.",
  },
]
