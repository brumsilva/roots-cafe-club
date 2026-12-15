# O que o design pede e ainda não existe

O canvas desenha mais do que esta branch entrega. Ficou de fora o que precisa de um serviço externo, de decisão de negócio ou de um módulo inteiro. A ordem abaixo é por valor para a loja e por risco.

## Precisa de serviço externo

- **Redefinir senha por e-mail** (link de uso único, válido por 30 min) e **confirmar troca de e-mail**: precisa de um provedor de e-mail (Resend, Postmark, SES) e de uma fila de envios. Hoje a tela diz honestamente “Resetting it by email isn't available yet” e o e-mail é somente leitura em `/account`.
- **Campanhas e push** (fila de envios, segmentos, só para `marketing_opt_in = true`): depende do item acima e das contas Apple/Google Wallet já ativas.

## Precisa de decisão de negócio

- **Regras de promoção** (ex.: selo em dobro das 14h às 17h): hoje a promoção é só um aviso no cartão. O servidor ainda não aplica multiplicador. Decidir: vale para qual cartão, acumula com outras, aparece no balcão como linha extra?
- **Várias lojas**: o menu mostra `CAFE_LOCATION_NAME`, mas o banco não tem `locations`. Só vale a pena com a segunda loja.

## Módulos inteiros

- Convite de equipe pelo painel (hoje a conta inicial vem do `.env` e as outras entram por SQL).
- Produtos, estoque e tarefas (aparecem no menu do canvas; deixados fora do menu para não mostrar telas vazias).
- Tema **Berry night** (valores em `design-system.md`; falta `prefers-color-scheme` e revisar contraste do gráfico e do cartão).

## Ativos e iOS

- Arte da Wallet (`public/brand/*.png`, `public/brand/stamps/*`) ainda está na paleta antiga. As cores do passe já são Bramble; as imagens precisam ser redesenhadas com o mascote (`scripts/generate-stamp-art.cjs` usa o banner antigo).
- App iOS: o tema (`RootsTheme.swift`) já usa Bramble mantendo os nomes antigos, mas **não foi compilado aqui** (sem Xcode). Falta: fontes Titan One / DM Sans no bundle, textos em inglês (o app ainda está em português), e mostrar os três cartões — a API continua compatível (`balance` e `rewardStamps` = cartão de café; `quantity` na venda = cafés).
