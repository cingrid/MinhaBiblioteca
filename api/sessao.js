// Minha Biblioteca — abre e encerra sessões.
// POST { senha }      -> { token, exp }  (a senha só passa por aqui, uma vez)
// POST { sairTodos }  -> invalida todos os tokens (precisa de um token válido)
import { cabecalhos, senhaCerta, bloqueado, contaErro, novoToken, lerToken, sairDeTodos } from "./_auth.js";

export default async function handler(req, res) {
  cabecalhos(res);
  if (!process.env.APP_PASSWORD) return res.status(500).json({ erro: "APP_PASSWORD não configurada na Vercel" });
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ erro: "método não permitido" });
  }
  if (await bloqueado(req, res)) return;
  const corpo = req.body && typeof req.body === "object" ? req.body : {};
  try {
    if (corpo.sairTodos === true) {
      if (!(await lerToken(req))) {
        await contaErro(req);
        return res.status(401).json({ erro: "sessão" });
      }
      await sairDeTodos();
      return res.status(200).json({ ok: true });
    }
    if (!senhaCerta(corpo.senha)) {
      await contaErro(req);
      return res.status(401).json({ erro: "senha" });
    }
    return res.status(200).json(await novoToken());
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: "falha no servidor" });
  }
}
