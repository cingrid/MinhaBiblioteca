// Minha Biblioteca — procura livros (edições) em várias bases e junta as respostas.
// Regra principal: um ISBN é uma edição. Capa, editora e tradução só são misturadas
// entre fontes quando o ISBN é o mesmo; nunca pelo título.
const LOJAS = [
  // Livrarias brasileiras com catálogo público (API de busca da VTEX). A Livraria da Vila recusa servidores (403).
  { nome: "Martins Fontes Paulista", base: "https://www.martinsfontespaulista.com.br", invertido: true, marcas: true }, // "CARSON, ANNE"
  { nome: "Livraria Unesp", base: "https://www.livrariaunesp.com.br", marcas: true },
  { nome: "Livrarias Curitiba", base: "https://www.livrariascuritiba.com.br" },
];
const UA = "MinhaBiblioteca/1.0 (app pessoal de leitura)";
const LIMITE_MS = 6000;

export const norm = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function isIsbn(c) {
  if (!/^97[89]\d{10}$/.test(String(c || ""))) return false;
  let t = 0;
  for (let i = 0; i < 12; i++) t += +c[i] * (i % 2 ? 3 : 1);
  return (10 - (t % 10)) % 10 === +c[12];
}
const soIsbn = (v) => { const c = String(v || "").replace(/\D/g, ""); return isIsbn(c) ? c : ""; };
const https = (u) => { const s = String(u || "").replace(/^http:/, "https:"); return /^https:\/\/[^\s"'<>]+$/.test(s) ? s : ""; };
const num = (v) => { const n = parseInt(v, 10); return n > 0 && n < 20000 ? n : 0; };
const ano = (v) => (/\b(1[5-9]\d\d|20\d\d)\b/.exec(String(v || "")) || [""])[0];

/* ---------- limpeza de texto ---------- */
const MIUDAS = new Set("a o as os e de da do das dos em no na nos nas um uma para por com ao aos à às the of and in".split(" "));
export function caixa(s) {
  s = String(s || "").replace(/\s+/g, " ").trim();
  if (s !== s.toUpperCase() || !/\p{L}{2}/u.test(s)) return s; // só mexe no que vem TODO EM MAIÚSCULAS
  let i = 0;
  return s.toLowerCase().replace(/\p{L}+/gu, (w, pos, todo) => {
    const inicio = i++ === 0 || /[:.(]\s*$/.test(todo.slice(0, pos));
    if (/^(ii|iii|iv|vi{1,3}|ix|xi{1,3}|xiv|xv|xvi{1,3}|xix|xxi?)$/.test(w)) return w.toUpperCase();
    return !inicio && MIUDAS.has(w) ? w : w[0].toUpperCase() + w.slice(1);
  });
}
export function titulo(s) {
  s = String(s || "").trim();
  s = s.replace(/^(.+), (OS?|AS?|UMA?|LA|EL|LOS|LAS|THE)$/, "$2 $1"); // "METODO ALBERTINE, O"
  s = s.replace(/\s*[(:–-]\s*(?:pr[êe]mio\s+|vencedora?\s+do\s+(?:pr[êe]mio\s+)?)?nobel\b[^)]*\)?\s*$/i, ""); // propaganda da loja
  s = s.replace(/\s+[-–|]\s+(?:nova\s+)?(?:tradu[çc][ãa]o|edi[çc][ãa]o de luxo|edi[çc][ãa]o supreme|brochura|capa dura|luxo|cl[áa]ssicos?\s+da\s+literatura)\b.*$/i, ""); // idem
  return caixa(s).slice(0, 200);
}
const pessoa = (s, invertido) => {
  s = String(s || "").trim();
  const p = s.split(/\s*,\s*/);
  return caixa(invertido && p.length === 2 && p[1] ? (p[0] === p[1] ? p[0] : p[1] + " " + p[0]) : s);
};
const pessoas = (v, invertido) => {
  const L = (Array.isArray(v) ? v : [v]).flatMap((x) => String(x || "").split(/\s*[;/|]\s*/)).filter(Boolean).map((x) => pessoa(x, invertido));
  return [...new Set(L)].slice(0, 4).join(", ").slice(0, 160);
};

async function json(url) {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(LIMITE_MS) });
  if (r.status === 404 || r.status === 400) return null; // a BrasilAPI responde 400 para ISBN que não conhece
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

/* ---------- fontes: cada uma devolve uma lista de edições no mesmo formato ---------- */
export function deLoja(j, loja) {
  return (Array.isArray(j) ? j : []).flatMap((p) => {
    const c = (...ks) => { for (const k of ks) { const v = [].concat(p[k] ?? [])[0]; if (v) return p[k]; } return ""; };
    const u = (...ks) => [].concat(c(...ks))[0] || "";
    return (p.items || []).map((it) => {
      const img = ((it.images || [])[0] || {}).imageUrl || "";
      return {
        isbn: soIsbn(it.ean) || soIsbn(u("ISBN", "EAN13", "Código de barras")) || soIsbn((/97[89]\d{10}/.exec(p.productReference || "") || [""])[0]),
        ti: titulo(p.productName),
        au: pessoas(c("Autor", "Autores"), loja.invertido),
        trad: pessoas(c("Tradutor", "Tradutores", "Tradução"), loja.invertido),
        editora: caixa(u("Editora") || p.brand),
        ano: ano(u("Ano de Edição", "Ano da edição", "Ano da Edição", "Ano de Publicação", "Número da edição")),
        pags: num(u("Número de Páginas", "Número de páginas", "Páginas")),
        lingua: /portugu/i.test(u("Idioma")) ? "pt" : norm(u("Idioma")),
        capa: https(img.replace(/(\/arquivos\/ids\/\d+)(?=\/)/, "$1-400-auto")), // largura de 400 px
      };
    });
  }).filter((x) => x.isbn && x.ti); // sem ISBN não é livro (as lojas vendem outras coisas)
}
export function deGoogle(j) {
  return ((j && j.items) || []).map(({ volumeInfo: v = {} }) => {
    const id = (v.industryIdentifiers || []).find((x) => x.type === "ISBN_13") || {}, im = v.imageLinks || {};
    return {
      isbn: soIsbn(id.identifier), ti: titulo(v.title + (v.subtitle ? ": " + v.subtitle : "")), au: pessoas(v.authors || []), trad: "",
      editora: caixa(v.publisher), ano: ano(v.publishedDate), pags: num(v.pageCount), lingua: String(v.language || "").slice(0, 2),
      capa: https(String(im.thumbnail || im.smallThumbnail || "").replace("&edge=curl", "")),
    };
  }).filter((x) => x.ti && x.ti !== "undefined");
}
export function deOpenLibrary(j) {
  return ((j && j.docs) || []).map((d) => {
    const e = ((d.editions || {}).docs || [])[0] || {}; // a edição que combina com a busca, não a obra
    return {
      isbn: (e.isbn || []).map(soIsbn).find(Boolean) || "", ti: titulo(e.title || d.title), au: pessoas((d.author_name || []).slice(0, 3)), trad: "",
      editora: caixa([].concat(e.publisher || [])[0]), ano: ano([].concat(e.publish_date || [])[0]), pags: 0,
      lingua: (e.language || []).includes("por") ? "pt" : String((e.language || [])[0] || ""),
      capa: +e.cover_i > 0 ? `https://covers.openlibrary.org/b/id/${+e.cover_i}-L.jpg?default=false` : "",
    };
  }).filter((x) => x.ti);
}
export function deBrasilApi(j) {
  if (!j || !j.title) return [];
  return [{
    isbn: soIsbn(j.isbn), ti: titulo(j.title + (j.subtitle ? ": " + j.subtitle : "")), au: pessoas(j.authors || [], true), trad: "",
    editora: caixa(j.publisher), ano: ano(j.year), pags: num(j.page_count), lingua: "", capa: https(j.cover_url),
  }];
}
export function deOlIsbn(j, isbn) {
  const v = j && j["ISBN:" + isbn];
  if (!v) return [];
  return [{
    isbn, ti: titulo(v.title + (v.subtitle ? ": " + v.subtitle : "")), au: pessoas((v.authors || []).map((a) => a.name)), trad: "",
    editora: caixa(((v.publishers || [])[0] || {}).name), ano: ano(v.publish_date), pags: num(v.number_of_pages), lingua: "", capa: https((v.cover || {}).large || (v.cover || {}).medium),
  }];
}
const google = (q, extra = "") => {
  const k = process.env.GOOGLE_BOOKS_KEY; // opcional; sem chave a cota é dividida com o mundo todo
  return json(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=20&printType=books&country=BR${extra}${k ? "&key=" + encodeURIComponent(k) : ""}`).then(deGoogle);
};

/* ---------- juntar ---------- */
const CAMPOS = ["ti", "au", "trad", "editora", "ano", "pags", "lingua", "capa"];
function completa(a, b) { for (const k of CAMPOS) if (!a[k] && b[k]) a[k] = b[k]; return a; }
const saida = (x) => ({
  isbn: x.isbn || "", ti: x.ti, au: x.au || "", trad: x.trad || "", capa: x.capa || "", pags: x.pags || 0,
  br: /^97[89](85|65)/.test(x.isbn || ""), pt: x.lingua === "pt",
  ed: [[x.editora, x.ano].filter(Boolean).join(", "), x.trad && "trad. " + x.trad].filter(Boolean).join(" · ").slice(0, 200),
});
async function consulta(fontes) {
  const falhas = [];
  const partes = await Promise.all(fontes.map(([nome, p]) => p.catch((e) => { falhas.push(nome); console.warn("livros:", nome, e && e.message); return []; })));
  return { partes, falhas };
}

/* Uma edição, pelo ISBN. Só aceita respostas do próprio ISBN. */
export async function porIsbn(isbn) {
  let livro = null;
  const falhas = [];
  const soma = (r) => { falhas.push(...r.falhas); for (const x of r.partes.flat()) if (x.isbn === isbn) livro = livro ? completa(livro, x) : { ...x }; };
  soma(await consulta([
    ...LOJAS.map((l) => [l.nome, json(`${l.base}/api/catalog_system/pub/products/search?fq=alternateIds_Ean:${isbn}`).then((j) => deLoja(j, l))]),
    ["BrasilAPI", json("https://brasilapi.com.br/api/isbn/v1/" + isbn).then(deBrasilApi)],
  ]));
  if (!livro || !livro.capa || !livro.au) soma(await consulta([
    ["Google Books", google("isbn:" + isbn)],
    ["Open Library", json(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`).then((j) => deOlIsbn(j, isbn))],
  ]));
  const serias = falhas.filter((f) => f !== "Google Books"); // sem chave, o Google recusa quase sempre
  return { livro: livro && saida(livro), falhas, conferido: !serias.length, semResposta: !livro && serias.length > 0 };
}

