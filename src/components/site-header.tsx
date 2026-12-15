import Link from "next/link";
import { Wordmark } from "@/components/brand";

/** The public pages' header: the wordmark home, and up to two quiet links on the right. */
export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return <header className="topo web-top">
    <Link className="home-link" href="/"><Wordmark /></Link>
    <div className="ch">{children}</div>
  </header>;
}
