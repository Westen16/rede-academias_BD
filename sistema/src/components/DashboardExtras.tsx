"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  GraduationCap,
  Trophy,
  Wallet,
} from "lucide-react";
import { formatCurrency, formatDateBR } from "@/lib/format";

export interface SaldoInfo {
  receitas: number;
  despesasLancadas: number;
  folhaPagamento: number;
  saldoAtual: number;
  receitasMes: number;
  despesasMes: number;
  resultadoMes: number;
}

export interface InstrutorAlunos {
  id_funcionario: number;
  nome: string;
  especialidade: string | null;
  unidade: string;
  total_alunos: number;
}

export interface PagamentoAtrasado {
  id_pagamento: number;
  aluno: string;
  telefone: string | null;
  plano: string;
  data_vencimento: string;
  valor: number;
  dias_atraso: number;
}

export interface ContratoVencendo {
  id_contrato: number;
  aluno: string;
  telefone: string | null;
  plano: string;
  data_fim: string;
  dias_restantes: number;
}

export interface RankingUnidade {
  id_unidade: number;
  unidade: string;
  receita: number;
  despesa: number;
  resultado: number;
}

export interface PontoMensal {
  mes: string; // YYYY-MM
  receita: number;
  despesa: number;
}

const COR_RECEITA = "#0284c7"; // sky-600
const COR_DESPESA = "#e11d48"; // rose-600
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function nomeMes(ym: string, comAno = false) {
  const [ano, mes] = ym.split("-");
  const nome = MESES[Number(mes) - 1] ?? mes;
  return comAno ? `${nome}/${ano.slice(2)}` : nome;
}

function mesAtualExtenso() {
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date());
}

