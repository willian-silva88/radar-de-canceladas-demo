const test = require("node:test");
const assert = require("node:assert/strict");
const { parse, reconcile } = require("./motor.js");
const amostra = require("./amostra.js");

test("a amostra exercita os quatro grupos, com escopo próprio no sistema B", () => {
  const result = reconcile(Object.fromEntries(Object.entries(amostra).map(([key, text]) => [key, parse(text, key)])));
  assert.equal(result.rows.length, 16);
  assert.equal(result.eligibleB, 10);
  assert.deepEqual(result.totals, { both: 8, a: 3, b: 1, none: 4 });
  const groupFor = (id) => result.rows.find((row) => row.number === id).group;
  assert.equal(groupFor("DEMO-003"), "a");
  assert.equal(groupFor("DEMO-005"), "b");
  assert.equal(groupFor("DEMO-013"), "none");
  assert.equal(groupFor("DEMO-014"), "none");
});

test("normaliza número e moeda sem arredondar nem criar chave para valor ausente", () => {
  const city = parse("numero;valor;cancelamento\n00 demo-01;R$ 1.234,50;2026-02-02", "city");
  const a = parse("numero;valor\nDEMO-01;1234,5\nDEMO-02;1234,50", "a");
  const b = parse("numero;valor;situacao\nDEMO-01;1234,51;CLASSIFICANDO\nDEMO-03;1234,50;CLASSIFICANDO", "b");
  assert.equal(city[0].amount, 123450);
  assert.equal(city[0].number, "DEMO-01");
  assert.equal(reconcile({ city, a, b }).rows[0].group, "a");
  for (const value of ["", "=", "-1", "1,234", "1.00", "2.5,00", "900719925474099,99"]) {
    assert.throws(() => parse(`numero;valor\nDEMO-01;${value}`, "a"), /valor inválido/);
  }
});

test("aceita cabeçalho reordenado, UTF-8 BOM, CRLF e aspas", () => {
  const b = parse('\uFEFFsituacao;numero;valor\r\n" classificando ";DEMO-01;"24,00"\r\n"OUTRA; COM ""ASPAS""";DEMO-02;20,00\r\n', "b");
  assert.equal(b[0].status, "CLASSIFICANDO");
  assert.equal(b[1].status, 'OUTRA; COM "ASPAS"');
  assert.equal(reconcile({ city: [], a: [], b }).eligibleB, 1);
});

test("sinaliza chaves repetidas sem multiplicar resultados", () => {
  const city = parse("numero;valor;cancelamento\nDEMO-01;0;2026-11-01\nDEMO-01;0;2026-11-02", "city");
  const a = parse("numero;valor\nDEMO-01;0\nDEMO-01;0", "a");
  const b = parse("numero;valor;situacao\nDEMO-01;0;ENCERRADA", "b");
  const result = reconcile({ city, a, b });
  assert.equal(result.rows.length, 2);
  assert.deepEqual(result.totals, { both: 0, a: 2, b: 0, none: 0 });
  assert.equal(result.rows[0].cityCount, 2);
  assert.equal(result.rows[0].matchA, 2);
  assert.equal(result.rows[0].matchB, 0);
  assert.equal(result.rows[0].date, "2026-11-02");
});

test("valida cabeçalhos, quantidade de campos, datas e números", () => {
  assert.throws(() => parse("numero;numero\nA;1", "a"), /Cabeçalho/);
  assert.throws(() => parse("numero;valor\nA;1;2", "a"), /quantidade/);
  assert.throws(() => parse("numero;valor\n<img>;1", "a"), /número inválido/);
  assert.throws(() => parse('numero;valor\nDEMO-01;"1', "a"), /aspas/);
  assert.throws(() => parse("numero;valor;cancelamento\nDEMO-01;1;2026-02-29", "city"), /data inválida/);
  assert.throws(() => parse("numero;valor;situacao\nDEMO-01;1;", "b"), /situação vazia/);
  assert.deepEqual(parse("numero;valor\n", "a"), []);
});
