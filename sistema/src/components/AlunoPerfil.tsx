"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Dumbbell,
  Mail,
  Phone,
  X,
} from "lucide-react";
import { formatCurrency, formatDateBR } from "@/lib/format";

interface PagamentoPerfil {
  id_pagamento: number;
  data_vencimento: string;
  data_pagamento: string | null;
  valor_pago: number;
  forma_pagamento: string | null;
  status: string;
}

interface ContratoPerfil {
  id_contrato: number;
  data_inicio: string;
  data_fim: string;
  valor_contratado: number;
  status: string;
  plano: { id_plano: number; nome: string; valor_mensal: number; duracao_meses: number };
  recepcionista?: { funcionario: { nome: string } } | null;
  pagamento: PagamentoPerfil[];
}

interface AlunoPerfilData {
  id_aluno: number;
  nome: string;
  cpf: string;
  data_nascimento: string;
  telefone: string | null;
  email: string | null;
  data_cadastro: string;
  frequenta: Array<{
    id_unidade: number;
    data_liberacao: string;
    unidade: { id_unidade: number; nome: string; cidade: string; endereco: string };
  }>;
  contrato: ContratoPerfil[];
  acompanhamento: Array<{
    id_instrutor: number;
    data_inicio: string;
    objetivo: string | null;
    instrutor: {
      cref: string;
      especialidade: string | null;
      funcionario: { nome: string; unidade: { nome: string } };
    };
  }>;
}

type Aba = "geral" | "planos" | "acessos" | "treinos";

const HOJE = () => new Date(new Date().toISOString().split("T")[0] + "T00:00:00.000Z");

function idade(nasc: string) {
  const n = new Date(nasc);
  const h = new Date();
  let i = h.getUTCFullYear() - n.getUTCFullYear();
  if (
    h.getUTCMonth() < n.getUTCMonth() ||
    (h.getUTCMonth() === n.getUTCMonth() && h.getUTCDate() < n.getUTCDate())
  )
    i--;
  return i;
}

