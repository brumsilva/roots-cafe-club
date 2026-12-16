import { JoinForm } from "@/components/join-form";

/** Only same-site paths: an outside address in ?next= would make this an open redirect. */
function safeNext(next?: string) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/app";
}

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ mode?: string; next?: string }> }) {
  const params = await searchParams;
  return <JoinForm startSignedIn={params.mode === "signin"} next={safeNext(params.next)} />;
}
