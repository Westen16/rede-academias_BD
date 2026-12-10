import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { NaoEncontrado, sql, sqlUm } from "@/lib/db";
import { handleApiError } from "@/lib/format";

// categorias aceitas pela restrição CHECK da tabela despesa
const CATEGORIAS = [
  "aluguel",
  "energia",
  "agua",
  "manutencao",
  "limpeza",
  "marketing",
  "equipamento",
  "outros",
] as const;

const despesaSchema = z.object({
  id_unidade: z.number().int().positive("Selecione a unidade"),
  descricao: z.string().min(2, "Descrição obrigatória").max(150),
  categoria: z.enum(CATEGORIAS, { message: "Categoria inválida" }),
  valor: z.number().positive("Valor deve ser maior que zero"),
  data_despesa: z.string().min(8),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const idUnidade = searchParams.get("id_unidade");

    const filtro = idUnidade && idUnidade !== "all" ? Number(idUnidade) : null;

    const despesas = await sql(
      `SELECT d.*,
              json_build_object('id_unidade', u.id_unidade, 'nome', u.nome) AS unidade
         FROM despesa d
         JOIN unidade u ON u.id_unidade = d.id_unidade
        WHERE $1::int IS NULL OR d.id_unidade = $1
        ORDER BY d.data_despesa DESC, d.id_despesa DESC`,
      [filtro]
    );

    return NextResponse.json(despesas);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = despesaSchema.parse({
      id_unidade: Number(body.id_unidade),
      descricao: body.descricao,
      categoria: body.categoria,
      valor: Number(body.valor),
      data_despesa: body.data_despesa,
    });

    const criada = await sqlUm(
      `INSERT INTO despesa (id_unidade, descricao, categoria, valor, data_despesa)
       VALUES ($1, $2, $3, $4, $5::date)
       RETURNING *`,
      [data.id_unidade, data.descricao, data.categoria, data.valor, data.data_despesa.slice(0, 10)]
    );

    return NextResponse.json(criada, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id_despesa = Number(body.id_despesa);
    if (!id_despesa) {
      return NextResponse.json({ error: "id_despesa obrigatório" }, { status: 400 });
    }

    const data = despesaSchema.parse({
      id_unidade: Number(body.id_unidade),
      descricao: body.descricao,
      categoria: body.categoria,
      valor: Number(body.valor),
      data_despesa: body.data_despesa,
    });

    const atualizada = await sqlUm(
      `UPDATE despesa
          SET id_unidade = $1, descricao = $2, categoria = $3, valor = $4, data_despesa = $5::date
        WHERE id_despesa = $6
        RETURNING *`,
      [
        data.id_unidade,
        data.descricao,
        data.categoria,
        data.valor,
        data.data_despesa.slice(0, 10),
        id_despesa,
      ]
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
      `DELETE FROM despesa WHERE id_despesa = $1 RETURNING id_despesa`,
      [id]
    );
    if (!apagada) throw new NaoEncontrado();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}