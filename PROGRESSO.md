# Progresso do guia

Atualizado em 30/12/2026. Sem spoilers: nomes sensíveis nunca entram aqui nem nos commits.

## Plano atual: guia só para consulta
Regras: uma etapa por vez, com testes e commit local. **Push só depois do ok do dono.** Manter visual, regras de spoiler e fontes, e os `id`.
No fim de cada etapa: `npx tsc --noEmit`, `npm run build`, `npm run teste`; testar em 320 e 390 px, no PC, sem internet e atualizando de versão antiga; atualizar este arquivo; dizer sem spoilers o que mudou e o que falta.

- [x] **1. Virar consulta.** Saíram marcações, contadores, barras e backup de progresso. Ficaram os totais do jogo. A primeira abertura pergunta o capítulo. Exportar e importar só para os marcadores do mapa. Dados antigos do navegador preservados.
  - [ ] PARADA: mostrar ao dono e esperar o ok. Depois publicar e fazer 2, 3 e 4 seguidas.
- [ ] **2. Fechar brechas de spoiler.** 329 itens com `capitulo: null`: preencher com fonte. Corrigir os que têm capítulo em `desde` e não em `capitulo` (ex.: `vei-bravado-devil-s-rope-gauntlet`). Marcação própria para o que só libera depois da história. Sem base: esconder atrás de "Mostrar itens sem capítulo confirmado", desligado por padrão. Validador reprova as contradições. Testar lista, busca, mapa, garagem e totais. Atenção: a dica no alto da Garagem é buscada sem passar pelo filtro de capítulo.
- [ ] **3. Achar mais rápido.**
  - [ ] Início com busca grande e atalhos: Antes de avançar (em página própria), Dá recompensa, Easter eggs, Carros, Armas, Colecionáveis, Dinheiro, Mapa.
  - [ ] Cartão mostra o que é, onde fica e o que se ganha (ou diz que não há recompensa conhecida). Aberto: passos numerados, o que levar, desde, até, foto com licença, mapa e fontes.
  - [ ] Filtros: tipo de recompensa (dinheiro, carro, arma, roupa, troféu, outros), categoria, região, capítulo, perdível, conta para 100%.
  - [ ] Busca em português e inglês, sem acento, com pequenos erros, sem revelar nome borrado.
  - [ ] "O que tem perto daqui" no mapa e "Outros itens perto" no item.
  - [ ] Link direto por item; se for de capítulo não alcançado, só um aviso neutro.
  - [ ] PC: lista e detalhes lado a lado, mapa com painel lateral.
  - [ ] Aviso "Guia salvo" sem cobrir o conteúdo.
- [ ] **4. Ferramentas.** Rotas de coleta por região e capítulo, em ordem, com a recompensa de cada parada, perdíveis primeiro, avisando que a linha é a ordem e não o caminho. Dinheiro por capítulo, com valores das fontes. Cheats: um cartão por código, busca, botões grandes em sequência, seletor PS5/Xbox, mantendo o aviso de troféus e salvamento.
  - [ ] PARADA: mostrar ao dono e esperar o ok. Depois publicar e fazer 5 e 6.
- [ ] **5. Coleções uma a uma.** Páginas por região ou conjunto, peça a peça: flamingos e cartas primeiro, depois WAiNK, relógios, revistas e acrobacias. Local só com fonte; sem local, "local ainda não confirmado" e link de mapa externo. Não copiar bases; a da gtadb.org não traz essas coleções. Listas leves no celular.
- [ ] **6. Qualidade dos dados.** Segunda fonte para os 96 não confirmados, começando pelos 27 perdíveis não confirmados ou divergentes. Refinar as 216 posições aproximadas. Completar recompensas e passos vagos; depois ampliar armas, veículos, roupas e easter eggs. Cobertura: quantos existem, quantos no guia, quantos com posição exata.
  - [ ] PARADA: pedir ok para a publicação final.

## Pronto antes deste plano
- [x] Repositório, GitHub Pages e publicação automática
- [x] Site: capítulo atual, trilha "antes de avançar", busca, filtros, offline
- [x] Validador de dados e teste em tela de celular (`npm run build`, `npm run teste`)
- [x] Capítulo 1: 36 itens
- [x] Requisitos dos 100%: 35 itens

## Etapa 2
- [x] Ok do dono do guia para seguir

## Falta, nesta ordem
- [x] Antes de avançar: capítulos 2 a 5
- [x] Troféus (55) e cheats (61)
- [x] Colecionáveis por região, com link para mapa interativo
- [x] Armas únicas e roupas
- [x] Veículos raros, grátis e escondidos
- [x] Dinheiro, cofres, tesouros e roubos
- [x] Atividades, missões secundárias, imóveis, garagens e lojas
- [x] Easter eggs
- [x] `CLAUDE.md` com as regras
- [x] Comando `/atualizar` criado; travas testadas (remoção, data, novidades, arquivos, spoilers)
- [x] Revisão de spoilers automática, nos 5 capítulos

- [x] Visual novo, mapa do jogo com 414 itens e 50 itens com foto do veículo real
- [x] Mapa com camadas, busca, 192 lojas e serviços, nomes, rota e marcadores próprios

## Ainda incompleto
- [ ] Lojas e serviços sem foto do jogo lançado (435 na fonte) ficaram de fora até alguém confirmar
- [ ] Posição no mapa dos itens sem local conhecido, e ponto exato dos 216 aproximados
- [ ] Segunda fonte para os itens "não confirmado"
- [ ] 91 assaltos comuns, um a um
- [ ] 80 desafios, 397 acrobacias e tabelas de basquete, um a um
- [ ] Pontos exatos de revistas e relógios
- [ ] Restante das cerca de 130 armas únicas e das versões especiais de veículos
- [ ] Lojas de roupa e de armas, uma a uma
- [ ] Cofres sem código fixo
- [ ] Trabalhos avulsos

## Notas de pesquisa
- Recusam leitura automática (não contornar): Push Square, Game8, Conquest Capped, Overgear, Sportskeeda. IGN não abre na ferramenta. Suporte da Rockstar não respondeu.
- Screen Rant e ShowGamer publicaram listas idênticas de 15 armas e 13 veículos do capítulo 1, no mesmo dia: não contam como duas fontes independentes. Achar outra antes de incluir.
- A versão 1.003.001 vem do GTA Playbook e do GTA Scoop. A página da Rockstar não abriu na ferramenta.
