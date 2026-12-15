import Link from "next/link";
import { Icon } from "@/components/brand";
import { StaffMenu } from "@/components/staff-menu";
import { listCustomers, type CustomerFilter } from "@/server/loyalty";
import { requireManagerPage } from "@/server/staff-page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const filters: Array<{ key: CustomerFilter; label: string }> = [
  { key: "all", label: "All" }, { key: "regulars", label: "Regulars" }, { key: "new", label: "New" },
  { key: "close", label: "One stamp away" }, { key: "away", label: "Away 30 days" },
];

function lastVisit(iso: string | null) {
  if (!iso) return "Not yet";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "Today";
  if (days < 2) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-IE", { day: "numeric", month: "short", timeZone: process.env.CAFE_TIME_ZONE ?? "Europe/Dublin" });
}

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ filter?: string; q?: string }> }) {
  const staff = await requireManagerPage();
  const params = await searchParams;
  const filter = filters.find((candidate) => candidate.key === params.filter)?.key ?? "all";
  const query = (params.q ?? "").slice(0, 100);
  const [customers, everyone] = await Promise.all([listCustomers({ filter, query }), filter === "all" && !query ? null : listCustomers()]);
  const total = (everyone ?? customers).length;
  const programs = customers[0]?.programs ?? everyone?.[0]?.programs ?? [];
  const href = (key: CustomerFilter) => `/staff/customers?${new URLSearchParams({ ...(key !== "all" ? { filter: key } : {}), ...(query ? { q: query } : {}) })}`;

  return <div className="pag">
    <StaffMenu staff={staff} current="customers" />
    <main className="cont">
      <div><h1 className="dm">Customers</h1><p className="p mu" style={{ marginTop: 8 }}>{total} {total === 1 ? "card" : "cards"}. Find someone, or see who’s drifting away.</p></div>
      <div className="topo">
        <nav className="ch" aria-label="Filter customers">
          {filters.map((item) => <Link key={item.key} href={href(item.key)} className={`brm-chip ${item.key === filter ? "is-selected" : ""}`} aria-current={item.key === filter ? "page" : undefined}>{item.key === filter && <span className="brm-chip-tick" aria-hidden>✓</span>}{item.label}</Link>)}
        </nav>
        <form className="search" role="search" action="/staff/customers">
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          <Icon name="search" />
          <label className="sr-only" htmlFor="q">Name or email</label>
          <input className="inp" id="q" name="q" type="search" placeholder="Name or email" defaultValue={query} />
        </form>
      </div>
      {customers.length ? <div className="tw">
        <table className="tb">
          <thead><tr><th scope="col">Customer</th>{programs.map((program) => <th scope="col" key={program.id}>{program.name}</th>)}<th scope="col">Last visit</th><th scope="col">Gets offers</th></tr></thead>
          <tbody>{customers.map((row) => <tr key={row.memberId}>
            <th scope="row" style={{ fontWeight: 400 }}><Link href={`/staff/customers/${row.memberId}`}>{row.name}</Link><br /><span className="sm mu">{row.email}</span></th>
            {row.programs.map((program) => <td className="num" key={program.id}>{program.progress} / {program.stampsRequired}{program.ready > 0 && <> <span className="brm-badge brm-badge-peach">{program.ready} ready</span></>}</td>)}
            <td>{lastVisit(row.lastVisit)}</td>
            <td>{row.marketing ? "Yes" : "No"}</td>
          </tr>)}</tbody>
        </table>
      </div> : <div className="card brm-empty" style={{ maxWidth: "none" }}><p className="p mu">Nobody matches. Try another name or go back to “All”.</p></div>}
    </main>
  </div>;
}
