/** StLoading board: the screen's shape in skeletons while it loads; the tab bar stays put. */
export default function AppLoading() {
  return <main className="rola" aria-busy="true" style={{ gap: 22 }}>
    <p className="sr-only" role="status">Loading your card</p>
    <div className="esq" style={{ height: 40, width: 210, borderRadius: 999 }} />
    <div className="esq" style={{ height: 262, borderRadius: 28 }} />
    <div className="esq" style={{ height: 28, width: 180 }} />
    <div className="esq" style={{ height: 96 }} />
    <div className="esq" style={{ height: 96 }} />
  </main>;
}
