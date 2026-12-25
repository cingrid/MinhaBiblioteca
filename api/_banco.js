// Minha Biblioteca — guarda os dados no Postgres (Neon). A Vercel cria DATABASE_URL ao conectar o banco.
// Uma tabela só: cada linha é um item (grupo + id) com o valor em JSON.
import { neon } from "@neondatabase/serverless";

let sql, pronta;
async function roda(texto, valores = []) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL não configurada na Vercel");
  sql ||= neon(process.env.DATABASE_URL);
  pronta ||= sql
    .query("create table if not exists mb_itens (grupo text not null, id text not null, valor jsonb not null, expira timestamptz, primary key (grupo, id))")
    .catch((e) => {
      if (e.code === "23505" || e.code === "42P07") return; // duas chamadas criaram a tabela ao mesmo tempo
      pronta = undefined;
      throw e;
    });
  await pronta;
  return sql.query(texto, valores);
}
const VALE = "(expira is null or expira > now())";

export const banco = {
  // valores soltos (contador de erros, versão da sessão, fotos de capa): ficam no id ""
  async get(grupo) {
    const l = await roda(`select valor from mb_itens where grupo = $1 and id = '' and ${VALE}`, [grupo]);
    return l.length ? l[0].valor : null;
  },
  async set(grupo, valor) {
    await roda("insert into mb_itens (grupo, id, valor) values ($1, '', $2::jsonb) on conflict (grupo, id) do update set valor = excluded.valor, expira = null", [grupo, JSON.stringify(valor)]);
  },
  async del(grupo) {
    await roda("delete from mb_itens where grupo = $1 and id = ''", [grupo]);
  },
  // soma 1; com segundos, a contagem recomeça depois desse prazo
  async incr(grupo, segundos = null) {
    const l = await roda(
      `insert into mb_itens as m (grupo, id, valor, expira) values ($1, '', '1'::jsonb, now() + $2::int * interval '1 second')
       on conflict (grupo, id) do update set
         valor = case when m.expira <= now() then '1'::jsonb else to_jsonb((m.valor #>> '{}')::int + 1) end,
         expira = case when m.expira <= now() then excluded.expira else m.expira end
       returning valor`, [grupo, segundos]);
    return Number(l[0].valor);
  },
  // coleções (livros, leitura, diario, perfil)
  async hgetall(grupo) {
    const l = await roda("select id, valor from mb_itens where grupo = $1", [grupo]);
    return Object.fromEntries(l.map((x) => [x.id, x.valor]));
  },
  async hset(grupo, itens) {
    await roda("insert into mb_itens (grupo, id, valor) select $1, key, value from jsonb_each($2::jsonb) on conflict (grupo, id) do update set valor = excluded.valor", [grupo, JSON.stringify(itens)]);
  },
  async hdel(grupo, id) {
    await roda("delete from mb_itens where grupo = $1 and id = $2", [grupo, id]);
  },
};
