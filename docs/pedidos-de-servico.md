# Pedidos de serviço

Uma pessoa escreve o pedido uma vez em `/fazer-pedido`. A Montra aprova-o e envia-o por email a todos os negócios desse serviço com dono, que respondem diretamente. É diferente do pedido de orçamento feito na página de um negócio, que segue só para esse.

## Estado

É um protótipo. O pedido fica no `sessionStorage` do browser: não é gravado nem enviado. `isServiceRequestPreviewEnabled` (`lib/service-request.ts`) esconde tudo em produção, incluindo o texto na página de planos e a entrada no sitemap.

`/fazer-pedido/demonstracao` mostra a aprovação e os emails. É só para experimentar e deve sair no lançamento.

## Regras decididas

- O pedido segue para todos os negócios do serviço com dono, sem limite. Antes de enviar, a pessoa vê quantos são e pode abrir a lista e tirar algum.
- A pessoa escolhe entre "Podem ligar-me já" (`call`) e "Quero ver primeiro quem está interessado" (`choose`). No segundo caso, o email é obrigatório e o telefone só aparece aos negócios que escolher (`canSeePhone`).
- No modo `choose`, a pessoa recebe um email só com o primeiro interessado. Os seguintes aparecem na página do pedido.
- Um serviço só aceita pedidos com 3 ou mais negócios com dono (`MIN_BUSINESSES_TO_OPEN`). Abaixo disso, mostra os telefones. "Dono" é quem reclamou ou criou a página.
- Todos recebem ao mesmo tempo, em qualquer plano. Para mudar, ver `REQUEST_DELAY_HOURS` em `lib/service-request-routing.ts`.
- Os negócios não pagam por pedido nem por contacto.
- Os tipos de serviço, as categorias que os recebem e as palavras que os sugerem estão em `REQUEST_SERVICES`. Os primeiros 8 aparecem logo; os outros ficam em "Ver todos".
- "Outro serviço" e os tipos sem categoria no site (`categories: []`) não têm quem os receba, por isso ficam fechados.
- Ninguém acompanha pedidos à mão. Se ao fim de 24 horas nenhum negócio marcar "Vou contactar", a página do pedido mostra outros contactos e, se houver email, sai um aviso sozinho.
- A fotografia é reduzida no browser, o que também apaga o local onde foi tirada.
- A saúde fica fora do formulário, para não recolher dados de saúde: quem escreve sobre isso é enviado para `/setores/saude`.
- O telefone é obrigatório. O email é facultativo no modo `call`, serve só para os avisos, e não é mostrado aos negócios.
- O email ao negócio não leva o telefone. Conta como visto quando o negócio carrega em "Ver contacto" na página do pedido, nunca pela abertura do link: há programas de email que abrem links sozinhos.
- A pessoa vê a quantos negócios seguiu, quantos viram e só o nome de quem marcou "Vou contactar" (`lib/service-request-tracking.ts`). Pode fechar o pedido, o que esconde o contacto.

Na versão de teste, os serviços fechados deixam continuar com negócios inventados. `/fazer-pedido/acompanhar` e `/fazer-pedido/negocio` usam negócios inventados e estão ligadas: a resposta dada numa aparece na outra. No lançamento, cada link leva um código aleatório próprio, sem conta e fora do Google.

## Por decidir

`/fazer-pedido` tem dois topos para comparar: `?topo=a` (verde) e `?topo=b` (fotografia). Depois da escolha, apagar o outro em `RequestHero.tsx`, o `HeroSwitch.tsx` e o parâmetro `topo`.

## O que falta para lançar

1. Tabelas dos pedidos e dos negócios que os recebem (códigos dos links, visto, resposta, mensagem, escolhido, fechado), com RLS, e a migração em produção. Precisa de autorização.
2. Rota que recebe o pedido, com limite de envios por pessoa.
3. Página de aprovação em `/admin` e envio dos emails, com registo em `transactional_email_deliveries`. As tarefas da Vercel neste plano só correm uma vez por dia: para o aviso das 24 horas, agendar o email no Resend quando o pedido é aprovado e cancelá-lo se um negócio responder ou a pessoa fechar o pedido.
4. Guardar as fotografias num espaço privado e apagá-las com o pedido. Em "Outros contactos", deixar de fora os negócios a quem o pedido já seguiu.
5. Na homepage e nas categorias, mostrar o botão só quando houver um serviço aberto.
6. Criar as categorias em falta (`categories: []`), para esses negócios se poderem registar. Precisa de autorização.
7. Política de privacidade e termos: dados do pedido, partilha com os negócios e prazo de conservação.
8. Retirar o aviso de versão de teste, a demonstração e a proteção de produção.
