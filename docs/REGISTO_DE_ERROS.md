# Registo de erros e bloqueios

Só erros de ambiente e de operação. As falhas do sistema estão em `qualidade/AUDITORIA_GERAL.md`. Actualizado: 1 Jan 2027, 13h45.

| N.º | Data | O que aconteceu | Estado |
|---|---|---|---|
| E-01 | 1 Jan 2027 | Não foi possível criar contas de teste na base: a criação directa de contas com privilégios foi bloqueada pelo controlo de segurança da ferramenta. Sem contas de teste não se faz o teste de persistência com sessões e perfis diferentes | Contornado: as contas fictícias existem na base de testes local (16 perfis). Na base oficial não se criam |
| E-02 | 1 Jan 2027 | A 5.ª alteração à base (`005_perfis_portal_financas.sql`) não foi aplicada: o pedido de confirmação do Supabase expirou duas vezes | Substituído: o conteúdo passou para as alterações 006 a 009, testadas em réplica. Por aplicar, com autorização do Director |
| E-03 | 1 Jan 2027 | Criação livre de contas ligada no Supabase («Allow new users to sign up») | Aberto. Não há ferramenta que mude esta definição; faz-se no painel do Supabase. A 005 reduz o dano (contas novas nascem desactivadas) |
| E-04 | 1 Jan 2027 | Nome e telefone de uma candidata num ficheiro de testes | Retirado da versão actual dos 46 ramos (6 tinham o ficheiro). Continua em 2 commits do histórico: ver `LIMPEZA_DO_HISTORICO.md` |
| E-05 | 1 Jan 2027 | Há duas cópias públicas do `main`: `midas26.com` (Vercel, domínio próprio — é a oficial, segundo o README) e `renato11abri.github.io/midas-assets` (GitHub Pages — redundante). As duas servem a mesma versão (v31). No Vercel, tudo o que não é o domínio próprio está protegido por login | Aberto. Desligar o GitHub Pages é uma acção do dono (Settings → Pages), depois de confirmar que nenhum recibo ou QR impresso aponta para `github.io` |
| E-06 | 1 Jan 2027 | Na demonstração, imprimir e descarregar não funcionam (limite do visualizador) | Contornado: usar a pré-visualização privada do Vercel |
| E-07 | 1 Jan 2027 | O ambiente de trabalho reiniciou a meio; nada se perdeu | Fechado |
| E-08 | 1 Jan 2027 | Não foi possível criar a base de testes `midas-staging`: o plano gratuito do Supabase só permite 2 projectos activos e já existem `escola-gestao` e `midas-crm` | Contornado: base de testes local com os componentes do Supabase. `midas-staging` na nuvem depende da pausa do `midas-crm` |
| E-09 | 1 Jan 2027 | A versão experimental estava ligada à base oficial | Fechado no ramo de integração: só os endereços oficiais ligam à base oficial; os outros endereços funcionam como demonstração até existir base de testes (`js/config.js`) |
