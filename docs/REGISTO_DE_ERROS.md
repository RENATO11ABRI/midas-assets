# Registo de erros e bloqueios

| N.º | Data | O que aconteceu | Estado |
|---|---|---|---|
| E-01 | 1 Jan 2027 | Não foi possível criar contas de teste na base: a criação directa de contas com privilégios foi bloqueada pelo controlo de segurança da ferramenta. Sem contas de teste não se faz o teste de persistência com sessões e perfis diferentes | Aberto. Via segura: o Director cria as contas de teste em Configurações → Utilizadores, ou autoriza expressamente a criação |
| E-02 | 1 Jan 2027 | A 5.ª alteração à base (`005_perfis_portal_financas.sql`) não foi aplicada: o pedido de confirmação do Supabase expirou duas vezes | Aberto. Repetir quando o Director disser que está disponível |
| E-03 | 1 Jan 2027 | Criação livre de contas ligada no Supabase («Allow new users to sign up») | Aberto. Não há ferramenta que mude esta definição; faz-se no painel do Supabase. A 005 reduz o dano (contas novas nascem desactivadas) |
| E-04 | 1 Jan 2027 | Nome e telefone de uma candidata num ficheiro de testes | Retirado da versão actual dos 46 ramos (6 tinham o ficheiro). Continua em 2 commits do histórico: ver `LIMPEZA_DO_HISTORICO.md` |
| E-05 | 1 Jan 2027 | O Vercel publica automaticamente todos os ramos. O `main` tem uma segunda cópia pública no Vercel; os outros ramos ficam em pré-visualizações protegidas por login | Informação. Decidir se a cópia pública do Vercel se mantém |
| E-06 | 1 Jan 2027 | Na demonstração, imprimir e descarregar não funcionam (limite do visualizador) | Contornado: usar a pré-visualização privada do Vercel |
| E-07 | 1 Jan 2027 | O ambiente de trabalho reiniciou a meio; nada se perdeu | Fechado |
