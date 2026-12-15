import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon, Meter } from "@/components/brand";
import { detail, when } from "@/components/activity";
import { FixBalance } from "@/components/fix-balance";
import { StaffMenu } from "@/components/staff-menu";
import { getCustomerDetail } from "@/server/loyalty";
import { requireManagerPage } from "@/server/staff-page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireManagerPage();
  const customer = await getCustomerDetail((await params).id);
  if (!customer) notFound();
  const { member, account, history, wallet } = customer;
  const since = new Date(member.created_at).toLocaleDateString("en-IE", { month: "long", year: "numeric" });
  const redeemed = (count: number) => count === 0 ? "None redeemed yet" : `${count} redeemed so far`;
  const programName = Object.fromEntries(member.programs.map((program) => [program.id, program.name]));

  return <div className="pag">
    <StaffMenu staff={staff} current="customers" />
    <main className="cont">
      <Link className="back" href="/staff/customers"><Icon name="back" />Customers</Link>
      <div className="topo" style={{ alignItems: "flex-start" }}>
        <div><h1 className="dm">{account.first_name} {account.last_name}</h1><p className="p mu" style={{ marginTop: 8 }}>{account.email}, {account.phone}. Member since {since}.</p></div>
        <FixBalance code={member.member_code} programs={member.programs} name={account.first_name} />
      </div>
      <section className="cols3" aria-label="Cards">
        {member.programs.map((program) => <div className="card field-stack" style={{ gap: 10 }} key={program.id}>
          <div className="topo"><h2 className="st">{program.name}</h2><span className="sm num">{program.progress} of {program.stampsRequired}{program.ready > 0 ? `, ${program.ready} ready` : ""}</span></div>
          <Meter value={program.progress} max={program.stampsRequired} label={`${program.progress} of ${program.stampsRequired}`} />
          <p className="sm mu">{redeemed(program.redeemed)}</p>
        </div>)}
      </section>
      <div className="duo">
        <section style={{ flex: "3 1 520px", minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 className="tt">History</h2>
          {history.length ? <div className="tw"><table className="tb">
            <thead><tr><th scope="col">When</th><th scope="col">Card</th><th scope="col">Stamps</th><th scope="col">Who</th><th scope="col">Detail</th></tr></thead>
            <tbody>{history.map((row) => <tr key={row.id}>
              <td className="num">{when(row.created_at)}</td><td>{programName[row.program_id] ?? row.program_id}</td>
              <td className="num"><b>{row.stamps_delta > 0 ? "+" : "−"}{Math.abs(row.stamps_delta)}</b></td>
              <td>{row.staff_name ?? "—"}</td><td>{detail(row)}</td>
            </tr>)}</tbody>
          </table></div> : <p className="p mu">No stamps yet.</p>}
        </section>
        <section style={{ flex: "1 1 280px", display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 className="tt">Choices and data</h2>
          <div className="card" style={{ padding: "4px 20px" }}>
            <div className="li topo"><span>News and offers</span><b>{member.marketing_opt_in ? "Yes" : "No"}</b></div>
            <div className="li topo"><span>Reminder near the shop</span><b>{member.location_opt_in ? "Yes" : "No"}</b></div>
            <div className="li topo"><span>Wallet card</span><b>{wallet ?? "Not added"}</b></div>
          </div>
          <p className="sm mu">Only {account.first_name} can change these, on their card page. If they ask you to delete their account, send them to Your details, Your data.</p>
        </section>
      </div>
    </main>
  </div>;
}
