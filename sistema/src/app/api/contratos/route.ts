import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { NaoEncontrado, sql, sqlUm, transacao } from "@/lib/db";
import { handleApiError } from "@/lib/format";

const contratoSchema = z.object({
  id_aluno: z.number().int().positive("Selecione o aluno"),
  id_plano: z.number().int().positive("Selecione o plano"),
  id_recepcionista: z.number().int().positive("Selecione a recepcionista"),
  data_inicio: z.string().min(8, "Informe a data de início"),
  valor_contratado: z.number().positive("Valor deve ser maior que zero"),
  status: z.enum(["ativo", "cancelado", "encerrado"]).default("ativo"),
});

export async function GET() {
  try {
    // a tela lista os contratos mais recentes; o histórico completo de cada
    // aluno (com as parcelas) fica no perfil do aluno
    const [contratos, recepcionistas, total] = await Promise.all([
      sql(
        `SELECT c.*,
                json_build_object('id_aluno', a.id_aluno, 'nome', a.nome, 'cpf', a.cpf) AS aluno,
                row_to_json(pl) AS plano,
                json_build_object(
                  'id_funcionario', r.id_funcionario,
                  'turno', r.turno,
                  'funcionario', json_build_object('nome', f.nome)
                ) AS recepcionista
           FROM contrato c
           JOIN aluno a          ON a.id_aluno = c.id_aluno
           JOIN plano pl         ON pl.id_plano = c.id_plano
           JOIN recepcionista r  ON r.id_funcionario = c.id_recepcionista
           JOIN funcionario f    ON f.id_funcionario = r.id_funcionario
          ORDER BY c.id_contrato DESC
          LIMIT 100`
      ),
      sql(
        `SELECT r.id_funcionario, r.turno,
                json_build_object('nome', f.nome, 'id_unidade', f.id_unidade) AS funcionario
           FROM recepcionista r
           JOIN funcionario f ON f.id_funcionario = r.id_funcionario
          ORDER BY r.id_funcionario`
      ),
      sqlUm<{ total: number }>(`SELECT COUNT(*) AS total FROM contrato`),
    ]);

    return NextResponse.json({ contratos, recepcionistas, total: total?.total ?? 0 });
  } catch (error) {
    return handleApiError(error);
  }
}

// Emite o contrato e gera uma parcela (mensalidade) para cada mês do plano
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const d = contratoSchema.parse({
      id_aluno: Number(body.id_aluno),
      id_plano: Number(body.id_plano),
      id_recepcionista: Number(body.id_recepcionista),
      data_inicio: body.data_inicio,
      valor_contratado: Number(body.valor_contratado),
      status: body.status || "ativo",
    });

    const criado = await transacao(async (cliente) => {
      const plano = await sqlUm<{ duracao_meses: number }>(
        `SELECT duracao_meses FROM plano WHERE id_plano = $1`,
        [d.id_plano],
        cliente
      );
      if (!plano) throw new NaoEncontrado("Plano não encontrado.");

      const contrato = await sqlUm<{ id_contrato: number }>(
        `INSERT INTO contrato
                (id_aluno, id_plano, id_recepcionista, data_inicio, data_fim, valor_contratado, status)
         VALUES ($1, $2, $3, $4::date, ($4::date + make_interval(months => $5))::date, $6, $7)
         RETURNING *`,
        [
          d.id_aluno,
          d.id_plano,
          d.id_recepcionista,
          d.data_inicio.slice(0, 10),
          plano.duracao_meses,
          d.valor_contratado,
          d.status,
        ],
        cliente
      );

      // parcelas mensais; a última absorve a diferença de arredondamento
      await sql(
        `INSERT INTO pagamento (id_contrato, data_vencimento, valor_pago, status)
         SELECT $1,
                ($2::date + make_interval(months => n))::date,
                CASE WHEN n < $3 - 1
                     THEN ROUND($4::numeric / $3, 2)
                     ELSE $4::numeric - ROUND($4::numeric / $3, 2) * ($3 - 1)
                END,
                'pendente'
           FROM generate_series(0, $3 - 1) AS n`,
        [contrato!.id_contrato, d.data_inicio.slice(0, 10), plano.duracao_meses, d.valor_contratado],
        cliente
      );

      return contrato;
    });

    return NextResponse.json(criado, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id_contrato = Number(body.id_contrato);
    if (!id_contrato) {
      return NextResponse.json({ error: "id_contrato obrigatório" }, { status: 400 });
    }
    const status = String(body.status || "ativo").toLowerCase();
    if (!["ativo", "cancelado", "encerrado"].includes(status)) {
      return NextResponse.json({ error: "Situação de contrato inválida." }, { status: 400 });
    }

    const atualizado = await sqlUm(
      `UPDATE contrato
          SET status           = $1,
              valor_contratado = COALESCE($2, valor_contratado),
              data_fim         = COALESCE($3::date, data_fim)
        WHERE id_contrato = $4
        RETURNING *`,
      [
        status,
        body.valor_contratado ? Number(body.valor_contratado) : null,
        body.data_fim ? String(body.data_fim).slice(0, 10) : null,
        id_contrato,
      ]
    );
    if (!atualizado) throw new NaoEncontrado();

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

    const apagado = await sqlUm(
      `DELETE FROM contrato WHERE id_contrato = $1 RETURNING id_contrato`,
      [id]
    );
    if (!apagado) throw new NaoEncontrado();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
