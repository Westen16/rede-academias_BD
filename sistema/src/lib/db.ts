/**
 * Conexão com o PostgreSQL usando apenas o driver "pg" (node-postgres).
 *
 * Todo o acesso ao banco do sistema é feito com comandos SQL escritos à mão
 * nas rotas da API (src/app/api). Este arquivo só abre a conexão, executa os
 * comandos com parâmetros ($1, $2, ...) e controla as transações.
 */
import { Pool, PoolClient, types } from "pg";

// numeric -> number (ex.: valores em reais)
types.setTypeParser(1700, (v) => parseFloat(v));
// bigint -> number (ex.: resultado de COUNT(*))
types.setTypeParser(20, (v) => parseInt(v, 10));
// date -> texto "AAAA-MM-DDT00:00:00.000Z" (sem conversão de fuso horário)
types.setTypeParser(1082, (v) => `${v}T00:00:00.000Z`);

function urlConexao() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL não configurada. Crie o arquivo .env (veja .env.example).");
  }
  // remove parâmetros que o driver pg não usa (ex.: ?schema=public)
  return url.split("?")[0];
}

const globalParaPool = globalThis as unknown as { poolAcademia?: Pool };

export const pool =
  globalParaPool.poolAcademia ?? new Pool({ connectionString: urlConexao(), max: 10 });

if (process.env.NODE_ENV !== "production") {
  globalParaPool.poolAcademia = pool;
}

// Datas que vêm dentro de JSON montado pelo PostgreSQL (json_build_object)
// chegam como "AAAA-MM-DD"; padroniza no mesmo formato das colunas date.
const DATA = /^\d{4}-\d{2}-\d{2}$/;
function padronizar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(padronizar);
  if (valor && typeof valor === "object" && !(valor instanceof Date)) {
    const saida: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(valor)) saida[k] = padronizar(v);
    return saida;
  }
  if (typeof valor === "string" && DATA.test(valor)) return `${valor}T00:00:00.000Z`;
  return valor;
}

type Executor = Pick<Pool, "query"> | PoolClient;

/** Executa um comando SQL e devolve as linhas. */
export async function sql<T = Record<string, unknown>>(
  comando: string,
  parametros: unknown[] = [],
  executor: Executor = pool
): Promise<T[]> {
  const resultado = await executor.query(comando, parametros);
  return padronizar(resultado.rows) as T[];
}

/** Executa um comando SQL e devolve a primeira linha (ou null). */
export async function sqlUm<T = Record<string, unknown>>(
  comando: string,
  parametros: unknown[] = [],
  executor: Executor = pool
): Promise<T | null> {
  const linhas = await sql<T>(comando, parametros, executor);
  return linhas[0] ?? null;
}

/** Executa vários comandos numa transação (BEGIN ... COMMIT / ROLLBACK). */
export async function transacao<T>(fn: (cliente: PoolClient) => Promise<T>): Promise<T> {
  const cliente = await pool.connect();
  try {
    await cliente.query("BEGIN");
    const resultado = await fn(cliente);
    await cliente.query("COMMIT");
    return resultado;
  } catch (erro) {
    await cliente.query("ROLLBACK");
    throw erro;
  } finally {
    cliente.release();
  }
}

/** Erro para registro não encontrado (vira resposta 404). */
export class NaoEncontrado extends Error {
  constructor(mensagem = "Registro não encontrado no banco de dados.") {
    super(mensagem);
    this.name = "NaoEncontrado";
  }
}

/** Escapa % e _ para usar o texto da busca dentro de LIKE / ILIKE. */
export function textoBusca(texto: string) {
  return `%${texto.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
}
