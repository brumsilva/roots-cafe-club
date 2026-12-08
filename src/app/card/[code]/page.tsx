import { MemberWalletCard } from "@/components/member-wallet-card";

export default async function CardPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <main className="page-center"><MemberWalletCard code={code} /></main>;
}
