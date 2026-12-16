import Link from "next/link";
import { OfferToggle } from "@/components/offer-toggle";
import { StaffMenu } from "@/components/staff-menu";
import { listOffers } from "@/server/loyalty";
import { requireManagerPage } from "@/server/staff-page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TZ = process.env.CAFE_TIME_ZONE ?? "Europe/Dublin";
const day = (iso: string) => new Date(iso).toLocaleString("en-IE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ });

function when(offer: { starts_at: string | null; ends_at: string | null }) {
  if (!offer.starts_at && !offer.ends_at) return "Until you pause it";
  if (offer.starts_at && offer.ends_at) return `${day(offer.starts_at)} to ${day(offer.ends_at)}`;
  return offer.starts_at ? `From ${day(offer.starts_at)}` : `Until ${day(offer.ends_at!)}`;
}

/** Offers (PainelPromoções board): what shows under "On now" in the customer app. */
export default async function OffersPage() {
  const staff = await requireManagerPage();
  const offers = await listOffers();
  return <div className="pag">
    <StaffMenu staff={staff} current="offers" />
    <main className="cont">
      <div className="topo" style={{ alignItems: "flex-start" }}>
        <div><h1 className="dm">Offers</h1><p className="p mu" style={{ marginTop: 8 }}>What customers see under “On now” in the app.</p></div>
        <Link className="brm-btn brm-btn-primary brm-btn-md" href="/staff/offers/new">New offer</Link>
      </div>
      {offers.length === 0
        ? <div className="card brm-empty" style={{ maxWidth: "none" }}><h2 className="brm-empty-title">No offers yet</h2><p className="p mu">An offer shows in the app while it’s running. Start with one for the quiet afternoons.</p></div>
        : <div className="tw"><table className="tb">
          <thead><tr><th scope="col">Offer</th><th scope="col">When</th><th scope="col">On</th></tr></thead>
          <tbody>{offers.map((offer) => {
            const ended = offer.ends_at !== null && new Date(offer.ends_at) <= new Date();
            const state = ended ? "Ended" : offer.running ? "Running" : "Scheduled";
            return <tr key={offer.id}>
              <td><b>{offer.title}</b><br /><span className="sm mu">{offer.message}</span></td>
              <td className="sm">{when(offer)}</td>
              <td>{ended ? <span className="sm mu">Ended</span> : <OfferToggle id={offer.id} active={offer.active} state={state} />}</td>
            </tr>;
          })}</tbody>
        </table></div>}
    </main>
  </div>;
}
