import type React from "react"
import Header from "../_components/header"
import Footer from "../_components/footer"

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header />
      {children}
      <Footer />
    </div>
  )
}
