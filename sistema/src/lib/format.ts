import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function formatCurrency(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "R$ 0,00";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(num);
}

export function formatDateBR(dateValue: string | Date | null | undefined): string {
  if (!dateValue) return "—";
  const date = typeof dateValue === "string" ? new Date(dateValue) : dateValue;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
  }).format(date);
}

export function toISODateInput(dateValue: string | Date | null | undefined): string {
  if (!dateValue) return "";
  const date = typeof dateValue === "string" ? new Date(dateValue) : dateValue;
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().split("T")[0];
}

export function parseDateUTC(dateStr: string): Date {
  const clean = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
  return new Date(`${clean}T00:00:00.000Z`);
}

export function handleApiError(error: unknown) {
  console.error("[API ERROR]:", error);

  // erros de validação dos formulários: devolve só a primeira mensagem, legível
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    return NextResponse.json(
      { error: issue?.message ?? "Dados inválidos." },
      { status: 400 }
    );
  }

  // registro não encontrado (classe NaoEncontrado, em src/lib/db.ts)
  if (error instanceof Error && error.name === "NaoEncontrado") {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  // erros do PostgreSQL (códigos SQLSTATE)
  const pg = error as { code?: string; detail?: string; constraint?: string };
  if (pg && typeof pg.code === "string") {
    if (pg.code === "23505") {
      const campo = pg.detail?.match(/\(([^)]+)\)=/)?.[1] ?? "campo único";
      return NextResponse.json(
        { error: `Já existe um registro cadastrado com este valor (${campo}).` },
        { status: 409 }
      );
    }
    if (pg.code === "23503") {
      return NextResponse.json(
        {
          error:
            "Operação bloqueada por integridade referencial: existem registros dependentes vinculados.",
        },
        { status: 400 }
      );
    }
    if (pg.code === "23514") {
      return NextResponse.json(
        { error: `Valor não permitido pelas regras do banco (${pg.constraint ?? "CHECK"}).` },
        { status: 400 }
      );
    }
    if (pg.code === "23502") {
      return NextResponse.json({ error: "Preencha todos os campos obrigatórios." }, { status: 400 });
    }
    if (pg.code === "22P02" || pg.code === "22007" || pg.code === "22008") {
      return NextResponse.json({ error: "Algum valor informado está em formato inválido." }, { status: 400 });
    }
  }

  const message =
    error instanceof Error ? error.message : "Erro interno no servidor.";
  return NextResponse.json({ error: message }, { status: 500 });
}