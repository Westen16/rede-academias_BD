"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { formatCurrency, formatDateBR, toISODateInput } from "@/lib/format";
import { Funcionario, Unidade } from "@/types/academia";

export default function FuncionariosTab({
  onNotify,
}: {
  onNotify: (msg: string, type?: "ok" | "err") => void;
}) {
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [filtroTipo, setFiltroTipo] = useState("all");
  const [filtroUnidade, setFiltroUnidade] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  const [form, setForm] = useState({
    nome: "",
    cpf: "",
    data_admissao: "2026-01-01",
    salario: "2500",
    tipo: "instrutor" as "recepcionista" | "instrutor" | "gerente",
    id_unidade: "",
    turno: "manha",
    cref: "",
    especialidade: "Musculação",
    inicio_gestao: "2026-01-01",
    bonificacao: "500",
  });

  const carregar = useCallback(async () => {
    const [resF, resU] = await Promise.all([
      fetch(`/api/funcionarios?tipo=${filtroTipo}&id_unidade=${filtroUnidade}`),
      fetch("/api/unidades"),
    ]);
    if (resF.ok) setFuncionarios(await resF.json());
    if (resU.ok) {
      const uJson = await resU.json();
      setUnidades(uJson.unidades);
    }
  }, [filtroTipo, filtroUnidade]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const abrirNovo = () => {
    setEditId(null);
    setForm({
      nome: "",
      cpf: "",
      data_admissao: new Date().toISOString().split("T")[0],
      salario: "2500",
      tipo: "instrutor",
      id_unidade: unidades[0] ? String(unidades[0].id_unidade) : "1",
      turno: "manha",
      cref: "",
      especialidade: "Musculação",
      inicio_gestao: new Date().toISOString().split("T")[0],
      bonificacao: "0",
    });
    setModalOpen(true);
  };

  const abrirEditar = (f: Funcionario) => {
    setEditId(f.id_funcionario);
    setForm({
      nome: f.nome,
      cpf: f.cpf,
      data_admissao: toISODateInput(f.data_admissao),
      salario: String(f.salario),
      tipo: f.tipo,
      id_unidade: String(f.id_unidade),
      turno: f.recepcionista?.turno ?? "manha",
      cref: f.instrutor?.cref ?? "",
      especialidade: f.instrutor?.especialidade ?? "",
      inicio_gestao: f.gerente?.inicio_gestao
        ? toISODateInput(f.gerente.inicio_gestao)
        : toISODateInput(f.data_admissao),
      bonificacao: String(f.gerente?.bonificacao ?? 0),
    });
    setModalOpen(true);
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/funcionarios", {
      method: editId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(editId ? { id_funcionario: editId } : {}),
        ...form,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Erro ao salvar funcionário", "err");
      return;
    }
    onNotify(
      editId
        ? "Funcionário e especialização atualizados!"
        : "Funcionário cadastrado em transação!"
    );
    setModalOpen(false);
    carregar();
  };

  const excluir = async (id: number, nome: string) => {
    if (!confirm(`Excluir o funcionário "${nome}"?`)) return;
    const res = await fetch(`/api/funcionarios?id=${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Erro ao excluir funcionário", "err");
      return;
    }
    onNotify("Funcionário excluído.");
    carregar();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Funcionários ({funcionarios.length})
          </h1>
          <p className="text-sm text-slate-500">
            Especialização total e disjunta (Gerente, Instrutor ou Recepcionista)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">Todos os Cargos</option>
            <option value="gerente">Gerentes</option>
            <option value="instrutor">Instrutores</option>
            <option value="recepcionista">Recepcionistas</option>
          </select>

          <select
            value={filtroUnidade}
            onChange={(e) => setFiltroUnidade(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">Todas as Unidades</option>
            {unidades.map((u) => (
              <option key={u.id_unidade} value={u.id_unidade}>
                {u.nome}
              </option>
            ))}
          </select>

          <button
            onClick={abrirNovo}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Novo Funcionário
          </button>
        </div>
      </div>

      <div className="overflow-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Nome / CPF</th>
              <th className="px-4 py-3">Cargo (Subtipo)</th>
              <th className="px-4 py-3">Detalhes da Especialização</th>
              <th className="px-4 py-3">Unidade</th>
              <th className="px-4 py-3">Salário</th>
              <th className="px-4 py-3">Admissão</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {funcionarios.map((f) => (
              <tr key={f.id_funcionario} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900">{f.nome}</p>
                  <p className="font-mono text-xs text-slate-400">{f.cpf}</p>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      f.tipo === "gerente"
                        ? "bg-purple-100 text-purple-700"
                        : f.tipo === "instrutor"
                        ? "bg-sky-100 text-sky-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {f.tipo}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {f.tipo === "recepcionista" && (
                    <span>Turno: {({ manha: "Manhã", tarde: "Tarde", noite: "Noite" } as Record<string, string>)[f.recepcionista?.turno ?? ""] ?? f.recepcionista?.turno ?? "—"}</span>
                  )}
                  {f.tipo === "instrutor" && (
                    <span>
                      CREF: <strong>{f.instrutor?.cref}</strong> (
                      {f.instrutor?.especialidade || "Geral"})
                    </span>
                  )}
                  {f.tipo === "gerente" && (
                    <span>
                      Gestão desde {formatDateBR(f.gerente?.inicio_gestao)} •
                      Bônus: {formatCurrency(f.gerente?.bonificacao)}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {f.unidade?.nome}
                </td>
                <td className="px-4 py-3 font-medium text-slate-900">
                  {formatCurrency(f.salario)}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {formatDateBR(f.data_admissao)}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      onClick={() => abrirEditar(f)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => excluir(f.id_funcionario, f.nome)}
                      className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editId ? "Editar Funcionário" : "Cadastrar Funcionário"}
              </h2>
              <button onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <form onSubmit={salvar} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nome Completo *
                </label>
                <input
                  required
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    CPF (Único) *
                  </label>
                  <input
                    required
                    value={form.cpf}
                    onChange={(e) => setForm({ ...form, cpf: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Unidade *
                  </label>
                  <select
                    required
                    value={form.id_unidade}
                    onChange={(e) =>
                      setForm({ ...form, id_unidade: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {unidades.map((u) => (
                      <option key={u.id_unidade} value={u.id_unidade}>
                        {u.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Salário (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.salario}
                    onChange={(e) =>
                      setForm({ ...form, salario: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Admissão *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.data_admissao}
                    onChange={(e) =>
                      setForm({ ...form, data_admissao: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Cargo (t,d) *
                  </label>
                  <select
                    value={form.tipo}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tipo: e.target.value as
                          | "recepcionista"
                          | "instrutor"
                          | "gerente",
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="instrutor">Instrutor</option>
                    <option value="recepcionista">Recepcionista</option>
                    <option value="gerente">Gerente</option>
                  </select>
                </div>
              </div>

              {/* Campos Específicos da Especialização */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="mb-3 text-xs font-bold uppercase text-slate-600">
                  Atributos da Subclasse ({form.tipo})
                </p>

                {form.tipo === "recepcionista" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Turno *
                    </label>
                    <select
                      value={form.turno}
                      onChange={(e) =>
                        setForm({ ...form, turno: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="manha">Manhã</option>
                      <option value="tarde">Tarde</option>
                      <option value="noite">Noite</option>
                    </select>
                  </div>
                )}

                {form.tipo === "instrutor" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        CREF (Único) *
                      </label>
                      <input
                        required
                        placeholder="012345-G/MG"
                        value={form.cref}
                        onChange={(e) =>
                          setForm({ ...form, cref: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Especialidade
                      </label>
                      <input
                        placeholder="Musculação, Cross, Pilates..."
                        value={form.especialidade}
                        onChange={(e) =>
                          setForm({ ...form, especialidade: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}

                {form.tipo === "gerente" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Início da Gestão *
                      </label>
                      <input
                        type="date"
                        required
                        value={form.inicio_gestao}
                        onChange={(e) =>
                          setForm({ ...form, inicio_gestao: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Bonificação (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={form.bonificacao}
                        onChange={(e) =>
                          setForm({ ...form, bonificacao: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Salvar Funcionário
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}