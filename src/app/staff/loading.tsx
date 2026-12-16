/** Between panel pages: the layout's shape in skeletons, so the menu doesn't jump. */
export default function StaffLoading() {
  return <div className="pag" aria-busy="true">
    <p className="sr-only" role="status">Loading</p>
    <aside className="menu"><div className="esq" style={{ height: 40, width: 140 }} /><div className="esq" style={{ height: 44, marginTop: 32, borderRadius: 999 }} /><div className="esq" style={{ height: 44, marginTop: 8, borderRadius: 999 }} /><div className="esq" style={{ height: 44, marginTop: 8, borderRadius: 999 }} /></aside>
    <div className="cont" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div className="esq" style={{ height: 48, width: 360, maxWidth: "80%" }} />
      <div className="stats-skel">{[0, 1, 2, 3].map((i) => <div key={i} className="esq" style={{ height: 140, borderRadius: 16 }} />)}</div>
      <div className="esq" style={{ height: 360, borderRadius: 16 }} />
    </div>
  </div>;
}
