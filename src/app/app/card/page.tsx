import Image from "next/image";
import Link from "next/link";
import { AppScreen } from "@/components/app/app-screen";
import { CardPrograms } from "@/components/app/card-programs";
import { StampWatch } from "@/components/app/stamp-watch";
import { Wordmark } from "@/components/brand";
import { WalletButtons } from "@/components/wallet-buttons";
import { requireCustomerPage } from "@/server/customer-page";
import { walletAvailability } from "@/server/wallet";

export const dynamic = "force-dynamic";

/** Card (Cartão board): the QR to show at the counter, and the stamps on each card. */
export default async function AppCard() {
  const profile = await requireCustomerPage("/app/card");
  const code = encodeURIComponent(profile.member.member_code);
  return <AppScreen className="on-berry" style={{ gap: 18 }}>
    <StampWatch programs={profile.member.programs} />
    <div className="row-between" style={{ alignItems: "center" }}>
      <Wordmark size={40} className="on-berry-text" />
      <Link href="/app/history" transitionTypes={["nav-forward"]} className="brm-btn brm-btn-secondary brm-btn-sm lk" style={{ minHeight: 44 }}>History</Link>
    </div>
    <section className="qr-sheet">
      <Image src={`/api/members/${code}/qr`} alt="Your card’s QR code" width={208} height={208} unoptimized priority />
      <div style={{ textAlign: "center" }}><h1 className="tt">{profile.first_name} {profile.last_name}</h1><p className="sm">Pay first, then show this code.</p></div>
    </section>
    <CardPrograms programs={profile.member.programs} />
    <WalletButtons memberId={profile.member.id} wallets={walletAvailability()} light compact />
  </AppScreen>;
}
