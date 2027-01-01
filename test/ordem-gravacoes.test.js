/* Duas gravações da mesma linha chegam à base pela ordem em que foram feitas.
   Corre com: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert");

const caixa = {}, ouvintes = {}, base = {}, pedidos = [];
let versao = 1;
global.window = { addEventListener: function (n, f) { ouvintes[n] = f; }, Auth: {}, MIDAS_CONFIG: { supabaseUrl: "https://teste.invalid", supabaseAnonKey: "teste" } };
global.localStorage = global.window.localStorage = { getItem: function (k) { return k in caixa ? caixa[k] : null; }, setItem: function (k, v) { caixa[k] = String(v); }, removeItem: function (k) { delete caixa[k]; } };
global.document = { addEventListener: function () {}, getElementById: function () { return null; }, visibilityState: "visible" };
Object.defineProperty(global, "navigator", { value: { onLine: true }, configurable: true });
// Base fictícia: cada pedido só é aplicado quando o teste chama responder().
global.window.supabase = { createClient: function () {
  function pedir(t, id, foto) { return new Promise(function (ok) {
    pedidos.push({ id: id, responder: function (erro) { if (!erro) { base[t + id] = JSON.parse(foto); versao++; } ok(erro ? { error: { message: erro }, status: 503 } : { error: null, data: [{ dados: JSON.parse(foto) }] }); } });
  }); }
  return { auth: { onAuthStateChange: function () {} }, from: function (t) {
    return {
      upsert: function (linha) { return pedir(t, linha.id, JSON.stringify(linha.dados)); },
      select: function () { return { eq: function (c, id) { return { maybeSingle: function () { const d = base[t + id]; return Promise.resolve({ error: null, data: d ? { dados: JSON.parse(JSON.stringify(d)), atualizado_em: "v" + versao } : null }); } }; } }; },
      update: function (linha) { const foto = JSON.stringify(linha.dados); let id, vista; const q = { eq: function (c, v) { if (c === "id") id = v; else vista = v; return q; }, select: function () {
        return vista !== "v" + versao ? Promise.resolve({ error: null, data: [] }) : pedir(t, id, foto); } }; return q; }
    };
  } };
} };
const relogio = global.setInterval; global.setInterval = function () { const t = relogio.apply(null, arguments); t.unref(); return t; };
require("../js/data.js"); require("../js/utils.js"); require("../js/supabase-data.js");
const D = global.window.MidasData;
const esperar = function () { return new Promise(function (r) { setTimeout(r, 5); }); };

test("a segunda gravação da mesma linha espera pela primeira; outra linha não espera", async function () {
  const a = D.saveLead({ nome: "A", nota: 1 }); D.saveLead(Object.assign({}, a, { nota: 2 }));
  const b = D.saveLead({ nome: "B" });
  assert.deepStrictEqual(pedidos.map(function (p) { return p.id; }), [a.id, b.id]);
  pedidos.shift().responder(); pedidos.shift().responder(); await esperar();
  assert.strictEqual(pedidos.length, 1); pedidos.shift().responder(); await esperar();
  assert.strictEqual(base["leads" + a.id].nota, 2);
});

test("se a primeira falhar, a segunda vai atrás dela na fila e fica a mais recente", async function () {
  const a = D.saveLead({ nome: "C", nota: 1 }), foto = Object.assign({}, a, { nota: 2 });
  D.saveLead(foto); pedidos.shift().responder("sem resposta"); await esperar();
  for (let i = 0; i < 4 && pedidos.length; i++) { pedidos.shift().responder(); await esperar(); }
  assert.strictEqual(base["leads" + a.id].nota, 2); assert.strictEqual(caixa.midas_outbox_v1, "[]");
});

test("página fechada com uma gravação à espera: fica guardada para a próxima abertura", function () {
  const a = D.saveLead({ nome: "D", nota: 1 }); D.saveLead(Object.assign({}, a, { nota: 2 }));
  ouvintes.pagehide();
  // As duas, pela ordem em que foram feitas: a segunda nunca segue sem a primeira.
  const l = Object.keys(caixa).filter(function (k) { return /^midas_curso:/.test(k); }).sort().map(function (k) { return JSON.parse(caixa[k]); }).filter(function (o) { return (o.id || o.obj.id) === a.id; });
  assert.deepStrictEqual(l.map(function (o) { return [o.kind, o.obj.nota]; }), [["upsert", 1], ["fusao", 2]]);
});

test("o que outra pessoa mudou na mesma linha fica; o que não mexi não volta atrás", async function () {
  pedidos.length = 0;
  const a = D.saveLead({ nome: "E", curso: "Farmácia", historico: [{ tipo: "Criação" }] }); pedidos.pop().responder(); await esperar();
  base["leads" + a.id].curso = "Enfermagem"; base["leads" + a.id].historico.unshift({ tipo: "Outra pessoa" }); versao++;
  const meu = Object.assign({}, a, { nome: "Eva", historico: [{ tipo: "Eu" }].concat(a.historico) });
  D.saveLead(meu); await esperar(); pedidos.pop().responder(); await esperar();
  const d = base["leads" + a.id];
  assert.deepStrictEqual([d.nome, d.curso, d.historico.map(function (x) { return x.tipo; })], ["Eva", "Enfermagem", ["Eu", "Outra pessoa", "Criação"]]);
  assert.strictEqual(meu.curso, "Enfermagem");   // e o ecrã fica igual à base
  D.saveLead(meu); await esperar(); assert.strictEqual(pedidos.length, 0);   // sem mudanças não há gravação
});

test("o que já seguiu e ainda não teve resposta fica escrito no navegador até ela chegar", async function () {
  // Os ensaios de cima deixam pedidos sem resposta: conta-se só o desta gravação.
  const meu = function (id) { return Object.keys(caixa).filter(function (k) { return /^midas_curso:/.test(k) && JSON.parse(caixa[k]).obj.id === id; }); };
  const antes = global.window.MidasSync.pendentes(), a = D.saveLead({ nome: "F", nota: 1 });
  assert.strictEqual(meu(a.id).length, 1); assert.strictEqual(global.window.MidasSync.pendentes(), antes + 1);
  pedidos.pop().responder(); await esperar();
  assert.strictEqual(meu(a.id).length, 0); assert.strictEqual(global.window.MidasSync.pendentes(), antes); assert.strictEqual(base["leads" + a.id].nota, 1);
});
