"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Pencil, Plus, Trash2 } from "lucide-react";
import { formatCurrency, formatDateBR } from "@/lib/format";
import { Aluno, Contrato, Pagamento, Plano } from "@/types/academia";

export default function PlanosContratosTab({
  onNotify,
}: {
  onNotify: (msg: string, type?: "ok" | "err") => void;
}) {
  const [subTab, setSubTab] = useState<"contratos" | "pagamentos" | "planos">(
    "contratos"
  );
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [totalContratos, setTotalContratos] = useState(0);
  const [pagamentos, setPagamentos] = useState<Pagamento[]>([]);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [recepcionistas, setRecepcionistas] = useState<
    Array<{ id_funcionario: number; funcionario: { nome: string } }>
  >([]);
  const [filtroPagamento, setFiltroPagamento] = useState("pendente");

  // Forms
  const [planoEditId, setPlanoEditId] = useState<number | null>(null);
  const [planoForm, setPlanoForm] = useState({
    nome: "",
    valor_mensal: "",
    duracao_meses: "1",
  });

  const [contratoForm, setContratoForm] = useState({
    id_aluno: "",
    id_plano: "",
    id_recepcionista: "",
    data_inicio: new Date().toISOString().split("T")[0],
    valor_contratado: "",
  });

  const carregar = useCallback(async () => {
    const [resP, resC, resPag, resA] = await Promise.all([
      fetch("/api/planos"),
      fetch("/api/contratos"),
      fetch(`/api/pagamentos?status=${filtroPagamento}`),
      fetch("/api/alunos?simples=1"),
    ]);
    if (resP.ok) setPlanos(await resP.json());
    if (resC.ok) {
      const cJson = await resC.json();
      setContratos(cJson.contratos);
      setTotalContratos(cJson.total ?? cJson.contratos.length);
      setRecepcionistas(cJson.recepcionistas);
    }
    if (resPag.ok) setPagamentos(await resPag.json());
    if (resA.ok) setAlunos(await resA.json());
  }, [filtroPagamento]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // CRUD Planos
  const salvarPlano = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/planos", {
      method: planoEditId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(planoEditId ? { id_plano: planoEditId } : {}),
        ...planoForm,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Erro ao salvar plano", "err");
      return;
    }
    onNotify(planoEditId ? "Plano atualizado!" : "Plano criado!");
    setPlanoEditId(null);
    setPlanoForm({ nome: "", valor_mensal: "", duracao_meses: "1" });
    carregar();
  };

  const excluirPlano = async (id: number) => {
    if (!confirm("Excluir este plano?")) return;
    const res = await fetch(`/api/planos?id=${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Erro ao excluir plano", "err");
      return;
    }
    onNotify("Plano excluído.");
    carregar();
  };

  // Criar Contrato + Parcelas
  const handleSelectPlanoContrato = (idPlanoStr: string) => {
    const p = planos.find((item) => String(item.id_plano) === idPlanoStr);
    setContratoForm({
      ...contratoForm,
      id_plano: idPlanoStr,
      valor_contratado: p
        ? String((Number(p.valor_mensal) * p.duracao_meses).toFixed(2))
        : "",
    });
  };

  const emitirContrato = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/contratos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(contratoForm),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Erro ao emitir contrato", "err");
      return;
    }
    onNotify("Contrato emitido e parcelas geradas automaticamente!");
    setContratoForm({
      ...contratoForm,
      id_aluno: "",
      valor_contratado: "",
    });
    carregar();
  };

  const alterarStatusContrato = async (id_contrato: number, status: string) => {
    const res = await fetch("/api/contratos", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_contrato, status }),
    });
    if (res.ok) {
      onNotify("Status do contrato atualizado.");
      carregar();
    } else {
      const json = await res.json().catch(() => ({}));
      onNotify(json.error || "Erro ao atualizar contrato", "err");
    }
  };

  // Baixar / Alterar Pagamento
  const baixarPagamento = async (p: Pagamento, forma: string) => {
    const res = await fetch("/api/pagamentos", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id_pagamento: p.id_pagamento,
        status: "pago",
        valor_pago: p.valor_pago,
        data_pagamento: new Date().toISOString().split("T")[0],
        forma_pagamento: forma,
      }),
    });
    if (res.ok) {
      onNotify(`Parcela #${p.id_pagamento} baixada (${forma === "pix" ? "Pix" : "Cartão"})!`);
      carregar();
    } else {
      const json = await res.json().catch(() => ({}));
      onNotify(json.error || "Erro ao registrar pagamento", "err");
    }
  };

  const estornarPagamento = async (p: Pagamento) => {
    const res = await fetch("/api/pagamentos", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id_pagamento: p.id_pagamento,
        status: "pendente",
        valor_pago: p.valor_pago,
      }),
    });
    if (res.ok) {
      onNotify(`Parcela #${p.id_pagamento} reaberta como pendente.`);
      carregar();
    } else {
      const json = await res.json().catch(() => ({}));
      onNotify(json.error || "Erro ao reabrir parcela", "err");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Planos, Contratos & Mensalidades
          </h1>
          <p className="text-sm text-slate-500">
            Emissão de contratos com geração automática de parcelas e baixa financeira
          </p>
        </div>

        <div className="flex rounded-lg bg-slate-200/70 p-1">
          {[
            { id: "contratos", label: `Contratos (${totalContratos})` },
            { id: "pagamentos", label: `Mensalidades (${pagamentos.length})` },
            { id: "planos", label: `Planos (${planos.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() =>
                setSubTab(t.id as "contratos" | "pagamentos" | "planos")
              }
              className={`rounded-md px-3.5 py-1.5 text-sm font-semibold transition ${
                subTab === t.id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUB-ABA: CONTRATOS */}
      {subTab === "contratos" && (
        <div className="space-y-6">
          <form
            onSubmit={emitirContrato}
            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-6"
          >
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Aluno *
              </label>
              <select
                required
                value={contratoForm.id_aluno}
                onChange={(e) =>
                  setContratoForm({ ...contratoForm, id_aluno: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Selecione o aluno...</option>
                {alunos.map((a) => (
                  <option key={a.id_aluno} value={a.id_aluno}>
                    {a.nome} ({a.cpf})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Plano *
              </label>
              <select
                required
                value={contratoForm.id_plano}
                onChange={(e) => handleSelectPlanoContrato(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Selecione...</option>
                {planos.map((p) => (
                  <option key={p.id_plano} value={p.id_plano}>
                    {p.nome} ({p.duracao_meses}m)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Recepcionista *
              </label>
              <select
                required
                value={contratoForm.id_recepcionista}
                onChange={(e) =>
                  setContratoForm({
                    ...contratoForm,
                    id_recepcionista: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Selecione...</option>
                {recepcionistas.map((r) => (
                  <option key={r.id_funcionario} value={r.id_funcionario}>
                    {r.funcionario.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Total (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={contratoForm.valor_contratado}
                onChange={(e) =>
                  setContratoForm({
                    ...contratoForm,
                    valor_contratado: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                Emitir
              </button>
            </div>
          </form>

          <p className="text-xs text-slate-500">
            Mostrando os {contratos.length} contratos mais recentes de {totalContratos}. O
            histórico completo de cada aluno está no perfil dele, na aba Alunos.
          </p>
          <div className="max-h-[520px] overflow-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Aluno</th>
                  <th className="px-4 py-3">Plano</th>
                  <th className="px-4 py-3">Vigência</th>
                  <th className="px-4 py-3">Valor Total</th>
                  <th className="px-4 py-3">Recepcionista</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contratos.slice(0, 100).map((c) => (
                  <tr key={c.id_contrato} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      #{c.id_contrato}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {c.aluno?.nome}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{c.plano?.nome}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateBR(c.data_inicio)} → {formatDateBR(c.data_fim)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {formatCurrency(c.valor_contratado)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {c.recepcionista?.funcionario?.nome}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={c.status}
                        onChange={(e) =>
                          alterarStatusContrato(c.id_contrato, e.target.value)
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                      >
                        <option value="ativo">ativo</option>
                        <option value="encerrado">encerrado</option>
                        <option value="cancelado">cancelado</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-ABA: PAGAMENTOS */}
      {subTab === "pagamentos" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-slate-600">Filtrar:</span>
            {["pendente", "pago", "all"].map((st) => (
              <button
                key={st}
                onClick={() => setFiltroPagamento(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${
                  filtroPagamento === st
                    ? "bg-slate-900 text-white"
                    : "border border-slate-300 bg-white text-slate-600"
                }`}
              >
                {st === "all" ? "Todos" : st}
              </button>
            ))}
          </div>

          <div className="max-h-[540px] overflow-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Parcela</th>
                  <th className="px-4 py-3">Aluno / Plano</th>
                  <th className="px-4 py-3">Vencimento</th>
                  <th className="px-4 py-3">Pagamento</th>
                  <th className="px-4 py-3">Valor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Baixa Rápida</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagamentos.map((p) => (
                  <tr key={p.id_pagamento} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      #{p.id_pagamento}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {p.contrato?.aluno?.nome}
                      </p>
                      <p className="text-xs text-slate-400">
                        {p.contrato?.plano?.nome}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateBR(p.data_vencimento)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.data_pagamento
                        ? `${formatDateBR(p.data_pagamento)} (${p.forma_pagamento})`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {formatCurrency(p.valor_pago)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.status === "pago"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.status !== "pago" ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => baixarPagamento(p, "pix")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            PIX
                          </button>
                          <button
                            onClick={() => baixarPagamento(p, "credito")}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Cartão
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => estornarPagamento(p)}
                          className="text-xs text-slate-400 underline hover:text-rose-600"
                        >
                          Reabrir
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-ABA: PLANOS */}
      {subTab === "planos" && (
        <div className="space-y-6">
          <form
            onSubmit={salvarPlano}
            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-4"
          >
            <input
              required
              placeholder="Nome do plano (ex: Anual Gold)"
              value={planoForm.nome}
              onChange={(e) =>
                setPlanoForm({ ...planoForm, nome: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              step="0.01"
              required
              placeholder="Valor mensal (R$)"
              value={planoForm.valor_mensal}
              onChange={(e) =>
                setPlanoForm({ ...planoForm, valor_mensal: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min="1"
              required
              placeholder="Duração (meses)"
              value={planoForm.duracao_meses}
              onChange={(e) =>
                setPlanoForm({ ...planoForm, duracao_meses: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              {planoEditId ? "Atualizar Plano" : "Adicionar Plano"}
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Plano</th>
                  <th className="px-4 py-3">Valor Mensal</th>
                  <th className="px-4 py-3">Duração</th>
                  <th className="px-4 py-3">Contratos</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {planos.map((p) => (
                  <tr key={p.id_plano} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {p.nome}
                    </td>
                    <td className="px-4 py-3 text-emerald-700 font-semibold">
                      {formatCurrency(p.valor_mensal)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {p.duracao_meses} mês(es)
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {p._count?.contrato ?? 0}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => {
                            setPlanoEditId(p.id_plano);
                            setPlanoForm({
                              nome: p.nome,
                              valor_mensal: String(p.valor_mensal),
                              duracao_meses: String(p.duracao_meses),
                            });
                          }}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => excluirPlano(p.id_plano)}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}