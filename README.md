# Roots Café — piloto de fidelidade

Aplicação web e iOS nativa para o piloto de fidelidade da Roots Café. Clientes criam uma conta com nome, sobrenome, e-mail, telefone e senha (gênero opcional); cada conta tem um cartão de fidelidade associado. A equipe confirma compras através do QR do cartão. O mesmo QR alimenta três cartões: café (10 selos → 1 café regular), açaí bowl (7 → 1 açaí pequeno) e sanduíche (6 → 1 açaí pequeno).

O visual segue o design system **Bramble** (creme, berry, Titan One + DM Sans, mascote açaí). Veja [docs/design-system.md](docs/design-system.md) e o que ainda falta em [docs/design-roadmap.md](docs/design-roadmap.md). A interface é em inglês (loja em Dublin).

**App do cliente no celular:** `/app` é um PWA com as cinco abas do design (Home, Menu, Card, Rewards, You). No iPhone: abrir o site no Safari → Compartilhar → “Adicionar à Tela de Início”. Ele abre em tela cheia, com ícone e tela de abertura próprios. O próprio app mostra essa dica a quem ainda não instalou.

O cliente também tem um app SwiftUI nativo para iOS, integrado às mesmas rotas e regras. Consulte [ios/README.md](ios/README.md) para abrir o projeto no Xcode e configurar o endereço do backend.

## Stack

- Next.js e TypeScript para adesão, cartão digital, painel da equipe e endpoints.
- Supabase (PostgreSQL) para contas de clientes, cartões vinculados, equipe, promoções e livro-razão imutável de compras, resgates e ajustes.
- Apple Wallet (`passkit-generator` + web service de atualização + APNs) e Google Wallet API, ativados quando as contas, certificados e publicação estiverem prontos.
- O banco e a aplicação devem ser hospedados em regiões da UE na implantação.

## Rodar localmente

Requisitos: Node.js 20.9 ou mais recente e Docker em execução.

1. Copie `.env.example` para `.env` e substitua `SESSION_SECRET` por pelo menos 32 caracteres aleatórios. Defina também um `STAFF_EMAIL` e `STAFF_PASSWORD` locais.
2. Instale dependências com `npm install`.
3. Inicie o banco Supabase local com `npm run db:start`. Na primeira vez, as migrações de `supabase/migrations` são aplicadas. Para parar, use `npm run db:stop`.
4. Inicie com `npm run dev` e abra `http://localhost:3000`.
5. O cadastro e login do cliente ficam em `/join`; o painel da equipe fica em `/staff/login`.

A conta inicial da equipe é criada com `STAFF_EMAIL` e `STAFF_PASSWORD` no primeiro login da equipe. Para alterar a senha, atualize a conta na tabela `staff` com um hash scrypt novo ou crie um fluxo de gestão antes de produção.

Os testes rodam com `npm test` e usam um banco temporário no Supabase local, então rode `npm run db:start` antes. O GitHub Actions roda lint, testes e build a cada pull request.

### Banco de dados

O Supabase é usado só como banco PostgreSQL: o servidor Next.js conecta por `DATABASE_URL`, e os apps nunca falam direto com o Supabase. Login e sessões continuam no próprio app.

Toda mudança de schema é um novo arquivo em `supabase/migrations` (`npx supabase@3 migration new <nome>`). Não edite uma migração já aplicada. Para publicar, veja [docs/deploy-free-preview.md](docs/deploy-free-preview.md).

## Apple Wallet

É necessário um Pass Type ID, certificado de assinatura de passes, certificado WWDR e uma chave APNs `.p8` para autenticação por token. Configure `APPLE_PASS_TYPE_ID`, `APPLE_TEAM_ID`, `APPLE_ORGANIZATION_NAME`, `APPLE_SIGNER_CERT_PATH`, `APPLE_SIGNER_KEY_PATH`, `APPLE_WWDR_CERT_PATH`, `APPLE_APNS_KEY_PATH`, `APPLE_APNS_KEY_ID` e `APPLE_WEB_SERVICE_URL` como URL base HTTPS terminando em `/api/apple`. Gere os ícones locais com `npm run assets:passes`.

Os endpoints PassKit implementados suportam registro e remoção de dispositivo, lista de passes alterados, download de um passe atualizado e logs do dispositivo. O APNs envia o sinal de atualização; o aparelho então solicita a versão atualizada ao web service. Para produção, valide os certificados, o ambiente APNs e o domínio HTTPS no iPhone antes de abrir adesão ao público.

### PassEntry para Apple Wallet e Google Wallet

O backend pode emitir passes pelo PassEntry sem manter certificados Apple no projeto. Defina `PASSENTRY_API_KEY` e `PASSENTRY_TEMPLATE_ID`; para o template atual, o campo de selos é `stamp_field` (`PASSENTRY_FIELD_STAMPS`). O QR contém o identificador aleatório do cartão e alterações de saldo são sincronizadas com o passe. O link de instalação hospedado pelo PassEntry é usado nos botões Apple e Google Wallet. A chave fica apenas no servidor e nunca deve receber o prefixo `NEXT_PUBLIC_`.

