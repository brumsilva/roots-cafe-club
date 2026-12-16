/** The counter opens on the dark scan screen: keep it dark while it loads, no flash of cream. */
export default function CounterLoading() {
  return <div className="counter-page-dark"><main className="counter dark" aria-busy="true">
    <p className="sr-only" role="status">Opening the counter</p>
    <div className="counter-body">
      <div className="esq" style={{ height: 40, width: 200, opacity: .25 }} />
      <div className="esq" style={{ height: 320, borderRadius: 28, opacity: .25 }} />
      <div className="esq" style={{ height: 52, borderRadius: 999, opacity: .25 }} />
    </div>
  </main></div>;
}
