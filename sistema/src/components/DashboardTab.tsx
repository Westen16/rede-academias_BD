"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CreditCard,
  DollarSign,
  TrendingDown,
  TrendingUp,
  Users,
  UserCheck,
  RefreshCw,
} from "lucide-react";
import { formatCurrency, formatDateBR } from "@/lib/format";
import { Despesa, Pagamento, Unidade } from "@/types/academia";
import {
  AlertaAtrasados,
  AlertaContratosVencendo,
  AlunosPorInstrutor,
  ContratoVencendo,
  GraficoMensal,
  InstrutorAlunos,
  PagamentoAtrasado,
  PontoMensal,
  RankingUnidade,
  RankingUnidades,
  SaldoCard,
  SaldoInfo,
} from "@/components/DashboardExtras";

interface DashboardPayload {
  unidades: Unidade[];
  kpis: {
    totalAlunos: number;
    totalFuncionarios: number;
    contratosAtivos: number;
    valorPendente: number;
    qtdPendente: number;
  };
  views: {
    lucroMensal: Array<Record<string, unknown>>;
    receitaMensal: Array<Record<string, unknown>>;
    despesaMensal: Array<Record<string, unknown>>;
  };
  ultimosPagamentos: Pagamento[];
  ultimasDespesas: Despesa[];
  saldo: SaldoInfo;
  alunosPorInstrutor: InstrutorAlunos[];
  atrasados: { quantidade: number; valor: number; lista: PagamentoAtrasado[] };
  contratosVencendo: ContratoVencendo[];
  rankingUnidades: RankingUnidade[];
  serieMensal: PontoMensal[];
}