/* Várias edições, por título, autoria, editora ou tradução. */
export function ordena(lista, q) {
  const nq = norm(q), palavras = nq.split(/[^a-z0-9]+/).filter((w) => w.length > 1 || /\d/.test(w));
  const porId = new Map();
  lista.forEach((x, i) => {
    const k = x.isbn || "s|" + norm([x.ti, x.au.split(",")[0], x.editora].join("|"));
    if (porId.has(k)) completa(porId.get(k), x); else porId.set(k, { ...x, ord: i });
  });
  let L = [...porId.values()];
  const comIsbn = new Set(L.filter((x) => x.isbn).map((x) => norm(x.ti + "|" + x.au)));
  L = L.filter((x) => x.isbn || (!comIsbn.has(norm(x.ti + "|" + x.au)) && (x.capa || x.editora || !comIsbn.size)));
  for (const x of L) {
    const t = norm(x.ti), a = norm(x.au), tudo = [t, a, norm(x.trad), norm(x.editora)].join(" ");
    const tem = palavras.filter((w) => tudo.includes(w)).length;
    x.tem = tem;
    x.todas = tem === palavras.length;
    const sobra = t.split(/[^a-z0-9]+/).filter((w) => w && !MIUDAS.has(w) && !palavras.includes(w)).length; // título sem nada além do que foi buscado
    x.sc = (tem / (palavras.length || 1)) * 60
      + (t === nq || t.split(":")[0].trim() === nq ? 30 : t.startsWith(nq) ? 20 : palavras.every((w) => a.includes(w)) ? 20 : 0)
      + (sobra ? 0 : 15)
      + (/^97[89](85|65)/.test(x.isbn) ? 30 : x.lingua === "pt" ? 15 : 0)
      + (x.capa ? 8 : 0) + (x.isbn ? 4 : 0) - x.ord * 0.05;
  }
  const boas = L.filter((x) => x.todas);
  return (boas.length ? boas : L.filter((x) => x.tem >= Math.max(1, palavras.length / 2))).sort((x, y) => y.sc - x.sc).slice(0, 40).map((x) => ({ ...saida(x), exato: x.todas }));
}
const naLoja = (l, termo) => json(`${l.base}/api/catalog_system/pub/products/search/${encodeURIComponent(termo)}?_from=0&_to=39`).then((j) => deLoja(j, l));
/* Busca pelo nome da editora: a loja tem uma página por marca (ex.: /boitempo-editorial?map=b) */
const naMarca = (l, limpo) => {
  const s = norm(limpo).replace(/[^a-z0-9]+/g, "-").replace(/^editora-|-(editora|editorial)$/g, "");
  return Promise.all([s, s + "-editorial", s + "-editora", "editora-" + s].map((m) => json(`${l.base}/api/catalog_system/pub/products/search/${m}?map=b&_from=0&_to=29`).then((j) => deLoja(j, l)).catch(() => []))).then((r) => r.flat());
};
export async function porTexto(q) {
  const limpo = q.replace(/[^\p{L}\p{N}]+/gu, " ").trim(), e = encodeURIComponent(limpo);
  const { partes, falhas } = await consulta([
    ...LOJAS.map((l) => [l.nome, naLoja(l, limpo)]),
    ...(limpo.split(" ").length <= 3 ? LOJAS.filter((l) => l.marcas).map((l) => [l.nome, naMarca(l, limpo)]) : []),
    ["Google Books", google(q, "&langRestrict=pt")],
    ["Google Books", google(q)],
    ["Open Library", json(`https://openlibrary.org/search.json?q=${e}&lang=pt&limit=20&fields=title,author_name,editions,editions.title,editions.isbn,editions.cover_i,editions.publisher,editions.publish_date,editions.language`).then(deOpenLibrary)],
  ]);
  let itens = ordena(partes.flat(), q);
  /* Título + autora + editora na mesma busca: a loja exige todas as palavras no mesmo campo.
     Se veio vazio, busca por partes menores; a ordenação põe em cima quem combina com mais palavras. */
  const p = limpo.split(" ").filter((w) => w.length > 2 && !MIUDAS.has(norm(w)));
  if (!itens.some((x) => x.br) && p.length > 1) {
    const termos = [...new Set([p.slice(0, -1).join(" "), p.slice(0, 2).join(" "), p.slice(1, 3).join(" "), p[0], p[1]])].filter((t) => t !== limpo);
    const mais = await consulta(LOJAS.slice(0, 2).flatMap((l) => termos.map((t) => [l.nome, naLoja(l, t)])));
    itens = ordena([...partes.flat(), ...mais.partes.flat()], q);
  }
  return { itens, falhas: [...new Set(falhas)], tudoFalhou: falhas.length === partes.length };
}
