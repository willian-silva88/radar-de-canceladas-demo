const Radar = (() => {
  const headers = {
    city: ["numero", "valor", "cancelamento"],
    a: ["numero", "valor"],
    b: ["numero", "valor", "situacao"],
  };

  function readCsv(text) {
    const rows = [];
    let row = [], field = "", mode = "start";
    const endField = () => {
      row.push(field.trim());
      field = "";
      mode = "start";
    };
    const endRow = () => {
      endField();
      if (row.some(Boolean)) rows.push(row);
      row = [];
    };
    for (const char of text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")) {
      if (mode === "quoted") {
        if (char === '"') mode = "closed";
        else field += char;
      } else if (mode === "closed" && char === '"') {
        field += '"';
        mode = "quoted";
      } else if (char === ";") {
        endField();
      } else if (char === "\n") {
        endRow();
      } else if (mode === "closed") {
        throw new Error("Caractere após aspas de fechamento.");
      } else if (char === '"') {
        if (mode !== "start") throw new Error("Aspas em posição inválida.");
        mode = "quoted";
      } else {
        field += char;
        mode = "plain";
      }
    }
    if (mode === "quoted") throw new Error("Campo com aspas não fechadas.");
    endRow();
    return rows;
  }

  function cents(value) {
    const amount = value.replace(/^R\$\s*/i, "");
    const match = /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(amount);
    if (!match) return NaN;
    return Number(match[1].replace(/\./g, "")) * 100 + Number((match[2] || "").padEnd(2, "0"));
  }

  function validDate(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      new Date(value).toJSON()?.slice(0, 10) === value;
  }

  function parse(text, source) {
    const required = headers[source];
    const [header, ...rows] = readCsv(text);
    if (header?.length !== required.length ||
        new Set(header).size !== header.length ||
        !required.every((key) => header.includes(key))) {
      throw new Error(`Cabeçalho esperado: ${required.join(";")}.`);
    }
    return rows.map((cells, i) => {
      const error = (reason) => new Error(`Registro ${i + 1}: ${reason}.`);
      if (cells.length !== header.length) throw error("quantidade de colunas incorreta");
      const data = Object.fromEntries(header.map((key, j) => [key, cells[j]]));
      const number = data.numero.replace(/\s+/g, "").toUpperCase().replace(/^0+(?=.)/, "");
      const amount = cents(data.valor);
      if (!/^[A-Z0-9][A-Z0-9-]{0,39}$/.test(number)) throw error("número inválido");
      if (!Number.isSafeInteger(amount)) throw error("valor inválido; use o formato brasileiro");
      if (source === "city" && !validDate(data.cancelamento)) throw error("data inválida; use AAAA-MM-DD");
      if (source === "b" && !data.situacao) throw error("situação vazia");
      return { number, amount, date: data.cancelamento, status: data.situacao?.toUpperCase() };
    });
  }

  const key = (row) => `${row.number}|${row.amount}`;
  function index(rows) {
    const counts = new Map();
    for (const row of rows) {
      const id = key(row);
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    return counts;
  }

  function reconcile({ city, a, b }) {
    const eligibleB = b.filter((row) => row.status === "CLASSIFICANDO");
    const byA = index(a);
    const byB = index(eligibleB);
    const byCity = index(city);
    const totals = { both: 0, a: 0, b: 0, none: 0 };
    const rows = city.map((row, id) => {
      const matchA = byA.get(key(row)) || 0;
      const matchB = byB.get(key(row)) || 0;
      const group = matchA ? (matchB ? "both" : "a") : (matchB ? "b" : "none");
      totals[group]++;
      return { ...row, id, group, matchA, matchB, cityCount: byCity.get(key(row)) };
    }).sort((x, y) => y.date.localeCompare(x.date) || x.id - y.id);
    return { rows, totals, eligibleB: eligibleB.length };
  }

  return { parse, reconcile };
})();

if (typeof module !== "undefined") module.exports = Radar;
