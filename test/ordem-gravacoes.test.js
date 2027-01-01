/* Duas gravações da mesma linha chegam à base pela ordem em que foram feitas.
   Corre com: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert");

const caixa = {}, ouvintes = {}, base = {}, pedidos = [];
global.window = { addEventListener: function (n, f) { ouvintes[n] = f; }, Auth: {}, MIDAS_CONFIG: { supabaseUrl: "https://teste.invalid", supabaseAnonKey: "teste" } };
global.localStorage = global.window.localStorage = { getItem: function (k) { return k in caixa ? caixa[k] : null; }, setItem: function (k, v) { caixa[k] = String(v); }, removeItem: function (k) { delete caixa[k]; } };
global.document = { addEventListener: function () {}, getElementById: function () { return null; }, visibilityState: "visible" };
Object.defineProperty(global, "navigator", { value: { onLine: true }, configurable: true });
// Base fictícia: cada pedido só é aplicado quando o teste chama responder().
global.window.supabase = { createClient: function () {
  return { auth: { onAuthStateChange: function () {} }, from: function (t) {
    return { upsert: function (linha) { const foto = JSON.stringify(linha.dados); return new Promise(function (ok) {
      pedidos.push({ id: linha.id, responder: function (erro) { if (!erro) base[t + linha.id] = JSON.parse(foto); ok(erro ? { error: { message: erro }, status: 503 } : { error: null }); } });
    }); } };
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
  assert.strictEqual(JSON.parse(caixa.midas_outbox_v1)[0].obj.nota, 2);
});