function valorCompacto(v: number) {
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1).replace(".", ",")} mi`;
  if (abs >= 1_000) return `R$ ${Math.round(v / 1_000)} mil`;
  return formatCurrency(v);
}

/* ----------------------------- Saldo ----------------------------- */

export function SaldoCard({ saldo }: { saldo: SaldoInfo }) {
  const positivo = saldo.saldoAtual >= 0;
  const mesPositivo = saldo.resultadoMes >= 0;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Saldo atual</h2>
        <Wallet className="h-5 w-5 text-emerald-600" />
      </div>
      <p className="text-xs text-slate-500">
        Tudo o que entrou menos tudo o que saiu, desde o primeiro registro
      </p>

      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <p
            className={`text-3xl font-bold ${positivo ? "text-emerald-700" : "text-rose-600"}`}
          >
            {formatCurrency(saldo.saldoAtual)}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500">
            {positivo ? "▲ Saldo positivo" : "▼ Saldo negativo"}
          </p>
        </div>

        <div className="space-y-1.5 text-sm lg:col-span-1">
          <div className="flex justify-between">
            <span className="text-slate-500">Mensalidades recebidas</span>
            <span className="font-medium text-slate-900">+ {formatCurrency(saldo.receitas)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Despesas lançadas</span>
            <span className="font-medium text-slate-900">− {formatCurrency(saldo.despesasLancadas)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Folha de pagamento</span>
            <span className="font-medium text-slate-900">− {formatCurrency(saldo.folhaPagamento)}</span>
          </div>
        </div>

        <div className="rounded-lg bg-slate-50 p-3 text-sm lg:col-span-1">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Resultado de {mesAtualExtenso()}
          </p>
          <p
            className={`mt-1 text-xl font-bold ${mesPositivo ? "text-emerald-700" : "text-rose-600"}`}
          >
            {formatCurrency(saldo.resultadoMes)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Entradas {formatCurrency(saldo.receitasMes)} • Saídas {formatCurrency(saldo.despesasMes)}
          </p>
        </div>
      </div>
    </div>
  );
}

/* --------------------- Gráfico receita x despesa --------------------- */

export function GraficoMensal({ serie }: { serie: PontoMensal[] }) {
  const [hover, setHover] = useState<number | null>(null);

  const W = 720;
  const H = 260;
  const margem = { top: 16, right: 12, bottom: 28, left: 64 };
  const larguraPlot = W - margem.left - margem.right;
  const alturaPlot = H - margem.top - margem.bottom;

  const maximo = Math.max(1, ...serie.flatMap((p) => [p.receita, p.despesa]));
  // escala "redonda" para as linhas de grade
  const passoBruto = maximo / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(passoBruto)));
  const passo = Math.ceil(passoBruto / magnitude) * magnitude;
  const topo = passo * 4;
  const y = (v: number) => margem.top + alturaPlot - (v / topo) * alturaPlot;

  const larguraGrupo = serie.length ? larguraPlot / serie.length : larguraPlot;
  const larguraBarra = Math.max(4, Math.min(18, (larguraGrupo - 10) / 2));

  const ponto = hover !== null ? serie[hover] : null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Receita × despesa por mês (últimos 12 meses)
          </h2>
          <p className="text-xs text-slate-500">
            Receita = mensalidades pagas • Despesa = despesas lançadas + folha de pagamento
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COR_RECEITA }} />
            Receita
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COR_DESPESA }} />
            Despesa
          </span>
        </div>
      </div>

      {serie.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-400">Sem dados no período.</p>
      ) : (
        <div className="relative">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full"
            role="img"
            aria-label="Gráfico de barras com receita e despesa por mês"
            onMouseLeave={() => setHover(null)}
          >
            {[0, 1, 2, 3, 4].map((i) => {
              const v = passo * i;
              return (
                <g key={i}>
                  <line
                    x1={margem.left}
                    x2={W - margem.right}
                    y1={y(v)}
                    y2={y(v)}
                    stroke={i === 0 ? "#cbd5e1" : "#f1f5f9"}
                  />
                  <text
                    x={margem.left - 8}
                    y={y(v)}
                    textAnchor="end"
                    dominantBaseline="middle"
                    className="fill-slate-400"
                    fontSize="11"
                  >
                    {valorCompacto(v)}
                  </text>
                </g>
              );
            })}

            {serie.map((p, i) => {
              const xGrupo = margem.left + i * larguraGrupo;
              const xCentro = xGrupo + larguraGrupo / 2;
              const xRec = xCentro - larguraBarra - 1;
              const xDesp = xCentro + 1;
              const ativo = hover === null || hover === i;
              const barra = (x: number, v: number, cor: string) => {
                const h = Math.max(0, y(0) - y(v));
                const r = Math.min(4, h / 2, larguraBarra / 2);
                // barra com cantos arredondados só no topo
                const d = `M${x},${y(0)} V${y(0) - h + r} Q${x},${y(0) - h} ${x + r},${y(0) - h} H${x + larguraBarra - r} Q${x + larguraBarra},${y(0) - h} ${x + larguraBarra},${y(0) - h + r} V${y(0)} Z`;
                return <path d={d} fill={cor} opacity={ativo ? 1 : 0.35} />;
              };
              return (
                <g key={p.mes}>
                  {hover === i && (
                    <rect
                      x={xGrupo + 2}
                      y={margem.top}
                      width={larguraGrupo - 4}
                      height={alturaPlot}
                      fill="#f8fafc"
                    />
                  )}
                  {barra(xRec, p.receita, COR_RECEITA)}
                  {barra(xDesp, p.despesa, COR_DESPESA)}
                  <text
                    x={xCentro}
                    y={H - 8}
                    textAnchor="middle"
                    className="fill-slate-500"
                    fontSize="11"
                  >
                    {nomeMes(p.mes, i === 0 || p.mes.endsWith("-01"))}
                  </text>
                  <rect
                    x={xGrupo}
                    y={margem.top}
                    width={larguraGrupo}
                    height={alturaPlot + margem.bottom}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                  />
                </g>
              );
            })}
          </svg>

          {ponto && hover !== null && (
            <div
              className="pointer-events-none absolute top-2 z-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md"
              style={{
                left: `${((margem.left + (hover + 0.5) * larguraGrupo) / W) * 100}%`,
                transform: hover > serie.length / 2 ? "translateX(-105%)" : "translateX(5%)",
              }}
            >
              <p className="mb-1 font-semibold text-slate-900">{nomeMes(ponto.mes, true)}</p>
              <p className="flex items-center gap-1.5 text-slate-700">
                <span className="h-2 w-2 rounded-sm" style={{ background: COR_RECEITA }} />
                Receita: {formatCurrency(ponto.receita)}
              </p>
              <p className="flex items-center gap-1.5 text-slate-700">
                <span className="h-2 w-2 rounded-sm" style={{ background: COR_DESPESA }} />
                Despesa: {formatCurrency(ponto.despesa)}
              </p>
              <p className="mt-1 border-t border-slate-100 pt-1 font-medium text-slate-900">
                Resultado: {formatCurrency(ponto.receita - ponto.despesa)}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------ Ranking de unidades ------------------------ */

export function RankingUnidades({ ranking }: { ranking: RankingUnidade[] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-semibold text-slate-900">Ranking das unidades</h3>
        <Trophy className="h-5 w-5 text-amber-500" />
      </div>
      <p className="mb-3 text-xs text-slate-500">Resultado acumulado (receita − despesa)</p>
      <ol className="space-y-2.5">
        {ranking.map((u, i) => (
          <li
            key={u.id_unidade}
            className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                {i + 1}º
              </span>
              <div>
                <p className="font-medium text-slate-900">{u.unidade}</p>
                <p className="text-xs text-slate-500">
                  Receita {formatCurrency(u.receita)} • Despesa {formatCurrency(u.despesa)}
                </p>
              </div>
            </div>
            <span
              className={`font-semibold ${u.resultado >= 0 ? "text-emerald-700" : "text-rose-600"}`}
            >
              {formatCurrency(u.resultado)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ------------------------ Alunos por instrutor ------------------------ */

export function AlunosPorInstrutor({ instrutores }: { instrutores: InstrutorAlunos[] }) {
  const maximo = Math.max(1, ...instrutores.map((i) => i.total_alunos));
  const total = instrutores.reduce((s, i) => s + i.total_alunos, 0);
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="font-semibold text-slate-900">Alunos por instrutor</h3>
        <GraduationCap className="h-5 w-5 text-emerald-600" />
      </div>
      <p className="mb-3 text-xs text-slate-500">
        {instrutores.length} instrutores • {total} acompanhamentos
      </p>
      {instrutores.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">Nenhum instrutor cadastrado.</p>
      ) : (
        <ul className="max-h-96 space-y-3 overflow-auto pr-1">
          {instrutores.map((i) => (
            <li key={i.id_funcionario} className="text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{i.nome}</p>
                  <p className="truncate text-xs text-slate-500">
                    {i.especialidade ?? "Sem especialidade"} • {i.unidade}
                  </p>
                </div>
                <span className="shrink-0 font-semibold text-slate-900">
                  {i.total_alunos} {i.total_alunos === 1 ? "aluno" : "alunos"}
                </span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-slate-100">
                <div
                  className="h-2 rounded-full bg-emerald-600"
                  style={{ width: `${(i.total_alunos / maximo) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------ Alertas ------------------------------ */

export function AlertaAtrasados({
  quantidade,
  valor,
  lista,
}: {
  quantidade: number;
  valor: number;
  lista: PagamentoAtrasado[];
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="font-semibold text-slate-900">Mensalidades atrasadas</h3>
        <AlertTriangle className="h-5 w-5 text-rose-600" />
      </div>
      <p className="mb-3 text-xs text-slate-500">
        {quantidade} em atraso • {formatCurrency(valor)} a receber
        {quantidade > lista.length ? ` • mostrando as ${lista.length} mais antigas` : ""}
      </p>
      {lista.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">Nenhuma mensalidade atrasada. 👏</p>
      ) : (
        <div className="max-h-96 space-y-2 overflow-auto pr-1">
          {lista.map((p) => (
            <div
              key={p.id_pagamento}
              className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900">{p.aluno}</p>
                <p className="truncate text-xs text-slate-500">
                  {p.plano} • Venceu {formatDateBR(p.data_vencimento)}
                  {p.telefone ? ` • ${p.telefone}` : ""}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold text-slate-900">{formatCurrency(p.valor)}</p>
                <span className="inline-block rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                  {p.dias_atraso} {p.dias_atraso === 1 ? "dia" : "dias"} de atraso
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AlertaContratosVencendo({ lista }: { lista: ContratoVencendo[] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="font-semibold text-slate-900">Contratos vencendo em 30 dias</h3>
        <CalendarClock className="h-5 w-5 text-amber-600" />
      </div>
      <p className="mb-3 text-xs text-slate-500">
        {lista.length} {lista.length === 1 ? "contrato ativo termina" : "contratos ativos terminam"} em breve — bons candidatos para renovação
      </p>
      {lista.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">Nenhum contrato vencendo nos próximos 30 dias.</p>
      ) : (
        <div className="max-h-96 space-y-2 overflow-auto pr-1">
          {lista.map((c) => (
            <div
              key={c.id_contrato}
              className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900">{c.aluno}</p>
                <p className="truncate text-xs text-slate-500">
                  {c.plano} • Termina {formatDateBR(c.data_fim)}
                  {c.telefone ? ` • ${c.telefone}` : ""}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                {c.dias_restantes === 0
                  ? "termina hoje"
                  : `faltam ${c.dias_restantes} ${c.dias_restantes === 1 ? "dia" : "dias"}`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
