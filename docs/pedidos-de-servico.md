# Pedidos de serviço

Uma pessoa escreve o pedido uma vez em `/pedir-orcamento`. A Montra aprova-o e envia-o por email aos negócios com dono dessa categoria, que respondem diretamente. É diferente do pedido de orçamento feito na página de um negócio, que segue só para esse.

## Estado

É um protótipo. O pedido fica no `sessionStorage` do browser: não é gravado nem enviado. `isServiceRequestPreviewEnabled` (`lib/service-request.ts`) esconde tudo em produção, incluindo o texto na página de planos e a entrada no sitemap.

`/pedir-orcamento/demonstracao` mostra a aprovação e os emails. É só para experimentar e deve sair no lançamento.

## Regras decididas

- No lançamento, todos os negócios com dono recebem ao mesmo tempo, em qualquer plano. Para mudar, ver `REQUEST_DELAY_HOURS` em `lib/service-request-routing.ts`.
- Os negócios não pagam por pedido nem por contacto.
- As categorias que aceitam pedidos e as palavras que as sugerem estão em `REQUEST_SERVICES`.

## O que falta para lançar

1. Tabela dos pedidos, com RLS, e a migração em produção. Precisa de autorização.
2. Rota que recebe o pedido, com limite de envios por pessoa.
3. Página de aprovação em `/admin` e envio dos emails, com registo em `transactional_email_deliveries`.
4. Política de privacidade e termos: dados do pedido, partilha com os negócios e prazo de conservação.
5. Retirar o aviso de versão de teste, a demonstração e a proteção de produção.
