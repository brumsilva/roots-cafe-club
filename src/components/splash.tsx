import { Lockup } from "@/components/brand";

/** The brand splash (BoasVindas board, top half): shown while a page outside the app loads. */
export function Splash({ label = "Loading" }: { label?: string }) {
  return <div className="splash" role="status" aria-label={label}>
    <Lockup size={96} />
    <p className="hand splash-line">A break that grows on you</p>
    <span className="splash-dots" aria-hidden><i /><i /><i /></span>
  </div>;
}
