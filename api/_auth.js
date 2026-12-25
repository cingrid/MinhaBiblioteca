// Minha Biblioteca — autenticação compartilhada pelas funções da pasta api/.
// Arquivos que começam com "_" não viram rota na Vercel.
//
// Como funciona a sessão:
// 1. O aparelho envia a senha uma única vez para /api/sessao.
// 2. O servidor devolve um código (token) assinado com HMAC-SHA256, válido por 30 dias.
// 3. O aparelho guarda só o token. A senha não fica salva em lugar nenhum.
// 4. A chave da assinatura é derivada de APP_PASSWORD + uma versão guardada no Redis:
//    trocar a senha na Vercel ou usar "Sair de todos os aparelhos" invalida todos os tokens.
import { Redis } from "@upstash/redis";
import { timingSafeEqual, createHash, createHmac, randomBytes } from "node:crypto";

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
});

export const SESSAO_S = 30 * 24 * 60 * 60; // validade do token
export const RENOVAR_S = 15 * 24 * 60 * 60; // renova quando faltar menos que isso
const TENTATIVAS = 8; // erros permitidos por IP na janela
const JANELA_S = 15 * 60;
const VERSAO = "mb:sessver";

const sha = (s) => createHash("sha256").update(String(s)).digest();
const b64u = (buf) => Buffer.from(buf).toString("base64url");

export function cabecalhos(res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
}

export function senhaCerta(enviada) {
  const certa = process.env.APP_PASSWORD || "";
  if (!certa || typeof enviada !== "string") return false;
  return timingSafeEqual(sha(enviada), sha(certa)); // mesmo tamanho, tempo constante
}

function ipDe(req) {
  const xf = String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "");
  return (xf.split(",")[0] || req.socket?.remoteAddress || "?").trim().slice(0, 64);
}
const chaveRl = (req) => "mb:rl:" + createHash("sha256").update(ipDe(req)).digest("hex").slice(0, 24);

// true se o IP já passou do limite de erros
export async function bloqueado(req, res) {
  try {
    if (Number((await redis.get(chaveRl(req))) || 0) >= TENTATIVAS) {
      res.setHeader("Retry-After", String(JANELA_S));
      res.status(429).json({ erro: "muitas tentativas" });
      return true;
    }
  } catch (e) {
    console.error("rate-limit", e);
  }
  return false;
}
export async function contaErro(req) {
  try {
    const n = await redis.incr(chaveRl(req));
    if (n === 1) await redis.expire(chaveRl(req), JANELA_S);
  } catch (e) {}
  await new Promise((r) => setTimeout(r, 700));
}

async function versao() {
  return Number((await redis.get(VERSAO)) || 0);
}
const chaveAss = (ver) => sha("minha-biblioteca-sessao:" + process.env.APP_PASSWORD + ":" + ver + ":" + (process.env.SESSION_SECRET || ""));

export async function novoToken() {
  const ver = await versao();
  const exp = Math.floor(Date.now() / 1000) + SESSAO_S;
  const corpo = b64u(JSON.stringify({ exp, v: ver, n: b64u(randomBytes(9)) }));
  const ass = b64u(createHmac("sha256", chaveAss(ver)).update(corpo).digest());
  return { token: corpo + "." + ass, exp };
}

// devolve { exp } se o token do cabeçalho Authorization for válido; senão null
export async function lerToken(req) {
  const h = String(req.headers.authorization || "");
  const m = /^Bearer ([A-Za-z0-9_-]{10,200})\.([A-Za-z0-9_-]{43})$/.exec(h);
  if (!m) return null;
  let dados;
  try {
    dados = JSON.parse(Buffer.from(m[1], "base64url").toString("utf8"));
  } catch (e) {
    return null;
  }
  if (!dados || typeof dados.exp !== "number" || typeof dados.v !== "number") return null;
  const ver = await versao();
  if (dados.v !== ver) return null;
  const certa = createHmac("sha256", chaveAss(ver)).update(m[1]).digest();
  const veio = Buffer.from(m[2], "base64url");
  if (veio.length !== certa.length || !timingSafeEqual(veio, certa)) return null;
  if (dados.exp <= Math.floor(Date.now() / 1000)) return null;
  return { exp: dados.exp };
}

export async function sairDeTodos() {
  await redis.incr(VERSAO);
}