export default function DashboardTab({
  onNotify,
}: {
  onNotify: (msg: string, type?: "ok" | "err") => void;
}) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [unidadeFiltro, setUnidadeFiltro] = useState<string>("all");
  const [viewAtiva, setViewAtiva] = useState<"lucro" | "receita" | "despesa">("lucro");
  const [loading, setLoading] = useState(true);

  const carregar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?id_unidade=${unidadeFiltro}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha ao carregar dashboard");
      setData(json);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Erro ao carregar dados", "err");
    } finally {
      setLoading(false);
    }
  }, [unidadeFiltro, onNotify]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const rowsView =
    viewAtiva === "lucro"
      ? data?.views.lucroMensal ?? []
      : viewAtiva === "receita"
      ? data?.views.receitaMensal ?? []
      : data?.views.despesaMensal ?? [];

  const filteredViewRows =
    unidadeFiltro === "all" || !data
      ? rowsView
      : rowsView.filter((r) => {
          const unitObj = data.unidades.find(
            (u) => String(u.id_unidade) === unidadeFiltro
          );
          const idMatch =
            r.id_unidade !== undefined &&
            String(r.id_unidade) === unidadeFiltro;
          const nameMatch =
            unitObj &&
            Object.values(r).some(
              (v) =>
                typeof v === "string" &&
                v.toLowerCase().includes(unitObj.nome.toLowerCase())
            );
          return idMatch || nameMatch;
        });

  const viewColumns =
    filteredViewRows.length > 0 ? Object.keys(filteredViewRows[0]) : [];

  const formatCell = (col: string, val: unknown) => {
    if (val === null || val === undefined) return "—";
    const lower = col.toLowerCase();
    if (
      typeof val === "number" &&
      (lower.includes("valor") ||
        lower.includes("receita") ||
        lower.includes("despesa") ||
        lower.includes("lucro") ||
        lower.includes("folha") ||
        lower.includes("total"))
    ) {
      return formatCurrency(val);
    }
    return String(val);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Painel Executivo & Views Financeiras
          </h1>
          <p className="text-sm text-slate-500">
            Dados consolidados diretamente das tabelas e views SQL (
            <code className="text-emerald-700">vw_lucro_mensal</code>,{" "}
            <code className="text-emerald-700">vw_receita_mensal</code>,{" "}
            <code className="text-emerald-700">vw_despesa_mensal</code>)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={unidadeFiltro}
            onChange={(e) => setUnidadeFiltro(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm focus:border-emerald-600 focus:outline-none"
          >
            <option value="all">Todas as Unidades</option>
            {data?.unidades.map((u) => (
              <option key={u.id_unidade} value={u.id_unidade}>
                {u.nome} — {u.cidade}
              </option>
            ))}
          </select>

          <button
            onClick={carregar}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Alunos</span>
            <Users className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data?.kpis.totalAlunos ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {unidadeFiltro === "all"
              ? "Total cadastrado na rede"
              : "Liberados nesta unidade"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Contratos Ativos
            </span>
            <CreditCard className="h-5 w-5 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data?.kpis.contratosAtivos ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Assinaturas vigentes no banco
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Equipe Ativa
            </span>
            <UserCheck className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data?.kpis.totalFuncionarios ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Gerentes, instrutores e recepção
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Parcelas Pendentes
            </span>
            <DollarSign className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {formatCurrency(data?.kpis.valorPendente)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {data?.kpis.qtdPendente ?? 0} mensalidades em aberto
          </p>
        </div>
      </div>

      {/* Saldo atual */}
      {data?.saldo && <SaldoCard saldo={data.saldo} />}

      {/* Gráfico receita x despesa */}
      {data?.serieMensal && <GraficoMensal serie={data.serieMensal} />}

      {/* Alertas */}
      {data?.atrasados && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <AlertaAtrasados
            quantidade={data.atrasados.quantidade}
            valor={data.atrasados.valor}
            lista={data.atrasados.lista}
          />
          <AlertaContratosVencendo lista={data.contratosVencendo} />
        </div>
      )}

      {/* Instrutores e ranking */}
      {data?.alunosPorInstrutor && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <AlunosPorInstrutor instrutores={data.alunosPorInstrutor} />
          <RankingUnidades ranking={data.rankingUnidades} />
        </div>
      )}

      {/* Cards das Unidades */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {data?.unidades.map((u) => (
          <div
            key={u.id_unidade}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-slate-900">{u.nome}</h3>
                <p className="text-xs text-slate-500">
                  {u.endereco} • {u.cidade}
                </p>
              </div>
              <Building2 className="h-5 w-5 text-emerald-600" />
            </div>
            <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span>
                <strong>Gerente:</strong>{" "}
                {u.gerente?.funcionario?.nome ?? "Sem gerente"}
              </span>
              <span>•</span>
              <span>
                <strong>{u._count?.frequenta ?? 0}</strong> alunos
              </span>
              <span>•</span>
              <span>
                <strong>{u._count?.funcionario ?? 0}</strong> func.
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Tabela Dinâmica das Views do PostgreSQL */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Demonstrativo Mensal (Views PostgreSQL)
            </h2>
            <p className="text-xs text-slate-500">
              Atualizado automaticamente sempre que pagamentos, salários ou despesas são alterados
            </p>
          </div>

          <div className="flex rounded-lg bg-slate-100 p-1">
            <button
              onClick={() => setViewAtiva("lucro")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewAtiva === "lucro"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              vw_lucro_mensal
            </button>
            <button
              onClick={() => setViewAtiva("receita")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewAtiva === "receita"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <DollarSign className="h-3.5 w-3.5" />
              vw_receita_mensal
            </button>
            <button
              onClick={() => setViewAtiva("despesa")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewAtiva === "despesa"
                  ? "bg-rose-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <TrendingDown className="h-3.5 w-3.5" />
              vw_despesa_mensal
            </button>
          </div>
        </div>

        <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                {viewColumns.map((col) => (
                  <th key={col} className="px-4 py-3 font-semibold">
                    {col.replace(/_/g, " ")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredViewRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(viewColumns.length, 1)}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    Nenhum registro encontrado nesta view para o filtro selecionado.
                  </td>
                </tr>
              ) : (
                filteredViewRows.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    {viewColumns.map((col) => {
                      const val = row[col];
                      const isLucro = col.toLowerCase().includes("lucro");
                      const numVal = typeof val === "number" ? val : 0;
                      return (
                        <td
                          key={col}
                          className={`px-4 py-2.5 whitespace-nowrap ${
                            isLucro
                              ? numVal >= 0
                                ? "font-semibold text-emerald-700"
                                : "font-semibold text-rose-600"
                              : "text-slate-700"
                          }`}
                        >
                          {formatCell(col, val)}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Últimas Movimentações */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 font-semibold text-slate-900">
            Últimos Pagamentos Registrados
          </h3>
          <div className="space-y-2.5">
            {data?.ultimosPagamentos.map((p) => (
              <div
                key={p.id_pagamento}
                className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">
                    {p.contrato?.aluno?.nome ?? `Contrato #${p.id_contrato}`}
                  </p>
                  <p className="text-xs text-slate-500">
                    {p.contrato?.plano?.nome} • Venc. {formatDateBR(p.data_vencimento)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-900">
                    {formatCurrency(p.valor_pago)}
                  </p>
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      p.status === "pago"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 font-semibold text-slate-900">
            Últimas Despesas Lançadas
          </h3>
          <div className="space-y-2.5">
            {data?.ultimasDespesas.map((d) => (
              <div
                key={d.id_despesa}
                className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">{d.descricao}</p>
                  <p className="text-xs text-slate-500">
                    {d.unidade?.nome} • {formatDateBR(d.data_despesa)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-rose-600">
                    {formatCurrency(d.valor)}
                  </p>
                  <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    {d.categoria}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}