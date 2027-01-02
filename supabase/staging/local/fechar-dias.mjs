// Fecha, como a Direcção o faria, os dias de caixa que outros ensaios deixaram abertos. Com um dia por fechar, o sistema recusa matrículas e pagamentos
// da unidade, e um ensaio que não conte com isso falha por culpa sua. `d`: página aberta com a conta da Direcção.
export async function fecharDias(d) {
  await d.reload(); await d.waitForSelector("#app:not([hidden])", { timeout: 45000 }); await d.waitForTimeout(1500);
  const r = await d.evaluate(async () => { let n = 0; const espera = async () => { for (let k = 0; k < 100 && MidasSync.pendentes(); k++) await new Promise((r) => setTimeout(r, 100)); };
    for (; n < 400; n++) { const a = MidasData.caixaPorFechar(); if (!a) return { n };
      try { for (const x of MidasData.pagamentos().filter((x) => String(x.data).slice(0, 10) === a.dia && (x.unidade || "") === a.unidade && x.confirmado === false && !x.anulado)) await MidasData.confirmarPagamento(x.id); await espera();
        const r = MidasData.resumoCaixa(a.dia, "", a.unidade || "Todas"); await MidasData.gravarFecho({ data: a.dia, unidade: a.unidade || "Todas", funcionario: "Todos", totais: r.totais, totalGeral: r.totalGeral, numRecibos: r.recibos.length, recibos: [], estado: "Fechado" }); await espera();
      } catch (e) { return { n, erro: e.message, dia: a }; } } return { n, erro: "ainda há dias por fechar" }; });
  if (r.erro) throw new Error("fecharDias: " + JSON.stringify(r)); return r.n;
}
