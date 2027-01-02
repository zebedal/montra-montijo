# Plano de marketing de uma montra

Modelo comum para cada montra fazer o seu plano, medi-lo todas as semanas e ajustá-lo. Este repositório é público: os números, as metas e os resultados de cada terra ficam num documento privado do projeto dela, nunca aqui.

## Criar o plano

1. Lê os números atuais da terra, só em leitura e agregados. Nunca uses os de outra montra.
2. Vê o que já está marcado (publicações, anúncios, convites, grupos), para não repetir tarefas.
3. Escreve um documento com: ponto de partida, metas a três meses, canais, regras de ajuste, calendário, quem decide o quê e registo semanal.
4. Mostra-o ao Sérgio. As metas são objetivos, não previsões.
5. Com o sim dele, agenda a revisão semanal no projeto dessa montra.

Se o site ainda não estiver aberto ao público, prepara só o plano. As publicações, os anúncios, os convites e a revisão semanal começam depois da abertura.

## O que medir

| Número | Onde |
| --- | --- |
| Negócios visíveis, geridos pelo dono e reclamados | Base de dados dessa montra |
| Subscrições pagas | Base de dados e Stripe |
| Visitas e contactos nas páginas dos negócios | `business_events` |
| Visitas ao site e de onde vêm | Vercel |
| Pesquisas, cliques e posições no Google | Search Console |
| Alcance e interações das publicações | Facebook e Instagram da montra |
| Gasto e custo por visita dos anúncios | Meta, só as campanhas dessa terra |

Um negócio é gerido pelo dono quando o `user_id` é diferente de `ADMIN_USER_ID`.

## Regras de ajuste

São valores de partida. Cada terra pode mudá-los no seu plano.

| Canal | Sinal | O que muda |
| --- | --- | --- |
| Convites | 3 ou mais páginas reclamadas, uma semana depois do último envio | Prepara-se a lista seguinte |
| Convites | Nenhuma reclamada nesse prazo | Para-se e muda-se o texto ou a forma de contacto, sem repetir destinatários |
| Anúncios | Custo por visita acima do dobro do habitual, depois dos primeiros 3 dias | Nova imagem ou primeira frase na campanha seguinte |
| Anúncios | 50 visitas e nenhum negócio novo | Revê-se a página de criação antes de gastar mais |
| Anúncios | Pelo menos 1 negócio novo | Propõe-se repetir, 2 a 3 semanas depois |
| Redes sociais | Um tema com o dobro das interações dos outros, após 6 publicações | Mais desse tema no lote seguinte |
| Google | Página com 100 aparições e menos de 1 clique, em 28 dias | Novo título e descrição |
| Google | Pesquisa entre a 8.ª e a 20.ª posição | Reforça-se essa página primeiro |
| Pedidos de serviço, se estiverem abertos | Um pedido sem resposta | Deixa de se promover essa categoria |
| Planos pagos | Dono com 30 visitas num mês ou um contacto | Sugere-se o Destaque, com os números dele |

Com poucas dezenas de visitas por dia, a revisão é semanal. Se os dados forem poucos, diz que são indicativos e não mudes nada.

## Limites

- **Sem perguntar:** ler números, mudar prioridades e datas no plano, preparar rascunhos e travar uma publicação ou um anúncio com um erro grave.
- **Só com o sim do Sérgio para essa terra:** gastar dinheiro, publicar textos ou imagens, enviar emails ou convites e mudar preços ou ofertas. Um sim dado noutra montra não conta.

## Revisão semanal

À segunda-feira de manhã, numa hora diferente da das outras montras:

1. Lê o plano e as alterações que o Sérgio lá tenha feito.
2. Lê os números da semana anterior e aplica as regras.
3. Acrescenta uma linha ao registo semanal.
4. Envia um resumo até 80 palavras, com uma decisão no máximo.

## Conectores

O Windsor.ai lê o Search Console e o Metricool lê as redes sociais. Os planos gratuitos são curtos: o Windsor.ai fica com uma fonte e uma conta ao fim de 30 dias, e o Metricool só aceita uma marca. Uma só conta gratuita não chega para várias montras. Sem eles, lê os dados no Search Console e no Meta Business Suite pelo Chrome do Sérgio. Não contrates planos pagos sem o sim dele.
