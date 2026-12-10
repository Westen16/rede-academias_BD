import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { NaoEncontrado, sql, sqlUm } from "@/lib/db";
import { listarUnidades } from "@/lib/consultas";
import { handleApiError } from "@/lib/format";

const unidadeSchema = z.object({
  nome: z.string().min(2, "Nome obrigatório").max(100),
  endereco: z.string().min(3, "Endereço obrigatório").max(150),
  cidade: z.string().min(2, "Cidade obrigatória").max(60),
  telefone: z.string().max(20).optional().nullable(),
  id_gerente: z.number().int().positive().optional().nullable(),
});

export async function GET() {
  try {
    const [unidades, gerentes] = await Promise.all([
      listarUnidades(),
      sql(
        `SELECT g.id_funcionario, g.inicio_gestao, g.bonificacao,
                row_to_json(f) AS funcionario,
                (SELECT json_build_object('id_unidade', u.id_unidade, 'nome', u.nome)
                   FROM unidade u WHERE u.id_gerente = g.id_funcionario) AS unidade
           FROM gerente g
           JOIN funcionario f ON f.id_funcionario = g.id_funcionario
          ORDER BY g.id_funcionario`
      ),
    ]);

    return NextResponse.json({ unidades, gerentes });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const d = unidadeSchema.parse({
      ...body,
      id_gerente: body.id_gerente ? Number(body.id_gerente) : null,
    });

    const criada = await sqlUm(
      `INSERT INTO unidade (nome, endereco, cidade, telefone, id_gerente)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [d.nome, d.endereco, d.cidade, d.telefone || null, d.id_gerente ?? null]
    );

    return NextResponse.json(criada, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id_unidade = Number(body.id_unidade);
    if (!id_unidade) {
      return NextResponse.json({ error: "id_unidade obrigatório" }, { status: 400 });
    }

    const d = unidadeSchema.parse({
      ...body,
      id_gerente: body.id_gerente ? Number(body.id_gerente) : null,
    });

    const atualizada = await sqlUm(
      `UPDATE unidade
          SET nome = $1, endereco = $2, cidade = $3, telefone = $4, id_gerente = $5
        WHERE id_unidade = $6
        RETURNING *`,
      [d.nome, d.endereco, d.cidade, d.telefone || null, d.id_gerente ?? null, id_unidade]
    );
    if (!atualizada) throw new NaoEncontrado();

    return NextResponse.json(atualizada);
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

    const apagada = await sqlUm(
      `DELETE FROM unidade WHERE id_unidade = $1 RETURNING id_unidade`,
      [id]
    );
    if (!apagada) throw new NaoEncontrado();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
