# Pedidos de serviço

Uma pessoa escreve o pedido uma vez em `/pedir-orcamento`. A Montra aprova-o e envia-o por email aos negócios que a pessoa escolheu, que respondem diretamente. É diferente do pedido de orçamento feito na página de um negócio, que segue só para esse.

## Estado

É um protótipo. O pedido fica no `sessionStorage` do browser: não é gravado nem enviado. `isServiceRequestPreviewEnabled` (`lib/service-request.ts`) esconde tudo em produção, incluindo o texto na página de planos e a entrada no sitemap.

`/pedir-orcamento/demonstracao` mostra a aprovação e os emails. É só para experimentar e deve sair no lançamento.

## Regras decididas

- Cada pedido segue para 4 negócios com dono no máximo (`MAX_REQUEST_RECIPIENTS`). A pessoa vê quem são e pode tirar ou trocar. Aparecem primeiro os da mesma zona.
- Um serviço só aceita pedidos com 3 ou mais negócios com dono (`MIN_BUSINESSES_TO_OPEN`). Abaixo disso, mostra os telefones. "Dono" é quem reclamou ou criou a página.
- Os escolhidos recebem ao mesmo tempo, em qualquer plano. Para mudar, ver `REQUEST_DELAY_HOURS` em `lib/service-request-routing.ts`.
- Os negócios não pagam por pedido nem por contacto.
- Os tipos de serviço, as categorias que os recebem e as palavras que os sugerem estão em `REQUEST_SERVICES`. Os primeiros 8 aparecem logo; os outros ficam em "Ver todos".
- "Outro serviço" e os tipos sem categoria no site (`categories: []`) não têm quem os receba, por isso ficam fechados.
- Ninguém acompanha pedidos à mão. Se ao fim de 24 horas nenhum negócio marcar "Vou contactar", a página do pedido mostra outros contactos e, se houver email, sai um aviso sozinho.
- A fotografia é reduzida no browser, o que também apaga o local onde foi tirada.
- A saúde fica fora do formulário, para não recolher dados de saúde: quem escreve sobre isso é enviado para `/setores/saude`.
- O telefone é obrigatório. O email é facultativo, serve só para a confirmação e o seguimento, e não é mostrado aos negócios.
- O email ao negócio não leva o telefone. Conta como visto quando o negócio carrega em "Ver contacto" na página do pedido, nunca pela abertura do link: há programas de email que abrem links sozinhos.
- A pessoa vê a quantos negócios seguiu, quantos viram e só o nome de quem marcou "Vou contactar" (`lib/service-request-tracking.ts`). Pode fechar o pedido, o que esconde o contacto.

Na versão de teste, os serviços fechados deixam continuar com negócios inventados. `/pedir-orcamento/acompanhar` e `/pedir-orcamento/negocio` usam negócios inventados. No lançamento, cada link leva um código aleatório próprio, sem conta e fora do Google.

## O que falta para lançar

1. Tabelas dos pedidos e dos negócios que os recebem (códigos dos links, visto, resposta, fechado), com RLS, e a migração em produção. Precisa de autorização.
2. Rota que recebe o pedido, com limite de envios por pessoa.
3. Página de aprovação em `/admin` e envio dos emails, com registo em `transactional_email_deliveries`. As tarefas da Vercel neste plano só correm uma vez por dia: para o aviso das 24 horas, agendar o email no Resend quando o pedido é aprovado e cancelá-lo se um negócio responder ou a pessoa fechar o pedido.
4. Guardar as fotografias num espaço privado e apagá-las com o pedido. Pôr primeiro na lista quem recebeu menos pedidos. Em "Outros contactos", deixar de fora os negócios a quem o pedido já seguiu.
5. Na homepage e nas categorias, mostrar o botão só quando houver um serviço aberto.
6. Criar as categorias em falta (`categories: []`), para esses negócios se poderem registar. Precisa de autorização.
7. Política de privacidade e termos: dados do pedido, partilha com os negócios e prazo de conservação.
8. Retirar o aviso de versão de teste, a demonstração e a proteção de produção.
