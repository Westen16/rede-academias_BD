import { NextRequest, NextResponse } from "next/server";
import { sqlUm } from "@/lib/db";
import { handleApiError } from "@/lib/format";

export async function GET(req: NextRequest) {
  const cookie = req.cookies.get("academia_user")?.value;
  if (!cookie) {
    return NextResponse.json({ user: null });
  }
  try {
    return NextResponse.json({ user: JSON.parse(cookie) });
  } catch {
    return NextResponse.json({ user: null });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const login = String(body.login ?? "").trim();
    const senha = String(body.senha ?? "").trim();

    if (!login || !senha) {
      return NextResponse.json(
        { error: "Informe o nome/CPF e a senha." },
        { status: 400 }
      );
    }

    if (senha !== "12345678") {
      return NextResponse.json(
        { error: "Senha inválida. Use 12345678." },
        { status: 401 }
      );
    }

    // procura o funcionário pelo nome (parte do nome) ou pelo CPF;
    // se for gerente, usa a unidade que ele gerencia
    const func = await sqlUm<{
      id_funcionario: number;
      nome: string;
      tipo: string;
      id_unidade: number;
      unidade_nome: string;
    }>(
      `SELECT f.id_funcionario, f.nome, f.tipo,
              COALESCE(ug.id_unidade, f.id_unidade) AS id_unidade,
              COALESCE(ug.nome, u.nome)              AS unidade_nome
         FROM funcionario f
         JOIN unidade u       ON u.id_unidade = f.id_unidade
         LEFT JOIN unidade ug ON ug.id_gerente = f.id_funcionario
        WHERE f.nome ILIKE '%' || $1 || '%' OR f.cpf = $1
        ORDER BY f.id_funcionario
        LIMIT 1`,
      [login]
    );

    if (!func && login.toLowerCase() !== "ian" && login.toLowerCase() !== "admin") {
      return NextResponse.json(
        { error: "Usuário não encontrado na tabela de funcionários." },
        { status: 404 }
      );
    }

    const sessionUser = func
      ? func
      : {
          id_funcionario: 1,
          nome: "Ian (Administrador Geral)",
          tipo: "gerente",
          id_unidade: null,
          unidade_nome: "Todas as Unidades",
        };

    const res = NextResponse.json({ user: sessionUser });
    res.cookies.set("academia_user", JSON.stringify(sessionUser), {
      httpOnly: false,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete("academia_user");
  return res;
}
