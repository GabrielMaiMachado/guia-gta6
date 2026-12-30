# Progresso do guia

Atualizado em 30/12/2026. Sem spoilers: nomes sensíveis nunca entram aqui nem nos commits.

## Plano atual: guia só para consulta
Regras: uma etapa por vez, com testes e commit local. **Push só depois do ok do dono.** Manter visual, regras de spoiler e fontes, e os `id`.
No fim de cada etapa: `npx tsc --noEmit`, `npm run build`, `npm run teste`; testar em 320 e 390 px, no PC, sem internet e atualizando de versão antiga; atualizar este arquivo; dizer sem spoilers o que mudou e o que falta.

- [x] **1. Virar consulta.** Saíram marcações, contadores, barras e backup de progresso. Ficaram os totais do jogo. A primeira abertura pergunta o capítulo. Exportar e importar só para os marcadores do mapa. Dados antigos do navegador preservados.
  - [x] Ok do dono e publicação em 30/12.
- [x] **2. Fechar brechas de spoiler.** 325 dos 329 itens sem capítulo agora têm, com a fonte em `capituloBase`. Faltam 4, escondidos atrás de "Mostrar itens sem capítulo confirmado". Capítulo 6 = só depois da história. O validador reprova contradições entre `desde` e `capitulo`.
  - Quando as fontes divergem sobre a abertura (gangues Kolt, Guardia e parte da San4San; Farm Fix), vale o capítulo mais tarde.
- [x] **3. Achar tudo mais rápido.** Início com busca e atalhos; "Antes de avançar" em `#/avancar`; cartão com o que é, onde fica e recompensa; link direto `#/item/<id>` com aviso neutro para o que está escondido; filtro de recompensa (campo `premios`) e "Precisa de" (campo `levar`); busca PT/EN com erros de digitação (`src/lib/busca.ts`); "perto" no item e no mapa; duas colunas no PC; recado não cobre o conteúdo.
- [x] **4. Ferramentas.** Rotas de coleta (`#/rotas`, `src/lib/coleta.ts`), dinheiro por capítulo (`#/dinheiro`, `data/dinheiro.json`) e cheats (`#/cheats`, 61 códigos).
  - Falta segunda fonte para a maioria dos valores de dinheiro: só bancos pequenos, financeiras e caixas-fortes estão confirmados.
  - As rotas usam só itens com posição exata; os outros aparecem em uma lista à parte.
  - [ ] PARADA: mostrar ao dono e esperar o ok. Depois publicar as etapas 2 a 4 e fazer 5 e 6.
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
