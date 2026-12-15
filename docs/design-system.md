# Bramble — design system da Roots

Fonte: o projeto *Design system extraction* (canvas do Claude, 15/12/2026), extraído do vídeo de lançamento da marca. Os tokens vivem em `src/app/globals.css` (`:root`) e, no iOS, em `ios/RootsLoyalty/RootsLoyalty/RootsTheme.swift`. Este documento substitui `roots-cafe-club-visual-identity.md` para tudo que é tela; aquele continua valendo só para os tamanhos de arte da Wallet.

## Cores

| Token | Cream (claro, em uso) | Berry night (escuro, não implementado) | Uso |
|---|---|---|---|
| `surface` | `#fcf4e2` | `#1f1420` | Fundo de página. Nunca branco puro. |
| `surface-raised` | `#fffaf0` | `#2c1d2f` | Cartões, folhas, campos. |
| `ink` | `#282627` | `#fcf4e2` | Wordmark, títulos, texto. |
| `ink-muted` | `#5e5459` | `#d3c3d1` | Texto secundário, só sobre surface/surface-raised. |
| `line` | `#e6d9c3` | `#4a3a4d` | Divisórias decorativas; nunca o único limite de um controle. |
| `berry` | `#653870` | `#cfa3d8` | Cor da marca: botão primário, links. **Um momento berry por tela.** |
| `on-berry` | `#fcf4e2` | `#1f1420` | Texto sobre berry. |
| `berry-soft` | `#e5c6cd` | `#4a2a52` | Fundos tingidos, item selecionado. |
| `berry-print` | `#653870` | `#653870` | Mascote e ilustração (não muda com o tema). |
| `peach` | `#f4c19d` | igual | Fundo de destaque (recompensa pronta, menu ativo). Só texto ink. |
| `terracotta` | `#e79473` | igual | Pôster / login da equipe. Só texto ink. Nunca para erro. |
| `blush` | `#f4c6ce` | igual | Hero da home, avisos. Só texto ink. |
| `mauve` | `#b47c98` | igual | Decorativo. |
| `error` | `#b42318` | `#ff9b8a` | Só erros. |

QR: sempre ink sobre branco, com margem.

## Tipo

- **Titan One** (`--font-display`): wordmark e títulos de exibição (`.dl` 44–64px, `.dm` 40px). Peso único, sem negrito sintético.
- **DM Sans** (`--font-sans`): tudo o mais. Título `.tt` 22/28 bold, subtítulo `.st` 16/24 bold, corpo 16/24, `.sm` 14/20, rótulo `.lb` 12/16 caixa alta.
- Números em tabelas e contadores com `tabular-nums`.

## Forma

- Espaços 4/8/12/16/24/32/48/64. Raios 8 (campos), 16 (cartões pequenos), 28 (cartões grandes, hero, diálogos), pílula (botões, chips).
- Botão primário: pílula berry com sombra dura `0 4px 0 #282627`; ao apertar, desce 2px. Secundário: contorno ink. Ghost: texto berry.
- Foco: anel berry de 3px com folga de 2px em cor de fundo.
- Diálogos sobem de baixo no celular (≤560px).
- `prefers-reduced-motion` desliga animações (confete incluído).

## Mascote e selos

O açaí (`src/components/mascot-art.ts`, poses run/strut/zen) aparece na home, no login da equipe e no fim de uma venda. O selo é o açaí em peach sobre o cartão berry; selo vazio é círculo tracejado com o número.

## Voz

Inglês da Irlanda, curto e direto. Sem jargão (“stamp”, não “loyalty point”). Erros dizem o que fazer (“No answer from the server. Try again: it won't count twice.”). Pronome neutro para cliente (“What did they get?”).

## Regras de produto que o design impõe

1. Três cartões num QR: coffee 10 → 1 regular coffee; bowl 7 → 1 small açaí; sandwich 6 → 1 small açaí. Selos excedentes passam ao próximo cartão.
2. Papéis owner / manager / barista checados em cada rota, lidos do banco. Barista não corrige saldo.
3. Saldo nunca fica negativo; o livro-razão só cresce (correção é um evento novo, com motivo).
4. Novidades e ofertas: opt-in separado, desligado por padrão. Lembrete de proximidade também.
5. O cliente edita, exporta (JSON) e apaga seus dados. Apagar fecha o cartão e mantém as linhas do razão sem dados pessoais.
6. A equipe vê nome + inicial do sobrenome no balcão; e-mail só no painel de gestão.
7. Uma venda reenviada com a mesma chave não conta duas vezes.

## Telas

| Design | Rota |
|---|---|
| Web · Home | `/` |
| Web · Join / Sign in | `/join`, `/join?mode=signin` |
| Web · Card | `/card/[code]` |
| Web · Your details | `/account` |
| Painel · Entrar | `/staff/login` |
| Painel · Geral | `/staff` (owner/manager) |
| Painel · Clientes / Cliente | `/staff/customers`, `/staff/customers/[id]` |
| Balcão · Escanear / Confirmar / Feito / Corrigir | `/staff/counter` |