function diasEntre(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

function formatCPF(cpf: string) {
  return cpf.length === 11
    ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`
    : cpf;
}

function iniciais(nome: string) {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}

const ESTILO_CONTRATO: Record<string, string> = {
  ativo: "bg-emerald-100 text-emerald-700",
  encerrado: "bg-slate-100 text-slate-600",
  cancelado: "bg-rose-100 text-rose-700",
};

const ESTILO_PAGAMENTO: Record<string, string> = {
  pago: "bg-emerald-100 text-emerald-700",
  pendente: "bg-amber-100 text-amber-700",
  atrasado: "bg-rose-100 text-rose-700",
};

const NOME_FORMA: Record<string, string> = {
  pix: "Pix",
  credito: "Crédito",
  debito: "Débito",
  dinheiro: "Dinheiro",
  boleto: "Boleto",
};

export default function AlunoPerfil({
  idAluno,
  onClose,
}: {
  idAluno: number;
  onClose: () => void;
}) {
  const [aluno, setAluno] = useState<AlunoPerfilData | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>("geral");
  const [aberto, setAberto] = useState<number | null>(null);

  useEffect(() => {
    let ativo = true;
    fetch(`/api/alunos?id=${idAluno}`)
      .then(async (res) => {
        const json = await res.json();
        if (!ativo) return;
        if (!res.ok) setErro(json.error || "Erro ao carregar o perfil");
        else {
          setAluno(json);
          const atual = (json as AlunoPerfilData).contrato.find((c) => c.status === "ativo");
          setAberto(atual?.id_contrato ?? json.contrato[0]?.id_contrato ?? null);
        }
      })
      .catch(() => ativo && setErro("Erro ao carregar o perfil"));
    return () => {
      ativo = false;
    };
  }, [idAluno]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const hoje = HOJE();
  const contratoAtual = aluno?.contrato.find((c) => c.status === "ativo") ?? null;
  const todosPagamentos = aluno?.contrato.flatMap((c) => c.pagamento) ?? [];
  const pagos = todosPagamentos.filter((p) => p.status === "pago");
  const totalPago = pagos.reduce((s, p) => s + Number(p.valor_pago), 0);
  const emAtraso = todosPagamentos.filter(
    (p) =>
      p.status === "atrasado" ||
      (p.status === "pendente" && new Date(p.data_vencimento) < hoje)
  );
  const proxima = todosPagamentos
    .filter((p) => p.status === "pendente" && new Date(p.data_vencimento) >= hoje)
    .sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento))[0];

  const abas: Array<{ id: Aba; label: string; qtd?: number }> = [
    { id: "geral", label: "Visão geral" },
    { id: "planos", label: "Planos e pagamentos", qtd: aluno?.contrato.length },
    { id: "acessos", label: "Acessos", qtd: aluno?.frequenta.length },
    { id: "treinos", label: "Treinos", qtd: aluno?.acompanhamento.length },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {!aluno ? (
          <div className="flex items-center justify-between p-6">
            <p className="text-sm text-slate-500">{erro ?? "Carregando perfil..."}</p>
            <button onClick={onClose} aria-label="Fechar">
              <X className="h-5 w-5 text-slate-400" />
            </button>
          </div>
        ) : (
          <>
            {/* Cabeçalho do perfil */}
            <div className="border-b border-slate-100 bg-slate-50 px-6 pt-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-lg font-bold text-white">
                    {iniciais(aluno.nome)}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{aluno.nome}</h2>
                    <p className="text-xs text-slate-500">
                      Aluno #{aluno.id_aluno} • {idade(aluno.data_nascimento)} anos • CPF{" "}
                      {formatCPF(aluno.cpf)} • Aluno desde {formatDateBR(aluno.data_cadastro)}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                      {aluno.telefone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5" /> {aluno.telefone}
                        </span>
                      )}
                      {aluno.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5" /> {aluno.email}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="hidden flex-col items-end gap-1 sm:flex">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        contratoAtual
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {contratoAtual ? `Plano ${contratoAtual.plano.nome}` : "Sem plano ativo"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        emAtraso.length
                          ? "bg-rose-100 text-rose-700"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {emAtraso.length ? (
                        <>
                          <AlertTriangle className="h-3 w-3" />
                          {emAtraso.length} parcela(s) em atraso
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          Pagamentos em dia
                        </>
                      )}
                    </span>
                  </div>
                  <button onClick={onClose} aria-label="Fechar">
                    <X className="h-5 w-5 text-slate-400 hover:text-slate-700" />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex gap-1 overflow-x-auto">
                {abas.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setAba(a.id)}
                    className={`whitespace-nowrap rounded-t-lg border-b-2 px-4 py-2 text-sm font-medium transition ${
                      aba === a.id
                        ? "border-emerald-600 bg-white text-emerald-700"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {a.label}
                    {a.qtd !== undefined && (
                      <span className="ml-1.5 rounded-full bg-slate-200 px-1.5 text-[11px] text-slate-600">
                        {a.qtd}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-auto p-6 text-sm">
              {/* ------------------- VISÃO GERAL ------------------- */}
              {aba === "geral" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 p-4 md:col-span-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase text-slate-500">
                          Plano atual
                        </span>
                        <CreditCard className="h-4 w-4 text-emerald-600" />
                      </div>
                      {contratoAtual ? (
                        <>
                          <p className="mt-1 text-2xl font-bold text-slate-900">
                            {contratoAtual.plano.nome}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatCurrency(contratoAtual.plano.valor_mensal)}/mês • contrato de{" "}
                            {formatCurrency(contratoAtual.valor_contratado)} •{" "}
                            {formatDateBR(contratoAtual.data_inicio)} a{" "}
                            {formatDateBR(contratoAtual.data_fim)}
                          </p>
                          {(() => {
                            const total = diasEntre(
                              new Date(contratoAtual.data_inicio),
                              new Date(contratoAtual.data_fim)
                            );
                            const usados = Math.min(
                              total,
                              Math.max(0, diasEntre(new Date(contratoAtual.data_inicio), hoje))
                            );
                            const restam = total - usados;
                            return (
                              <div className="mt-3">
                                <div className="h-2 rounded-full bg-slate-100">
                                  <div
                                    className="h-2 rounded-full bg-emerald-600"
                                    style={{ width: `${(usados / Math.max(1, total)) * 100}%` }}
                                  />
                                </div>
                                <p className="mt-1 text-xs text-slate-500">
                                  {restam === 0
                                    ? "Termina hoje"
                                    : `Faltam ${restam} ${restam === 1 ? "dia" : "dias"} para o fim do contrato`}
                                </p>
                              </div>
                            );
                          })()}
                        </>
                      ) : (
                        <p className="mt-2 text-slate-500">
                          Este aluno não tem nenhum contrato ativo no momento.
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4">
                      <span className="text-xs font-semibold uppercase text-slate-500">
                        Próxima mensalidade
                      </span>
                      {proxima ? (
                        <>
                          <p className="mt-1 text-2xl font-bold text-slate-900">
                            {formatCurrency(proxima.valor_pago)}
                          </p>
                          <p className="text-xs text-slate-500">
                            Vence em {formatDateBR(proxima.data_vencimento)}
                          </p>
                        </>
                      ) : (
                        <p className="mt-2 text-slate-500">Nenhuma parcela a vencer.</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    <Indicador rotulo="Total já pago" valor={formatCurrency(totalPago)} />
                    <Indicador
                      rotulo="Em atraso"
                      valor={formatCurrency(emAtraso.reduce((s, p) => s + Number(p.valor_pago), 0))}
                      destaque={emAtraso.length > 0}
                    />
                    <Indicador rotulo="Contratos" valor={String(aluno.contrato.length)} />
                    <Indicador rotulo="Instrutores" valor={String(aluno.acompanhamento.length)} />
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 p-4">
                      <h3 className="mb-2 font-semibold text-slate-900">Unidades liberadas</h3>
                      {aluno.frequenta.length ? (
                        <div className="flex flex-wrap gap-2">
                          {aluno.frequenta.map((f) => (
                            <span
                              key={f.id_unidade}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800"
                            >
                              {f.unidade.nome}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">Nenhuma unidade liberada.</p>
                      )}
                    </div>
                    <div className="rounded-xl border border-slate-200 p-4">
                      <h3 className="mb-2 font-semibold text-slate-900">Objetivos de treino</h3>
                      {aluno.acompanhamento.length ? (
                        <div className="flex flex-wrap gap-2">
                          {Array.from(
                            new Set(aluno.acompanhamento.map((a) => a.objetivo || "Geral"))
                          ).map((o) => (
                            <span
                              key={o}
                              className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-800"
                            >
                              {o}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">Sem acompanhamento.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ------------------- PLANOS E PAGAMENTOS ------------------- */}
              {aba === "planos" && (
                <div className="space-y-3">
                  {aluno.contrato.length === 0 && (
                    <p className="text-slate-400">Nenhum contrato registrado.</p>
                  )}
                  {aluno.contrato.map((c) => {
                    const pagosC = c.pagamento.filter((p) => p.status === "pago");
                    const exp = aberto === c.id_contrato;
                    return (
                      <div key={c.id_contrato} className="rounded-xl border border-slate-200">
                        <button
                          onClick={() => setAberto(exp ? null : c.id_contrato)}
                          className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-slate-50"
                        >
                          <div className="flex items-center gap-3">
                            {exp ? (
                              <ChevronDown className="h-4 w-4 text-slate-400" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-slate-400" />
                            )}
                            <div>
                              <p className="font-semibold text-slate-900">
                                Plano {c.plano.nome}{" "}
                                <span className="font-normal text-slate-400">
                                  • contrato #{c.id_contrato}
                                </span>
                              </p>
                              <p className="text-xs text-slate-500">
                                {formatDateBR(c.data_inicio)} a {formatDateBR(c.data_fim)} •{" "}
                                {pagosC.length}/{c.pagamento.length} parcelas pagas
                                {c.recepcionista ? ` • atendido por ${c.recepcionista.funcionario.nome}` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-3">
                            <span className="font-semibold text-slate-900">
                              {formatCurrency(c.valor_contratado)}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                ESTILO_CONTRATO[c.status] ?? "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {c.status}
                            </span>
                          </div>
                        </button>
                        {exp && (
                          <div className="border-t border-slate-100 px-4 pb-4">
                            <table className="mt-2 w-full text-left text-xs">
                              <thead className="text-slate-500">
                                <tr>
                                  <th className="py-2">Parcela</th>
                                  <th className="py-2">Vencimento</th>
                                  <th className="py-2">Pago em</th>
                                  <th className="py-2">Forma</th>
                                  <th className="py-2 text-right">Valor</th>
                                  <th className="py-2 text-right">Situação</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {c.pagamento.map((p, i) => (
                                  <tr key={p.id_pagamento}>
                                    <td className="py-2 text-slate-500">
                                      {i + 1}/{c.pagamento.length}
                                    </td>
                                    <td className="py-2">{formatDateBR(p.data_vencimento)}</td>
                                    <td className="py-2">{formatDateBR(p.data_pagamento)}</td>
                                    <td className="py-2">
                                      {p.forma_pagamento ? NOME_FORMA[p.forma_pagamento] ?? p.forma_pagamento : "—"}
                                    </td>
                                    <td className="py-2 text-right font-medium">
                                      {formatCurrency(p.valor_pago)}
                                    </td>
                                    <td className="py-2 text-right">
                                      <span
                                        className={`rounded-full px-2 py-0.5 font-medium ${
                                          ESTILO_PAGAMENTO[p.status] ?? "bg-slate-100 text-slate-600"
                                        }`}
                                      >
                                        {p.status}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ------------------- ACESSOS ------------------- */}
              {aba === "acessos" && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Unidades em que o aluno tem acesso liberado (tabela FREQUENTA)
                  </p>
                  {aluno.frequenta.length === 0 && (
                    <p className="text-slate-400">Nenhuma unidade liberada.</p>
                  )}
                  {aluno.frequenta.map((f) => (
                    <div
                      key={f.id_unidade}
                      className="flex items-center justify-between rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50">
                          <Building2 className="h-5 w-5 text-emerald-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{f.unidade.nome}</p>
                          <p className="text-xs text-slate-500">
                            {f.unidade.endereco} • {f.unidade.cidade}
                          </p>
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <p className="inline-flex items-center gap-1 text-slate-600">
                          <CalendarDays className="h-3.5 w-3.5" />
                          Liberado em {formatDateBR(f.data_liberacao)}
                        </p>
                        <p className="text-slate-400">
                          há {Math.max(0, diasEntre(new Date(f.data_liberacao), hoje))} dias
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* ------------------- TREINOS ------------------- */}
              {aba === "treinos" && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Instrutores que acompanham o aluno (tabela ACOMPANHAMENTO)
                  </p>
                  {aluno.acompanhamento.length === 0 && (
                    <p className="text-slate-400">Nenhum instrutor vinculado.</p>
                  )}
                  {aluno.acompanhamento.map((a) => (
                    <div
                      key={a.id_instrutor}
                      className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-50">
                          <Dumbbell className="h-5 w-5 text-sky-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">
                            {a.objetivo || "Treino geral"}
                          </p>
                          <p className="text-xs text-slate-500">
                            Instrutor {a.instrutor.funcionario.nome} • CREF {a.instrutor.cref} •{" "}
                            {a.instrutor.especialidade ?? "Sem especialidade"} •{" "}
                            {a.instrutor.funcionario.unidade.nome}
                          </p>
                        </div>
                      </div>
                      <p className="shrink-0 text-right text-xs text-slate-600">
                        Desde {formatDateBR(a.data_inicio)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Indicador({
  rotulo,
  valor,
  destaque = false,
}: {
  rotulo: string;
  valor: string;
  destaque?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <p className="text-xs font-semibold uppercase text-slate-500">{rotulo}</p>
      <p className={`mt-1 text-lg font-bold ${destaque ? "text-rose-600" : "text-slate-900"}`}>
        {valor}
      </p>
    </div>
  );
}
