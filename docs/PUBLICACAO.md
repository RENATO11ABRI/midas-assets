# O que é preciso para publicar

**v59 publicada a 2 Jan 2027, às 10h22**, com autorização do Director às 10h20 e luz verde da Frente 02. Junção `65d68ec` no `main` (PR 107), Vercel `dpl_5fxGwgV4hwMeEQaBiQ3KbRbYsksD`. Corrige 36 das 38 falhas de `qualidade/FICHAS_V59.md`; a N-85 continua aberta.

- Cópia externa antes: 10h22, 20 tabelas e 244 linhas, reposta igual. Cópia depois: 10h52, 21 tabelas e 277 linhas, reposta igual.
- Ficheiros servidos iguais aos do repositório; entrada e portal abrem sem erros; `docs`, `supabase` e `test` não acessíveis.
- Base oficial: 015 e 016 cerca das 10h25; 017, 018 e 019 às 10h51 e 10h52. A 017 parou à primeira, porque a confirmação do Supabase expirou; entre as 10h22 e as 10h51 o site não gravava turmas nem mudava nomes, sem ninguém a trabalhar. Estrutura conferida com a da réplica; 31 cursos e 26 emolumentos iguais aos de antes; 0 estudantes e 0 pagamentos.
- Por confirmar: guardar turmas, importar e mudar nomes, no site publicado, com a conta verdadeira da Direcção.
- Regresso: repor a v58, Vercel `dpl_6WPxYCexveT7igPqHh1qqBYeNEcU`, revertendo antes 019, 018, 017, 016 e 015, só enquanto não houver dados reais.

**v58 publicada a 2 Jan 2027, às 03h46**, com autorização do Director a 1 Jan, 17h51, confirmada às 18h04. Junção `8eefcdc` no `main` (PR 90), Vercel `dpl_6WPxYCexveT7igPqHh1qqBYeNEcU`. Corrige a N-42 a N-44; a base de dados não muda. Cópia externa às 03h45, reposta igual: 20 tabelas, 244 linhas. Conferido: 33 ficheiros servidos iguais ao repositório, entrada e portal abrem sem erros, `docs`, `supabase` e `test` não acessíveis. Por confirmar com a conta verdadeira da Direcção. Regresso: repor a v57, Vercel `dpl_6tYZJAe9Nw4tPaDQg5tfkQEtBpQ9`, sem mexer na base. **Continua com as falhas graves que só a v59 corrige: sem estudantes reais.**

**v57 publicada a 1 Jan 2027, às 17h24**, com autorização do Director às 17h17 e luz verde da Frente 02. Junção `0709f08` no `main` (PR 85), Vercel `dpl_6tYZJAe9Nw4tPaDQg5tfkQEtBpQ9`. Corrige a N-33 a N-41. Conferido: ficheiros servidos iguais ao repositório, entrada e portal sem erros, `docs` e `supabase` não acessíveis. Entrada com a conta verdadeira da Direcção confirmada às 17h36. Regresso: repor a v55, Vercel `dpl_E84FhCHu2CsfGnG62gYav41jX3Eq`, revertendo primeiro a 013 (aplicada às 17h27), porque a v55 mostra botões que ela recusa.

## v55
**Publicada a 1 Jan 2027, às 16h39**, com autorização do Director às 16h36. Junção `9a91482` no `main` (PR 70), sem a 010.

| Verificação | Resultado |
|---|---|
| Cópia externa antes de publicar | 16h38, 19 tabelas e 202 linhas, reposta igual |
| Ficheiros servidos em `midas26.com` | 40 de 40 iguais aos do repositório |
| Entrada e portal | Abrem, ligam à base oficial, sem erros |
| Passagem da v31 para a v55 no mesmo navegador | Ensaiada; a cache antiga é retirada |
| `docs`, `supabase` e `test` | Não são servidos (404) |
| Entrada com a conta da Direcção | Por fazer pelo Director |

**A 010 entrou na base oficial às 16h51**, por decisão do Director às 16h48; cópias externas às 16h50 e às 16h54, repostas iguais. Estudantes e pagamentos reais continuam a esperar por ordem dele.

Regresso: publicação `dpl_BWNST3NqEhtnPJFYRSckKcEe1UXn` no Vercel (`670fc18`).

O que segue é o plano tal como foi preparado, para memória e para o passo da 010.

## Estado de partida

| Parte | Hoje |
|---|---|
| Site publicado antes | `main`, `670fc18`, v31 |
| Base oficial | 001 a 009, 011 e preços corrigidos; 0 estudantes, 0 pagamentos |
| Funções do servidor na base oficial | `midas-acesso`, `admin-users` e `verificar` da v55, desde 1 Jan 2027, 16h26; `qr` e `lead-submit` sem mudanças |
| Junção do ramo central ao `main` | Sem conflitos (ensaiada sem gravar) |

## Antes

1. Autorização do Director para publicar.
2. Cópia externa do próprio dia, feita e reposta.
3. Migração 011: feito a 1 Jan 2027, 16h26. Compatível com o site publicado.
4. `midas-acesso`, `admin-users` e `verificar`: feito a 1 Jan 2027, 16h26.
5. Parecer do contabilista sobre a numeração e autorização da 010. **A v55 e a 010 entram juntas:** antes dos ecrãs novos, a 010 estraga a numeração do site antigo; depois deles, enquanto faltar, não há número em declarações, estágios, talões, matrículas e fechos.
6. Contas da equipa criadas uma a uma, com o perfil e a unidade certos. Hoje há uma só conta.

## Publicar

1. Passar o PR 70 a pronto e juntá-lo ao `main`. O Vercel publica em `midas26.com`; o GitHub Pages publica a cópia antiga do endereço.
2. Aplicar logo a 010 e confirmar por leitura. Até lá ninguém trabalha no sistema.
3. Abrir `midas26.com`, confirmar a v55 e entrar com a conta da Direcção.
4. Com uma ficha fictícia, autorizada pelo Director: matrícula, pagamento, confirmação, recibo, leitura do QR, anulação e portal. No fim, retirar os dados de teste.

## Voltar atrás

- Site: repor no Vercel a publicação anterior. O código antigo funciona com as 006 a 009 e a 011, menos a eliminação de recibos; **reverter primeiro a 010**.
- Base: `supabase/migracoes/reverter`, pela ordem contrária, só enquanto não houver dados reais. Depois disso, repor a cópia externa.

## Por testar antes de dados reais

Telemóvel físico, Safari e Edge, impressora, e uma conversa aberta no WhatsApp verdadeiro. Os comprovativos enviados ainda não entram na cópia externa.

## Limite diário do Vercel

O plano gratuito aceita 100 publicações em 24 horas, e cada envio para um ramo com pré-visualização conta uma. A 1 Jan 2027, às 17h48, o limite foi atingido; o Vercel voltou a aceitar a 2 Jan, às 03h41.

- Antes de juntar ao `main`, confirmar que o ramo central publicou a pré-visualização do último envio. Se não publicou, esperar.
- Os ramos `fase6/*` e `claude/project-thread-*` deixam de criar pré-visualizações (`vercel.json`), a partir do momento em que recebem este ficheiro.
- No ramo central, juntar várias alterações num só envio.
