/* ==========================================================================
   config.js — Ambientes do MIDAS OS
   Grupo Midas Angola

   PRODUCTION  — endereços oficiais (midas26.com). Liga à base de dados oficial.
   STAGING     — qualquer outro endereço (pré-visualizações privadas, testes), quando
                 a base de testes estiver configurada abaixo. NUNCA liga à base oficial.
   DEVELOPMENT — qualquer outro endereço sem base de testes configurada: funciona como
                 demonstração, só com dados fictícios deste navegador.

   A chave pública ("anon") pode estar no navegador: o acesso é protegido pelas regras
   da base de dados. NUNCA coloque aqui a chave "service_role".
   ========================================================================== */
(function (window) {
  var PRODUCAO = {
    supabaseUrl: "https://cfwntrkztoeiugbtcesh.supabase.co",
    supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNmd250cmt6dG9laXVnYnRjZXNoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA3NTUyNzEsImV4cCI6MjA5NjMzMTI3MX0.dQcnYz89Eie0qRO1ujaXke-RFC-ORAjiqhItlxZp9Aw"
  };
  // Base de testes independente «midas-staging»: só dados fictícios (supabase/staging/README.md).
  var TESTES = { url: "https://mlyzxxwkmemrmpnxyxkx.supabase.co", chave: "sb_publishable_9RbYfqZOqesUPJ5z6qxQYw_fKQ5Zb12" };
  var ENDERECOS_OFICIAIS = ["midas26.com", "www.midas26.com", "renato11abri.github.io"];

  var host = (window.location && window.location.hostname) || "";
  var oficial = ENDERECOS_OFICIAIS.indexOf(host) >= 0;
  var ambiente = oficial ? "production" : (TESTES.url ? "staging" : "development");
  window.MIDAS_CONFIG = {
    ambiente: ambiente,
    supabaseUrl: oficial ? PRODUCAO.supabaseUrl : TESTES.url,
    supabaseAnonKey: oficial ? PRODUCAO.supabaseAnonKey : TESTES.chave,
    demo: ambiente === "development",
    // ESCALA (opt-in): lista de estudantes paginada no servidor (requer supabase/escala.sql).
    escala: false
  };
})(window);
