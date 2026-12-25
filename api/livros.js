// Minha Biblioteca — busca de livros (edições). Exige o mesmo token de sessão dos dados pessoais.
// GET /api/livros?isbn=9786561840187 -> { livro | null, falhas, conferido, semResposta }
// GET /api/livros?q=anne carson      -> { itens, falhas, tudoFalhou }
import { cabecalhos, bloqueado, contaErro, lerToken } from "./_auth.js";
import { isIsbn, porIsbn, porTexto } from "./_livros.js";

export default async function handler(req, res) {
  cabecalhos(res);
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ erro: "método não permitido" });
  }
  if (!process.env.APP_PASSWORD) return res.status(500).json({ erro: "APP_PASSWORD não configurada na Vercel" });
  if (await bloqueado(req, res)) return;
  if (!(await lerToken(req).catch(() => null))) {
    await contaErro(req);
    return res.status(401).json({ erro: "sessão" });
  }
  const isbn = String(req.query.isbn || ""), q = String(req.query.q || "").trim().slice(0, 120);
  try {
    if (isbn) return isIsbn(isbn) ? res.status(200).json(await porIsbn(isbn)) : res.status(400).json({ erro: "ISBN inválido" });
    if (q.length < 2) return res.status(400).json({ erro: "busca vazia" });
    return res.status(200).json(await porTexto(q));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: "falha na busca" });
  }
}
