# Perto de mim

`/perto-de-mim` mostra num mapa os negócios mais perto da pessoa e, por baixo, a lista por distância. A pessoa pode escolher um setor e várias categorias, ou pesquisar. Usa o mesmo mapa das páginas dos negócios (Leaflet e OpenStreetMap) e as coordenadas obtidas quando o negócio é criado.

## Estado

Está em teste. `isNearbyMapEnabled` (`lib/feature-flags.ts`) esconde a página e os botões em produção. Para ligar no site público, põe `NEARBY_MAP_ENABLED` a `true` na Vercel e volta a publicar.

## Regras

- A ordem é só a distância, em linha reta. O plano pago mostra a etiqueta, mas não passa à frente.
- A localização é pedida ao abrir a página. O botão redondo no mapa volta a pedi-la.
- A localização fica na memória da página. Não é guardada nem enviada à Montra.
- O pin azul é o ponto de partida e pode ser arrastado, com ou sem localização.
- A pesquisa (`searchNearby`) corre no browser, só nos negócios do mapa: nome, categoria e sinónimos, especialidades e rua. Usa a descrição só se não encontrar mais nada.
- Sem localização, ou a mais de 10 km de todos os negócios, as distâncias contam a partir do centro do Montijo.
- Os serviços ao domicílio (`AT_HOME_CATEGORIES` em `lib/nearby.ts`) ficam de fora: a morada pode ser a casa do dono.
- Um negócio sem coordenadas não aparece. Sem horário preenchido, não se diz se está aberto.

## O que falta para lançar

1. Explicar o uso da localização e o OpenStreetMap na política de privacidade.
2. Retirar o `noindex` da página e juntá-la ao sitemap.
3. Localizar no mapa os negócios com morada e sem coordenadas.
4. Se o tráfego crescer, trocar o servidor público do OpenStreetMap, que é só para uso ligeiro, por um serviço com plano gratuito.
