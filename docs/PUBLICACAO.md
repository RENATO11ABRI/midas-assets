# O que é preciso para publicar

Preparado pela Frente 01 a 1 Jan 2027, sobre a v55. **Nada disto está autorizado nem feito.** O Director autoriza cada passo.

## Estado de partida

| Parte | Hoje |
|---|---|
| Site publicado | `main`, `670fc18`, versão antiga |
| Base oficial | 001 a 009 e preços corrigidos; 0 estudantes, 0 pagamentos |
| Funções do servidor na base oficial | `admin-users`, `verificar`, `qr`, `lead-submit`, de Junho de 2026. **Falta `midas-acesso`** |
| Junção do ramo central ao `main` | Sem conflitos (ensaiada sem gravar) |

## Antes

1. Autorização do Director para publicar.
2. Cópia externa do próprio dia, feita e reposta.
3. Migração 011 na base oficial. Sem ela, delegado, professor e coordenadores não sabem quem pode assistir, e a Secretaria lê documentos de outras unidades.
4. Instalar `midas-acesso` (cria e repõe a entrada do estudante) e actualizar `admin-users` e `verificar`. Sem isso, o portal do estudante não se activa.
5. Decidir a 010. Aplica-se só depois de publicada a v55, porque desliga o contador que o site antigo usa. A v55 funciona com e sem ela; depois de emitir recibos é mais difícil mudar a numeração. Parecer do contabilista primeiro.
6. Contas da equipa criadas uma a uma, com o perfil e a unidade certos. Hoje há uma só conta.

## Publicar

1. Passar o PR 70 a pronto e juntá-lo ao `main`. O Vercel publica em `midas26.com`; o GitHub Pages publica a cópia antiga do endereço.
2. Abrir `midas26.com`, confirmar a v55 e entrar com a conta da Direcção.
3. Com uma ficha fictícia, autorizada pelo Director: matrícula, pagamento, confirmação, recibo, leitura do QR, anulação e portal. No fim, retirar os dados de teste.

## Voltar atrás

- Site: repor no Vercel a publicação anterior. O código antigo funciona com as 006 a 009, menos a eliminação de recibos.
- Base: `supabase/migracoes/reverter`, pela ordem contrária, só enquanto não houver dados reais. Depois disso, repor a cópia externa.

## Por testar antes de dados reais

Telemóvel físico, Safari e Edge, impressora, e uma conversa aberta no WhatsApp verdadeiro. Os comprovativos enviados ainda não entram na cópia externa.
