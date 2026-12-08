import Link from "next/link";

export default function HomePage() {
  return <main className="shell">
    <header className="topbar">
      <Link className="brand" href="/"><span className="brand-mark">R</span><span>ROOTS <span style={{ fontWeight: 500, letterSpacing: 0 }}>· clube do café</span></span></Link>
      <Link className="nav-link" href="/staff/login">Área da cafeteria <span aria-hidden>↗</span></Link>
    </header>
    <section className="hero">
      <div>
        <div className="eyebrow">ROOTS · CAFÉ DA CASA</div>
        <h1>Seu café de sempre ganha <em>um motivo pra voltar.</em></h1>
        <p className="hero-copy">Uma pausa Roots merece ser lembrada. Guarde seu cartão no celular, junte cafés e deixe o próximo por nossa conta.</p>
        <div className="hero-actions"><Link className="button button-primary" href="/join">Criar meu cartão <span aria-hidden>→</span></Link><span className="hero-note">Conta segura. Cartão sempre com você.</span></div>
      </div>
      <div className="hero-art" aria-label="Prévia do cartão de fidelidade">
        <div className="book-shape" />
        <div className="loyalty-preview">
          <div className="preview-top"><span>ROOTS · CAFÉ CLUB</span><span className="preview-icon">R</span></div>
          <div className="preview-title">Coffee & chapters</div><div className="preview-subtitle">Seu ritual Roots merece recompensa.</div>
          <div className="stamp-grid">{Array.from({ length: 10 }, (_, i) => <span className={`stamp ${i < 6 ? "filled" : ""}`} key={i}>{i < 6 ? "✦" : "·"}</span>)}</div>
          <div className="preview-foot"><span>UM CAFÉ PADRÃO GRÁTIS</span><span className="preview-count">6 / 10</span></div>
        </div>
        <div className="float-note"><b>Uma recompensa à vista</b>Faltam só quatro cafés ☕</div>
      </div>
    </section>
    <div className="section-line" />
    <section className="benefits">
      <div className="benefit"><span className="benefit-icon">▤</span><div><h3>Já mora na sua carteira</h3><p>Adicione o cartão ao Apple Wallet ou Google Wallet em segundos.</p></div></div>
      <div className="benefit"><span className="benefit-icon">✳</span><div><h3>Cada café conta</h3><p>Um selo por café elegível. Dez selos viram um café padrão por nossa conta.</p></div></div>
      <div className="benefit"><span className="benefit-icon">⌂</span><div><h3>Feito para a pausa</h3><p>Um café quentinho, um livro aberto e mais um motivo para voltar.</p></div></div>
    </section>
    <footer className="footer"><span>Uma boa pausa começa na Roots.</span><span>Cartão digital · Privacidade em primeiro lugar</span></footer>
  </main>;
}
