# Pedidos de serviço

Uma pessoa escreve o pedido uma vez em `/fazer-pedido`. O pedido segue por email para todos os negócios desse serviço com dono, que respondem diretamente. É diferente do pedido de orçamento feito na página de um negócio, que segue só para esse.

## Estado

Os pedidos já são gravados na base de dados, mas nenhum negócio é avisado: os emails ainda não são enviados. Fora do site público ficam com `is_test`, nunca aparecem em produção e deixam de abrir ao fim de 7 dias. `isServiceRequestPreviewEnabled` (`lib/service-request.ts`) esconde tudo em produção, incluindo o texto na página de planos e a entrada no sitemap.

`/fazer-pedido/demonstracao` mostra os emails. É só para experimentar e deve sair no lançamento.

## Regras decididas

- Basta escolher o serviço. A descrição é facultativa, menos em "Outro serviço". As opções rápidas de cada serviço estão em `lib/service-request-details.ts`.
- Ninguém lê nem aprova pedidos. Se o texto tiver um link, um contacto, publicidade ou um assunto de saúde, o formulário explica logo o que retirar e não avança (`getTextErrors`, em `lib/service-request-filter.ts`). O Sérgio decidiu isto em 31/12/2026.
- Não há conta para quem pede. Acompanha por um link privado e, se não deixou email, pode pedi-lo no ecrã final. O Sérgio decidiu isto em 31/12/2026: rever se houver pessoas a fazer vários pedidos.
- Os donos veem todos os pedidos em "Pedidos recebidos" (`/area-cliente/pedidos-orcamento`), junto com os orçamentos da ficha.
- O pedido segue para todos os negócios do serviço com dono, sem limite. Antes de enviar, a pessoa vê quantos são e pode abrir a lista e tirar algum.
- A pessoa escolhe entre "Podem ligar-me já" (`call`) e "Quero ver primeiro quem está interessado" (`choose`). No segundo caso, o email é obrigatório e o telefone só aparece aos negócios que escolher (`canSeePhone`).
- Quem deixou email recebe a confirmação, a primeira resposta, o aviso das 24 horas sem resposta e, dois dias depois, a pergunta se já resolveu. As respostas seguintes aparecem só na página do pedido.
- Um serviço aceita pedidos a partir de 1 negócio com dono (`MIN_BUSINESSES_TO_OPEN`). Sem nenhum, mostra os telefones. "Dono" é quem reclamou ou criou a página.
- Todos recebem ao mesmo tempo, em qualquer plano. Para mudar, ver `REQUEST_DELAY_HOURS` em `lib/service-request-routing.ts`.
- Os negócios não pagam por pedido nem por contacto.
- Os tipos de serviço, as categorias que os recebem e as palavras que os sugerem estão em `REQUEST_SERVICES`. Os primeiros 8 aparecem logo; os outros ficam em "Ver todos".
- "Outro serviço" e os tipos sem categoria no site (`categories: []`) não têm quem os receba, por isso ficam fechados.
- Ninguém acompanha pedidos à mão. Se ao fim de 24 horas nenhum negócio marcar "Vou contactar", a página do pedido mostra outros contactos e, se houver email, sai um aviso sozinho.
- O pedido aparece sempre como uma ficha (`RequestCard`). O percurso Enviado, Visto, Respondido e Resolvido só aparece a quem pediu. O número e a data entram quando os pedidos forem gravados.
- A fotografia é reduzida no browser, o que também apaga o local onde foi tirada.
- A saúde fica fora do formulário, para não recolher dados de saúde: quem escreve sobre isso é enviado para `/setores/saude`.
- O telefone é obrigatório. O email é facultativo no modo `call`, serve só para os avisos, e não é mostrado aos negócios.
- O email ao negócio não leva o telefone. Conta como visto quando o negócio carrega em "Ver contacto" na página do pedido, nunca pela abertura do link: há programas de email que abrem links sozinhos.
- A pessoa vê a quantos negócios seguiu, quantos viram e só o nome de quem marcou "Vou contactar" (`lib/service-request-tracking.ts`). Pode fechar o pedido, o que esconde o contacto.

Na versão de teste, um serviço sem donos pode receber pedidos com os negócios criados pela Montra, que aparecem na conta de administração. Quem faz o pedido recebe também um link para o abrir como o primeiro negócio.

## O que falta para lançar

1. Envio dos emails, com registo em `transactional_email_deliveries`. As tarefas da Vercel neste plano só correm uma vez por dia: para o aviso das 24 horas e o dos dois dias, agendar os emails no Resend quando o pedido segue e cancelá-los se um negócio responder (só o das 24 horas) ou a pessoa fechar o pedido (os dois).
2. Em "Outros contactos", deixar de fora os negócios a quem o pedido já seguiu.
3. Na homepage e nas categorias, mostrar o botão só quando houver um serviço aberto.
4. Criar as categorias em falta (`categories: []`), para esses negócios se poderem registar. Precisa de autorização.
5. Política de privacidade e termos: dados do pedido, partilha com os negócios e prazo de conservação.
6. Retirar o aviso de versão de teste, a demonstração e a proteção de produção.

## Segurança

O Sérgio pediu as regras mais apertadas (31/12/2026). Nenhuma pode ficar de fora no lançamento.

Os ficheiros são `lib/service-request-access.ts` (códigos e validação), `lib/service-request-api.ts` (proteção das rotas), `lib/queries/service-requests.ts` (único sítio que lê e escreve os pedidos) e `tests/service-request-access.test.ts`.

- **Base de dados fechada.** RLS ligado, sem políticas nem permissões para `anon` e `authenticated`. Só o servidor lê e escreve, com `admin.ts`, depois de validar quem pede.
- **Validação repetida no servidor.** Os mesmos esquemas Zod e `getTextErrors`, com tamanho máximo do pedido e campos desconhecidos recusados. O servidor decide quem recebe: do browser só aceita os negócios a retirar.
- **Links impossíveis de adivinhar.** Um código aleatório de 32 bytes para quem pede e outro para cada negócio. A base de dados guarda só o `sha256`. Um código de negócio não abre o lado de quem pediu, nem o contrário. Um código errado ou fora de prazo recebe sempre o mesmo 404.
- **O código nunca sai do browser no endereço.** Vai depois do `#`, por isso não aparece em registos do servidor nem noutros sites. As rotas recebem-no no corpo de um `POST`: abrir um link nunca altera nada. Nos emails, manter o `#`.
- **Telefone protegido.** Só sai do servidor quando `canSeePhone` o permite. O email nunca é enviado ao negócio. Um pedido fechado não devolve nada.
- **Área de cliente.** Cada leitura e resposta confirma que o negócio pertence à conta com sessão iniciada.
- **Limites de envio.** 5 por hora e 15 por dia da mesma ligação (guardada em `hash`), 5 por dia do mesmo telefone ou email e 200 por dia no total. Estão em `create_service_request`, com um bloqueio para não falharem com envios simultâneos. Há também um campo escondido para robôs. Se houver abuso, juntar um teste contra robôs.
- **Só pedidos do próprio site.** `isSameOrigin` confirma o `Origin` em todas as rotas.
- **Fotografias.** Só JPEG confirmado pelo conteúdo, com tamanho máximo, guardado na base de dados e entregue só a quem pode ver o pedido.
- **Dados guardados o mínimo.** `/api/cron/purge-service-requests` apaga tudo 60 dias depois do pedido (7 nos de teste) ou 30 depois de fechado. Só corre em produção. Os erros registam só o código, nunca os dados.
- **Textos.** Escapados nos emails, sem links e sem caracteres invisíveis.