Antes de emitir cartões a clientes, revise o template publicado **Roots loyalty** no painel PassEntry: ele ainda contém texto de recompensa para 6 selos e cores castanhas. Altere a regra para 10 cafés elegíveis = 1 café padrão grátis e aplique a paleta roxa, creme e branca da Roots. A configuração local já aponta para esse template; não emita passes até que o texto do template corresponda às regras do programa.

O PassEntry é um serviço externo. Confirme preço, retenção e região de processamento no plano contratado antes do piloto.

## Google Wallet

Configure um emissor Google Wallet aprovado para publicação, credenciais de service account e um URL HTTPS público de logo em `GOOGLE_WALLET_LOGO_URL`. Defina `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_WALLET_CLIENT_EMAIL`, `GOOGLE_WALLET_PRIVATE_KEY` (newlines podem ser escapados como `\\n`) e `GOOGLE_WALLET_ORIGIN`. O app cria a classe de fidelidade quando necessário e assina o link de salvamento no servidor. O emissor começa em modo de demonstração até Google aprovar a publicação.

## Regras e privacidade

- Cada cartão (`loyalty_programs`: coffee, bowl, sandwich) tem meta e recompensa próprias. Uma venda pode carimbar vários cartões de uma vez (1 a 20 itens no total); cada linha do livro-razão leva `program_id`.
- Selos além da meta passam para o próximo cartão. Um resgate remove a meta daquele cartão num evento separado, sem apagar compras anteriores.
- Papéis da equipe: `owner`, `manager`, `barista`, lidos do banco em cada requisição. Baristas só usam o Balcão; Visão geral, Clientes, promoções e correção de saldo exigem owner ou manager (403 na API, redirecionamento nas páginas).
- Configure `REWARD_UNIT_COST_EUR` com o custo direto de um café padrão para estimar o custo das recompensas no painel; sem esse dado, o app não estima margem ou lucro.
- Os selos não expiram durante este piloto. O cliente entra com e-mail e senha; o cartão e seu histórico ficam associados à conta.
- Ajustes são eventos compensatórios, exigem justificativa e não podem deixar saldo negativo.
- O código do QR é aleatório e só identifica o cartão; o QR não concede selos. Endpoints de registro e resgate exigem sessão da equipe, e a leitura do cartão pelo cliente exige autenticação e titularidade.
- O cadastro pede nome, sobrenome, e-mail e telefone; gênero é opcional. Senhas são armazenadas com scrypt. Os dados de contato servem para acesso à conta e vínculo do cartão; novidades e ofertas exigem escolha separada (`marketing_opt_in`, desmarcada por padrão). O cliente edita seus dados em `/account`, baixa tudo em JSON e pode apagar a conta com a senha: o cartão é fechado e o QR deixa de funcionar, mas as linhas do livro-razão ficam (sem dados pessoais) para manter os totais. Lembretes de proximidade são opt-in desmarcado por padrão; só cartões com consentimento registrado recebem coordenadas no passe quando `CAFE_LATITUDE` e `CAFE_LONGITUDE` forem configuradas. A entrega depende da Wallet e das definições do cliente.
- Login e cadastro têm limite de tentativas por conta e por endereço. Funcionários desativados perdem o acesso na próxima requisição.
- Compras, resgates e ajustes aceitam a mesma chave de idempotência ao repetir uma operação sem resposta; o saldo não conta duas vezes. A atualização da Wallet e o push acontecem depois da resposta, e a Wallet fica numa fila no banco até dar certo.
- Sessões de cliente e equipe usam cookies separados e iniciar sessão numa função invalida a sessão da outra função no mesmo navegador/aparelho.
- As contas e cartões novos têm relação 1:1. No primeiro cadastro neste app, um cartão anónimo antigo guardado no Keychain pode ser vinculado uma única vez se ainda não estiver associado a uma conta.
- O serviço nunca promete entrega de notificações de proximidade. Não configure coordenadas nem publique campanhas sem a autorização da biblioteca e revisão apropriada de privacidade.
- Para usar uma etiqueta NFC física apenas como atalho de adesão, grave nela a URL pública `/join`; ela não valida compras.

## Antes de produção

- Consulte [docs/deploy-free-preview.md](docs/deploy-free-preview.md) para a prévia gratuita com Render e Supabase. O Blueprint `render.yaml` prepara o serviço no Render; o projeto Supabase deve ser criado à parte, receber as migrações e ser conectado pela URI do pooler.

- Hospedar aplicação e Supabase na UE, usar TLS, backups e monitoramento; guardar chaves e certificados em secret manager, nunca no repositório.
- Trocar as credenciais da equipe, gerar um segredo de sessão forte, revisar permissões da conta inicial e confirmar recuperação de acesso.
- Fazer uma compra e resgate reais em cada Wallet e confirmar atualização do saldo, QR, APNs e logs no dispositivo físico.
- Confirmar com a cafeteria a lista de bebidas elegíveis, recompensa, tratamento de saldo acima de dez e regras finais de privacidade.
