import { NextRequest, NextResponse } from "next/server";
import { NaoEncontrado, sql, sqlUm } from "@/lib/db";
import { handleApiError } from "@/lib/format";

// Vínculos N:M: FREQUENTA (aluno x unidade) e ACOMPANHAMENTO (instrutor x aluno)

function dataOuHoje(valor: unknown) {
  return valor ? String(valor).slice(0, 10) : null; // null => CURRENT_DATE no SQL
}

export async function GET() {
  try {
    const [frequentas, acompanhamentos, instrutores] = await Promise.all([
      sql(
        `SELECT fr.*,
                json_build_object('id_aluno', a.id_aluno, 'nome', a.nome, 'cpf', a.cpf) AS aluno,
                json_build_object('id_unidade', u.id_unidade, 'nome', u.nome) AS unidade
           FROM frequenta fr
           JOIN aluno a   ON a.id_aluno = fr.id_aluno
           JOIN unidade u ON u.id_unidade = fr.id_unidade
          ORDER BY fr.data_liberacao DESC, fr.id_aluno, fr.id_unidade`
      ),
      sql(
        `SELECT ac.*,
                json_build_object('id_aluno', a.id_aluno, 'nome', a.nome, 'cpf', a.cpf) AS aluno,
                to_jsonb(i) || jsonb_build_object('funcionario', jsonb_build_object('nome', f.nome)) AS instrutor
           FROM acompanhamento ac
           JOIN aluno a       ON a.id_aluno = ac.id_aluno
           JOIN instrutor i   ON i.id_funcionario = ac.id_instrutor
           JOIN funcionario f ON f.id_funcionario = i.id_funcionario
          ORDER BY ac.data_inicio DESC, ac.id_instrutor, ac.id_aluno`
      ),
      sql(
        `SELECT i.*,
                json_build_object('nome', f.nome, 'id_unidade', f.id_unidade) AS funcionario
           FROM instrutor i
           JOIN funcionario f ON f.id_funcionario = i.id_funcionario
          ORDER BY i.id_funcionario`
      ),
    ]);

    return NextResponse.json({ frequentas, acompanhamentos, instrutores });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.tipo === "frequenta") {
      const criado = await sqlUm(
        `INSERT INTO frequenta (id_aluno, id_unidade, data_liberacao)
         VALUES ($1, $2, COALESCE($3::date, CURRENT_DATE))
         RETURNING *`,
        [Number(body.id_aluno), Number(body.id_unidade), dataOuHoje(body.data_liberacao)]
      );
      return NextResponse.json(criado, { status: 201 });
    }

    if (body.tipo === "acompanhamento") {
      const criado = await sqlUm(
        `INSERT INTO acompanhamento (id_instrutor, id_aluno, data_inicio, objetivo)
         VALUES ($1, $2, COALESCE($3::date, CURRENT_DATE), $4)
         RETURNING *`,
        [
          Number(body.id_instrutor),
          Number(body.id_aluno),
          dataOuHoje(body.data_inicio),
          body.objetivo || null,
        ]
      );
      return NextResponse.json(criado, { status: 201 });
    }

    return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.tipo === "frequenta") {
      const ok = await sqlUm(
        `UPDATE frequenta SET data_liberacao = $3::date
          WHERE id_aluno = $1 AND id_unidade = $2
          RETURNING id_aluno`,
        [Number(body.id_aluno), Number(body.id_unidade), String(body.data_liberacao).slice(0, 10)]
      );
      if (!ok) throw new NaoEncontrado();
      return NextResponse.json({ ok: true });
    }

    if (body.tipo === "acompanhamento") {
      const ok = await sqlUm(
        `UPDATE acompanhamento
            SET objetivo = $3, data_inicio = COALESCE($4::date, data_inicio)
          WHERE id_instrutor = $1 AND id_aluno = $2
          RETURNING id_aluno`,
        [
          Number(body.id_instrutor),
          Number(body.id_aluno),
          body.objetivo || null,
          body.data_inicio ? String(body.data_inicio).slice(0, 10) : null,
        ]
      );
      if (!ok) throw new NaoEncontrado();
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const tipo = searchParams.get("tipo");

    if (tipo === "frequenta") {
      await sql(`DELETE FROM frequenta WHERE id_aluno = $1 AND id_unidade = $2`, [
        Number(searchParams.get("id_aluno")),
        Number(searchParams.get("id_unidade")),
      ]);
      return NextResponse.json({ ok: true });
    }

    if (tipo === "acompanhamento") {
      await sql(`DELETE FROM acompanhamento WHERE id_instrutor = $1 AND id_aluno = $2`, [
        Number(searchParams.get("id_instrutor")),
        Number(searchParams.get("id_aluno")),
      ]);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
  } catch (error) {
    return handleApiError(error);
  }
}
