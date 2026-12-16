import { OfferForm } from "@/components/offer-form";
import { StaffMenu } from "@/components/staff-menu";
import { requireManagerPage } from "@/server/staff-page";

export const dynamic = "force-dynamic";

export default async function NewOfferPage() {
  const staff = await requireManagerPage();
  return <div className="pag">
    <StaffMenu staff={staff} current="offers" />
    <main className="cont"><OfferForm /></main>
  </div>;
}
