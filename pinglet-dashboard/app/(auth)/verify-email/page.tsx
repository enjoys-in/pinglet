import { Suspense } from "react"
import PingletLoader from "@/components/loader/PingletLoader"
import { VerifyEmailPage } from "./components/VerifyEmail"

export default function Page() {
  return (
    <Suspense fallback={<PingletLoader variant="component" message="Loading..." />}>
      <VerifyEmailPage />
    </Suspense>
  )
}
