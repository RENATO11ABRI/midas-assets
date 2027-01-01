# O que é preciso para publicar

Preparado pela Frente 01 a 1 Jan 2027, sobre a v55. **Nada disto está autorizado nem feito.** O Director autoriza cada passo.

## Estado de partida

| Parte | Hoje |
|---|---|
| Site publicado | `main`, `670fc18`, versão antiga |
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
