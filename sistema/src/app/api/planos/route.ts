import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { NaoEncontrado, sql, sqlUm } from "@/lib/db";
import { handleApiError } from "@/lib/format";

const planoSchema = z.object({
  nome: z.string().min(2, "Nome obrigatório").max(50),
  valor_mensal: z.number().positive("Valor mensal deve ser maior que zero"),
  duracao_meses: z.number().int().positive("Duração deve ser de pelo menos 1 mês"),
});

export async function GET() {
  try {
    const planos = await sql(
      `SELECT p.id_plano, p.nome, p.valor_mensal, p.duracao_meses,
              json_build_object(
                'contrato', (SELECT COUNT(*) FROM contrato c WHERE c.id_plano = p.id_plano)
              ) AS "_count"
         FROM plano p
        ORDER BY p.id_plano`
    );
    return NextResponse.json(planos);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const d = planoSchema.parse({
      nome: body.nome,
      valor_mensal: Number(body.valor_mensal),
      duracao_meses: Number(body.duracao_meses),
    });

    const criado = await sqlUm(
      `INSERT INTO plano (nome, valor_mensal, duracao_meses)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [d.nome, d.valor_mensal, d.duracao_meses]
    );
    return NextResponse.json(criado, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id_plano = Number(body.id_plano);
    if (!id_plano) {
      return NextResponse.json({ error: "id_plano obrigatório" }, { status: 400 });
    }

    const d = planoSchema.parse({
      nome: body.nome,
      valor_mensal: Number(body.valor_mensal),
      duracao_meses: Number(body.duracao_meses),
    });

    const atualizado = await sqlUm(
      `UPDATE plano
          SET nome = $1, valor_mensal = $2, duracao_meses = $3
        WHERE id_plano = $4
        RETURNING *`,
      [d.nome, d.valor_mensal, d.duracao_meses, id_plano]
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

    const apagado = await sqlUm(`DELETE FROM plano WHERE id_plano = $1 RETURNING id_plano`, [id]);
    if (!apagado) throw new NaoEncontrado();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
