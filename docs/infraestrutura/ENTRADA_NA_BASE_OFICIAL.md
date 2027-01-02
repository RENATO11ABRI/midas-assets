# Entrada da próxima versão na base oficial

**Estado: por executar. Exige autorização expressa da Direcção.** Ficheiros do commit `57fc703` (PR 110). Se algum mudar, refazer as somas e o ensaio. Projecto: `escola-gestao` (`cfwntrkztoeiugbtcesh`).

## Antes de começar

- Passagem pela internet no `midas-staging` concluída pela Frente 02.
- Autorização para estes passos, para publicar o site e para usar o Chrome do Director (editor SQL do Supabase).
- Base com 0 estudantes e 0 pagamentos, e ninguém a trabalhar.

## Ordem

| # | Passo | Conferir antes de seguir | Reversão |
|---|---|---|---|
| 1 | Cópia externa (`midas-copias`), com reposição | Execução com sucesso; tabelas e linhas iguais | Não se aplica |
| 2 | `020_ler_so_o_que_mudou.sql` | Existe `mudancas_desde`; o site publicado continua a entrar | `reverter/020_reverter.sql`, só com um site que não a use (v59) |
| 3 | `022_despesas_caixa_fechado.sql` | Existem `guarda_despesa_caixa` e `guarda_indicacao_stock` | `reverter/022_reverter.sql` |
| 4 | Publicação dos ecrãs (Frente 01) | A versão nova abre e a Direcção entra | Repor a v59 no Vercel; antes, reverter a 021 se já tiver entrado |
| 5 | `021_pagamento_integral.sql`, logo a seguir ao passo 4 | Existem `confere_integral` e o gatilho `x_integral` | `reverter/021_reverter.sql` |
| 6 | `operacoes/2027-01-02_identidade_antes.sql`, guardar o resultado; depois `…_identidade_institucional.sql` | Seis valores certos; e-mail como estava | O comando guardado |
| 7 | Função `lead-submit` do PR 110, com `verify_jwt` desligado, como está hoje | Um pedido sem nome responde 400 e não grava nada | Publicar outra vez o código anterior (`git show dc86397:supabase/functions/lead-submit/index.ts`) |
| 8 | Conferência final da estrutura | Valores abaixo | Não se aplica |
| 9 | Cópia externa, com reposição | Como no passo 1 | Não se aplica |

**Se um passo falhar, parar.** A 021, a 022 e a identidade correm numa transacção: ou entra tudo, ou nada. A 020 não traz `begin`; o editor SQL tem de a correr inteira, num só envio.

**Regresso completo**, pela ordem inversa: 7, 6, 5, site v59, 3, 2. Ensaiado na réplica para a base (021, 022, 020 e identidade): estrutura e configuração iguais às de antes. Depois de haver pagamentos reais, a 021 pode reverter-se, mas os campos já gravados ficam.

Entre os passos 4 e 5 o site novo recusa pagamentos incompletos, mas um pedido directo à base ainda os aceita. A 021 não entra antes do site: com a v59, um pagamento sem forma passaria a ser recusado só no envio.

## Estrutura esperada no fim

Réplica com 001 a 022: **89 funções, 42 regras de acesso, 79 gatilhos, 51 índices**. A ordem 020, 021, 022 e a ordem 020, 022, 021 dão o mesmo resultado. Conferir também, antes e depois: 26 emolumentos e 31 cursos sem mudança de conteúdo, 0 estudantes, 0 pagamentos.

## Somas SHA-256

| Ficheiro | Soma |
|---|---|
| `020_ler_so_o_que_mudou.sql` | `263157069750a4a7efa9498ecd95c5d55b7bcdff3b24268e8c5f82111cea47df` |
| `021_pagamento_integral.sql` | `53d72446a44414d5ed965d7928f1e5566814171da84e73e55a28a7b1f45dbed6` |
| `022_despesas_caixa_fechado.sql` | `66b196657e2982d3bb18fc69e6f9014f45433bbe42c78ea2324b528ac3690427` |
| `2027-01-02_identidade_institucional.sql` | `aea32658c9bf910f3974182e9335531d3b4193ff43b05a4d17bf3262e843f123` |
| `reverter/020_reverter.sql` | `61a47a891d2cd8b90ad256783a3127548f76935d5e21a69d5bd4632fc36fef96` |
| `reverter/021_reverter.sql` | `03bbf187cf524460c4f229ec570256fbe591216437715e4e71af912469f8b24e` |
| `reverter/022_reverter.sql` | `3d7480c51cfafddc8d7f686532e22700556d7e0d2120c6d70cf4a39b1c41f3f6` |
| `functions/lead-submit/index.ts` | `560841ecd97a690060b3eee71331783723e22bc83206652c8f09480bc6b8cfaf` |
