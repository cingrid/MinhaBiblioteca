// Minha Biblioteca — lê e grava os livros e as marcas de leitura no banco Neon.
// Toda chamada precisa do token de sessão (Authorization: Bearer ...), obtido em /api/sessao.
// GET                     -> { livros, leitura, diario, perfil }
// POST { coll, id, value} -> grava um item (value null apaga)
// POST { importar }       -> grava vários itens de uma vez (cópia dos dados)
import { banco, cabecalhos, bloqueado, contaErro, lerToken, novoToken, RENOVAR_S } from "./_auth.js";

const COLECOES = ["livros", "leitura", "diario", "perfil"];
const chave = (c) => "mb:" + c;
const MAX_IMPORTAR = 3_000_000;
const ID = /^[\w.-]{1,120}$/;

const texto = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const data = (v) => (typeof v === "string" && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v) ? v : "");
const semVazios = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== undefined && v !== false && v !== 0));

// Só os campos conhecidos são gravados. Devolve null quando o item não é válido.
export function limpa(coll, id, v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  if (coll === "livros") {
    const t = texto(v.t, 300);
    if (!t) return null;
    const capa = /^https:\/\/[^\s"'<>\\]{4,500}$/.test(v.capa || "") ? v.capa : "";
    return semVazios({ t, a: texto(v.a, 200), c: texto(v.c, 60) || "Outros", capa, img: Number(v.img) || 0, ed: texto(v.ed, 200), isbn: /^97[89]\d{10}$/.test(v.isbn || "") ? v.isbn : "", auto: capa && v.auto ? 1 : 0, semCapa: Math.min(9, Number(v.semCapa) || 0), apagado: Number(v.apagado) || 0 });
  }
  if (coll === "leitura") {
    if (!["lido", "lendo", "pausado", "largado", "nao"].includes(v.s)) return null;
    const notas = (Array.isArray(v.notas) ? v.notas : []).slice(-200).map((n) => semVazios({ em: data(n && n.em), onde: texto(n && n.onde, 80), texto: texto(n && n.texto, 500), p: texto(n && n.p, 120) })).filter((n) => n.em && (n.onde || n.texto));
    return semVazios({ notas: notas.length ? notas : "", s: v.s, quando: data(v.quando), ini: data(v.ini), jogo: v.jogo === true, via: ["duelo", "carta", "sombra", "volta"].includes(v.via) ? v.via : "", frase: texto(v.frase, 500) });
  }
  if (coll === "diario") {
    if (!/^\d{4}-\d\d-\d\d$/.test(id)) return null;
    const l = (Array.isArray(v.l) ? v.l : []).filter((x) => typeof x === "string" && ID.test(x)).slice(0, 20); // livros lidos no dia
    return l.length ? { d: 1, l } : { d: 1 };
  }
  if (id === "plano") return texto(v.quando, 120) && texto(v.oque, 120) ? { quando: texto(v.quando, 120), oque: texto(v.oque, 120), em: data(v.em) } : null;
  if (id === "missao") return Number.isInteger(v.p) && /^[a-z]{2,12}$/.test(v.k || "") ? { p: v.p, k: v.k } : null;
  return null;
}

export default async function handler(req, res) {
  cabecalhos(res);
  if (!process.env.APP_PASSWORD) return res.status(500).json({ erro: "APP_PASSWORD não configurada na Vercel" });
  if (await bloqueado(req, res)) return;
  const sessao = await lerToken(req).catch(() => null);
  if (!sessao) {
    await contaErro(req);
    return res.status(401).json({ erro: "sessão" });
  }
  try {
    if (req.method === "GET") {
      const vals = await Promise.all(COLECOES.map((c) => banco.hgetall(chave(c))));
      const out = {};
      COLECOES.forEach((c, i) => (out[c] = vals[i] || {}));
      if (sessao.exp - Math.floor(Date.now() / 1000) < RENOVAR_S) out._sessao = await novoToken();
      return res.status(200).json(out);
    }
    if (req.method === "POST") {
      const corpo = req.body && typeof req.body === "object" ? req.body : {};
      if (corpo.importar && typeof corpo.importar === "object") {
        if (JSON.stringify(corpo.importar).length > MAX_IMPORTAR) return res.status(413).json({ erro: "arquivo grande demais" });
        const total = {};
        for (const c of COLECOES) {
          const limpos = {};
          for (const [id, v] of Object.entries(corpo.importar[c] || {})) {
            const x = ID.test(id) && limpa(c, id, v);
            if (x) limpos[id] = x;
          }
          total[c] = Object.keys(limpos).length;
          if (total[c]) await banco.hset(chave(c), limpos);
        }
        return res.status(200).json({ ok: true, total });
      }
      const { coll, id, value } = corpo;
      if (!COLECOES.includes(coll) || typeof id !== "string" || !ID.test(id)) return res.status(400).json({ erro: "pedido inválido" });
      if (value === null) {
        await banco.hdel(chave(coll), id);
        return res.status(200).json({ ok: true });
      }
      const limpo = limpa(coll, id, value);
      if (!limpo) return res.status(400).json({ erro: "valor inválido" });
      await banco.hset(chave(coll), { [id]: limpo });
      return res.status(200).json({ ok: true });
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ erro: "método não permitido" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: "falha no banco" });
  }
}
