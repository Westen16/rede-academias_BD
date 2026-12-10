import { NextRequest, NextResponse } from "next/server";
import type { PoolClient } from "pg";
import { z } from "zod";
import { NaoEncontrado, sql, sqlUm, transacao } from "@/lib/db";
import { handleApiError } from "@/lib/format";

const funcionarioSchema = z.object({
  nome: z.string().min(2, "Nome obrigatório").max(100),
  cpf: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.string().length(11, "CPF deve ter 11 números")),
  data_admissao: z.string().min(8, "Data de admissão obrigatória"),
  salario: z.number().positive("Salário deve ser maior que zero"),
  tipo: z.enum(["recepcionista", "instrutor", "gerente"]),
  id_unidade: z.number().int().positive("Unidade obrigatória"),
  turno: z.string().max(10).optional().nullable(),
  cref: z.string().max(20).optional().nullable(),
  especialidade: z.string().max(60).optional().nullable(),
  inicio_gestao: z.string().optional().nullable(),
  bonificacao: z.number().min(0).optional().nullable(),
});
type DadosFuncionario = z.infer<typeof funcionarioSchema>;

// aceita "Manhã", "Tarde"... e converte para os valores do banco
function normalizarTurno(valor: unknown) {
  const t = String(valor ?? "manha")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
  return ["manha", "tarde", "noite"].includes(t) ? t : "manha";
}

function lerCorpo(body: Record<string, unknown>) {
  return funcionarioSchema.parse({
    ...body,
    salario: Number(body.salario),
    id_unidade: Number(body.id_unidade),
    bonificacao: body.bonificacao ? Number(body.bonificacao) : 0,
  });
}

// grava os dados da especialização (recepcionista, instrutor ou gerente)
async function gravarSubtipo(cliente: PoolClient, id: number, d: DadosFuncionario) {
  if (d.tipo === "recepcionista") {
    await sql(
      `INSERT INTO recepcionista (id_funcionario, turno) VALUES ($1, $2)
       ON CONFLICT (id_funcionario) DO UPDATE SET turno = EXCLUDED.turno`,
      [id, normalizarTurno(d.turno)],
      cliente
    );
  } else if (d.tipo === "instrutor") {
    await sql(
      `INSERT INTO instrutor (id_funcionario, cref, especialidade) VALUES ($1, $2, $3)
       ON CONFLICT (id_funcionario)
       DO UPDATE SET cref = EXCLUDED.cref, especialidade = EXCLUDED.especialidade`,
      [id, d.cref!.slice(0, 20), d.especialidade || null],
      cliente
    );
  } else {
    await sql(
      `INSERT INTO gerente (id_funcionario, inicio_gestao, bonificacao) VALUES ($1, $2::date, $3)
       ON CONFLICT (id_funcionario)
       DO UPDATE SET inicio_gestao = EXCLUDED.inicio_gestao, bonificacao = EXCLUDED.bonificacao`,
      [id, (d.inicio_gestao || d.data_admissao).slice(0, 10), d.bonificacao ?? 0],
      cliente
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const tipo = searchParams.get("tipo");
    const idUnidade = searchParams.get("id_unidade");

    const funcionarios = await sql(
      `SELECT f.*,
              row_to_json(u) AS unidade,
              CASE WHEN g.id_funcionario IS NULL THEN NULL ELSE
                json_build_object(
                  'id_funcionario', g.id_funcionario,
                  'inicio_gestao',  g.inicio_gestao,
                  'bonificacao',    g.bonificacao,
                  'unidade', (SELECT row_to_json(ug) FROM unidade ug
                               WHERE ug.id_gerente = g.id_funcionario)
                )
              END AS gerente,
              CASE WHEN i.id_funcionario IS NULL THEN NULL ELSE row_to_json(i) END AS instrutor,
              CASE WHEN r.id_funcionario IS NULL THEN NULL ELSE row_to_json(r) END AS recepcionista
         FROM funcionario f
         JOIN unidade u            ON u.id_unidade = f.id_unidade
         LEFT JOIN gerente g       ON g.id_funcionario = f.id_funcionario
         LEFT JOIN instrutor i     ON i.id_funcionario = f.id_funcionario
         LEFT JOIN recepcionista r ON r.id_funcionario = f.id_funcionario
        WHERE ($1::text IS NULL OR f.tipo = $1)
          AND ($2::int  IS NULL OR f.id_unidade = $2)
        ORDER BY f.id_funcionario`,
      [
        tipo && tipo !== "all" ? tipo : null,
        idUnidade && idUnidade !== "all" ? Number(idUnidade) : null,
      ]
    );

    return NextResponse.json(funcionarios);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const d = lerCorpo(await req.json());

    if (d.tipo === "recepcionista" && !d.turno) {
      return NextResponse.json({ error: "Turno é obrigatório para Recepcionista." }, { status: 400 });
    }
    if (d.tipo === "instrutor" && !d.cref) {
      return NextResponse.json({ error: "CREF é obrigatório para Instrutor." }, { status: 400 });
    }

    const criado = await transacao(async (cliente) => {
      const func = await sqlUm<{ id_funcionario: number }>(
        `INSERT INTO funcionario (nome, cpf, data_admissao, salario, tipo, id_unidade)
         VALUES ($1, $2, $3::date, $4, $5, $6)
         RETURNING *`,
        [d.nome, d.cpf, d.data_admissao.slice(0, 10), d.salario, d.tipo, d.id_unidade],
        cliente
      );
      await gravarSubtipo(cliente, func!.id_funcionario, d);
      return func;
    });

    return NextResponse.json(criado, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id_funcionario = Number(body.id_funcionario);
    if (!id_funcionario) {
      return NextResponse.json({ error: "id_funcionario obrigatório" }, { status: 400 });
    }
    const d = lerCorpo(body);
    if (d.tipo === "instrutor" && !d.cref) {
      return NextResponse.json({ error: "CREF é obrigatório para Instrutor." }, { status: 400 });
    }

    const atualizado = await transacao(async (cliente) => {
      const atual = await sqlUm<{ tipo: string }>(
        `SELECT tipo FROM funcionario WHERE id_funcionario = $1 FOR UPDATE`,
        [id_funcionario],
        cliente
      );
      if (!atual) throw new NaoEncontrado();

      const func = await sqlUm(
        `UPDATE funcionario
            SET nome = $1, cpf = $2, data_admissao = $3::date, salario = $4, tipo = $5, id_unidade = $6
          WHERE id_funcionario = $7
          RETURNING *`,
        [d.nome, d.cpf, d.data_admissao.slice(0, 10), d.salario, d.tipo, d.id_unidade, id_funcionario],
        cliente
      );

      // mudou de tipo: remove a especialização antiga (especialização disjunta)
      if (atual.tipo !== d.tipo) {
        await sql(`DELETE FROM recepcionista WHERE id_funcionario = $1`, [id_funcionario], cliente);
        await sql(`DELETE FROM instrutor     WHERE id_funcionario = $1`, [id_funcionario], cliente);
        await sql(`DELETE FROM gerente       WHERE id_funcionario = $1`, [id_funcionario], cliente);
      }
      await gravarSubtipo(cliente, id_funcionario, d);
      return func;
    });

    return NextResponse.json(atualizado);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    // recepcionista/instrutor/gerente são apagados em cascata (ON DELETE CASCADE)
    const apagado = await sqlUm(
      `DELETE FROM funcionario WHERE id_funcionario = $1 RETURNING id_funcionario`,
      [id]
    );
    if (!apagado) throw new NaoEncontrado();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
