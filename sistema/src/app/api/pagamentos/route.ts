import { NextRequest, NextResponse } from "next/server";
import { NaoEncontrado, sql, sqlUm } from "@/lib/db";
import { handleApiError } from "@/lib/format";

const STATUS = ["pago", "pendente", "atrasado"];
const FORMAS = ["dinheiro", "pix", "debito", "credito", "boleto"];

// aceita "PIX", "Cartão", "Débito"... e converte para os valores do banco
function normalizarForma(valor: unknown) {
  const v = String(valor ?? "pix")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
  if (v === "cartao" || v === "cartao de credito") return "credito";
  if (v === "cartao de debito") return "debito";
  return v;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const filtro = status && status !== "all" ? status : null;

    const pagamentos = await sql(
      `SELECT p.*,
              to_jsonb(c) || jsonb_build_object(
                'aluno', jsonb_build_object('id_aluno', a.id_aluno, 'nome', a.nome),
                'plano', jsonb_build_object('nome', pl.nome)
              ) AS contrato
         FROM pagamento p
         JOIN contrato c ON c.id_contrato = p.id_contrato
         JOIN aluno a    ON a.id_aluno = c.id_aluno
         JOIN plano pl   ON pl.id_plano = c.id_plano
        WHERE $1::text IS NULL OR p.status = $1
        ORDER BY p.data_vencimento DESC, p.id_pagamento DESC
        LIMIT 200`,
      [filtro]
    );

    return NextResponse.json(pagamentos);
  } catch (error) {
    return handleApiError(error);
  }
}

// Baixa (registrar pagamento) ou reabertura de uma parcela
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id_pagamento = Number(body.id_pagamento);
    if (!id_pagamento) {
      return NextResponse.json({ error: "id_pagamento obrigatório" }, { status: 400 });
    }

    const status = String(body.status || "pago").toLowerCase();
    if (!STATUS.includes(status)) {
      return NextResponse.json({ error: "Situação de pagamento inválida." }, { status: 400 });
    }
    const pago = status === "pago";
    const forma = pago ? normalizarForma(body.forma_pagamento) : null;
    if (pago && !FORMAS.includes(forma!)) {
      return NextResponse.json({ error: "Forma de pagamento inválida." }, { status: 400 });
    }

    const atualizado = await sqlUm(
      `UPDATE pagamento
          SET status          = $1,
              valor_pago      = COALESCE($2, valor_pago),
              data_pagamento  = CASE WHEN $6 THEN COALESCE($3::date, CURRENT_DATE) ELSE NULL END,
              forma_pagamento = $4
        WHERE id_pagamento = $5
        RETURNING *`,
      [
        status,
        body.valor_pago ? Number(body.valor_pago) : null,
        pago && body.data_pagamento ? String(body.data_pagamento).slice(0, 10) : null,
        forma,
        id_pagamento,
        pago,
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
      `DELETE FROM pagamento WHERE id_pagamento = $1 RETURNING id_pagamento`,
      [id]
    );
    if (!apagado) throw new NaoEncontrado();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
