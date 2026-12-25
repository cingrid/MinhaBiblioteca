// Minha Biblioteca — fotos de capa enviadas por ela, já reduzidas no aparelho.
// GET /api/capa?id=...  -> { img }
// POST { id, img }      -> grava (img null apaga)
import { banco, cabecalhos, bloqueado, contaErro, lerToken } from "./_auth.js";

const MAX = 400_000;
const chave = (id) => "mb:capa:" + id;
const idCerto = (id) => typeof id === "string" && /^[\w.-]{1,120}$/.test(id);

export default async function handler(req, res) {
  cabecalhos(res);
  if (!process.env.APP_PASSWORD) return res.status(500).json({ erro: "APP_PASSWORD não configurada na Vercel" });
  if (await bloqueado(req, res)) return;
  if (!(await lerToken(req).catch(() => null))) {
    await contaErro(req);
    return res.status(401).json({ erro: "sessão" });
  }
  try {
    if (req.method === "GET") {
      const id = String(req.query.id || "");
      if (!idCerto(id)) return res.status(400).json({ erro: "pedido inválido" });
      return res.status(200).json({ img: (await banco.get(chave(id))) || "" });
    }
    if (req.method === "POST") {
      const { id, img } = req.body && typeof req.body === "object" ? req.body : {};
      if (!idCerto(id)) return res.status(400).json({ erro: "pedido inválido" });
      if (img === null) await banco.del(chave(id));
      else {
        if (typeof img !== "string" || !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(img)) return res.status(400).json({ erro: "imagem inválida" });
        if (img.length > MAX) return res.status(413).json({ erro: "imagem grande demais" });
        await banco.set(chave(id), img);
      }
      return res.status(200).json({ ok: true });
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ erro: "método não permitido" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: "falha no banco" });
  }
}
