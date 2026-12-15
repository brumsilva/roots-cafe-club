import { JoinForm } from "@/components/join-form";

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  return <JoinForm startSignedIn={(await searchParams).mode === "signin"} />;
}
