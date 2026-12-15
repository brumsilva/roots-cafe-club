# Roots Café Club — identidade do passe

> **Substituído para telas por [design-system.md](design-system.md) (Bramble).** Este arquivo vale só para tamanhos e regras da arte da Wallet; as cores abaixo são da identidade anterior.

## Ideia central

**Uma boa pausa cria raízes.** O programa une café e leitura por meio de uma imagem própria: uma chávena repousa sobre um livro aberto, e as linhas da bebida se transformam em raízes. A identidade transfere a energia artesanal, desenhada à mão e bem-humorada das referências do board *Roots Glow Up* para o formato compacto da Wallet sem reproduzir personagens, logos ou composições existentes.

## Sistema visual

| Papel | Cor | Uso |
|---|---|---|
| Roxo Roots | `#54285F` | Fundo principal do passe, títulos e traço da ilustração |
| Creme | `#FFF6E8` | Fundo da arte, áreas de respiro e materiais impressos |
| Branco quente | `#FFFDFB` | Texto sobre roxo e zonas de alto contraste |
| Pêssego | `#F0B184` | Acentos, vapor, folhas e pequenos destaques |

Proporção recomendada nas peças: cerca de 70% creme/branco, 25% roxo e até 5% pêssego. O pêssego é detalhe, nunca substitui o roxo como cor de marca. Para elementos que precisam ser lidos rapidamente, use branco sobre roxo ou roxo sobre creme.

## Marca e tipografia

- Assinatura: **ROOTS** em caixa alta e **CAFÉ CLUB** como linha de apoio.
- Usar sans-serif pesada, amigável e sem condensação para ROOTS; espaçamento amplo na linha CAFÉ CLUB.
- Manter formas simples e contornos ligeiramente imperfeitos na ilustração. O desenho deve parecer feito por uma mão, mas continuar claro em tamanho pequeno.
- Não inserir texto dentro do banner: textos de Wallet devem continuar selecionáveis, localizáveis e acessíveis.

## Aplicação no passe

- Fundo da frente: roxo Roots; campos principais em branco quente; rótulos em pêssego.
- Banner Apple Wallet: 1125 × 432 px, creme com desenho roxo e acentos pêssego.
- Logo: 480 × 150 px; ícone Google Wallet: 660 × 660 px com margem interna adequada ao recorte circular.
- Deixar o QR e os dados operacionais fora da arte. O QR deve manter fundo branco limpo e margem de leitura.
- Frente: marca, contador de cafés e ilustração. Verso: regra de 10 bebidas elegíveis por 1 café padrão grátis, observação de extras/premium e instrução para mostrar o QR à equipe.

## Tom de voz

Curto, caloroso e ligado ao hábito local: **“Uma pausa que cria raízes.”**, **“Mais um café, mais perto da recompensa.”** As mensagens de saldo devem ser factuais; campanhas de proximidade precisam respeitar as configurações da Wallet e não prometer entrega garantida.

## Arquivos

- `public/brand/roots-cafe-club-banner.png` — banner no tamanho do PassEntry.
- `public/brand/roots-cafe-club-banner-original.png` — arquivo-fonte da ilustração.
- `public/brand/roots-cafe-club-logo.png` e `.svg` — assinatura horizontal.
- `public/brand/roots-cafe-club-icon.png` e `.svg` — ícone quadrado.
- `public/brand/stamps/roots-stamp-00.png` a `roots-stamp-10.png` — estados do cartão, com 0–10 chávenas carimbadas.
- `scripts/generate-stamp-art.cjs` — gera novamente os 11 estados usando o banner e as cores da marca.

Os selos aparecem como chávenas desenhadas em duas filas de cinco. Cada compra elegível preenche a chávena seguinte; o décimo selo recebe um pequeno brilho para assinalar a recompensa. O app nativo usa o mesmo símbolo nos 10 espaços de progresso.

## Limites da plataforma

A arte foi preparada nos tamanhos indicados pelo PassEntry. Contas que aplicam watermark ao banner podem acrescentar a marca PassEntry ao arquivo processado; a documentação do serviço diz que a remoção precisa ser solicitada ao suporte comercial. O texto de teste eventualmente sobreposto pelo plano não é parte desta identidade e não pode ser removido por redesenho do banner.
