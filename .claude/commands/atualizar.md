---
description: Pesquisa o que mudou no jogo desde a última checagem e atualiza o guia, sem spoilers
---
Atualize o guia seguindo o `CLAUDE.md`. Não refaça o guia inteiro. Ele é só para consulta: cada item diz o que é, onde fica, como pegar e o que se ganha, sem nada de marcar ou contar progresso.

1. **Preparar.** Confira que `git status` está limpo; se não estiver, pare e explique ao dono. Rode `git pull --ff-only`. Se houver commits locais ainda não publicados (`git log origin/main..`), pare e avise: o push desta atualização publicaria tudo junto. Leia `ultimaChecagem` e `versaoJogo` em `data/meta.json`.
2. **Pesquisar só o que mudou desde essa data:** patches, DLCs, descobertas e correções. Comece pelas notas da Rockstar e pelos sites de `data/fontes.json`. Procure também uma segunda fonte para itens `nao-confirmado` ou `divergente` que as novidades toquem.
3. **Alterar só `/data`:**
   - itens novos ou corrigidos, com local, passo a passo e recompensa sempre que houver fonte (sem recompensa conhecida, deixe `null`), com `verificadoEm` de hoje só no que foi mesmo verificado;
   - `premios` e `levar` de todo item novo, e `capitulo` com a fonte em `capituloBase`;
   - `dinheiro.json` e `cheats.json`, se um patch mudou valores ou códigos;
   - `novidades.json`: uma entrada curta por mudança. Preencha `capitulo` se ela só puder aparecer a partir dele;
   - `meta.json`: `ultimaChecagem` de hoje, mesmo sem novidades, e a versão do jogo, se mudou;
   - `lugares.json`, só com lugar que passe nas regras do `CLAUDE.md`;
   - `mapa.json`, se o item novo tiver posição conhecida; foto nova só se o arquivo já existir no projeto;
   - `categorias.json`, `fontes.json`, `marcos.json` e `termos-sensiveis.json`, se preciso.
4. **Validar.** Rode `npm run conferir`, `npm run build` e depois `npm run teste`. Se algo falhar, corrija os dados. Se a falha for do site, pare e avise. Se `conferir` acusar remoção acima de 5%, pare e peça uma aprovação só para isso; `--remocao-aprovada` só depois do sim.
5. **Resumir e esperar.** Mostre, sem spoilers: período pesquisado, quantos itens novos, corrigidos e removidos, o que ficou não confirmado, resultado dos testes e o que não deu para verificar. Conteúdo de capítulo que o dono não informou ter alcançado entra só como contagem. Termine perguntando se pode publicar. **Não faça commit nem push antes do ok.** Vale também quando só a data mudou.
6. **Publicar, depois do ok.** `git add data`, commit sem spoilers, `git push`. Confira com `gh run list --limit 1` se a publicação terminou e passe o link.

Se o dono disser não, pergunte o que mudar. Só descarte as alterações se ele pedir.
