"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Pencil, Plus, Trash2, X } from "lucide-react";
import { GerenteOption, Unidade } from "@/types/academia";

export default function UnidadesTab({
  onNotify,
}: {
  onNotify: (msg: string, type?: "ok" | "err") => void;
}) {
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [gerentes, setGerentes] = useState<GerenteOption[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({
    nome: "",
    endereco: "",
    cidade: "",
    telefone: "",
    id_gerente: "",
  });

  const carregar = useCallback(async () => {
    const res = await fetch("/api/unidades");
    const json = await res.json();
    if (res.ok) {
      setUnidades(json.unidades);
      setGerentes(json.gerentes);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const abrirNovo = () => {
    setEditId(null);
    setForm({ nome: "", endereco: "", cidade: "", telefone: "", id_gerente: "" });
    setModalOpen(true);
  };

  const abrirEditar = (u: Unidade) => {
    setEditId(u.id_unidade);
    setForm({
      nome: u.nome,
      endereco: u.endereco,
      cidade: u.cidade,
      telefone: u.telefone ?? "",
      id_gerente: u.id_gerente ? String(u.id_gerente) : "",
    });
    setModalOpen(true);
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    const method = editId ? "PUT" : "POST";
    const res = await fetch("/api/unidades", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(editId ? { id_unidade: editId } : {}),
        ...form,
        id_gerente: form.id_gerente ? Number(form.id_gerente) : null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Erro ao salvar unidade", "err");
      return;
    }
    onNotify(editId ? "Unidade atualizada!" : "Unidade criada!");
    setModalOpen(false);
    carregar();
  };

  const excluir = async (id: number, nome: string) => {
    if (!confirm(`Deseja realmente excluir a unidade "${nome}"?`)) return;
    const res = await fetch(`/api/unidades?id=${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Erro ao excluir unidade", "err");
      return;
    }
    onNotify("Unidade removida com sucesso.");
    carregar();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Unidades da Rede
          </h1>
          <p className="text-sm text-slate-500">
            Gerencie endereços, contatos e o gerente responsável (relacionamento 1:1 único)
          </p>
        </div>
        <button
          onClick={abrirNovo}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Nova Unidade
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Unidade</th>
              <th className="px-4 py-3">Endereço / Cidade</th>
              <th className="px-4 py-3">Telefone</th>
              <th className="px-4 py-3">Gerente Responsável</th>
              <th className="px-4 py-3">Totais</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {unidades.map((u) => (
              <tr key={u.id_unidade} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs text-slate-500">
                  #{u.id_unidade}
                </td>
                <td className="px-4 py-3 font-semibold text-slate-900">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-emerald-600" />
                    {u.nome}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {u.endereco} — {u.cidade}
                </td>
                <td className="px-4 py-3 text-slate-600">{u.telefone || "—"}</td>
                <td className="px-4 py-3">
                  {u.gerente ? (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                      {u.gerente.funcionario.nome}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Não atribuído</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {u._count?.frequenta ?? 0} alunos • {u._count?.funcionario ?? 0}{" "}
                  func.
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-2">
                    <button
                      onClick={() => abrirEditar(u)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                      title="Editar"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => excluir(u.id_unidade, u.nome)}
                      className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Excluir"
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
                {editId ? "Editar Unidade" : "Cadastrar Unidade"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={salvar} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nome da Unidade *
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
                    Cidade *
                  </label>
                  <input
                    required
                    value={form.cidade}
                    onChange={(e) => setForm({ ...form, cidade: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Telefone
                  </label>
                  <input
                    value={form.telefone}
                    onChange={(e) =>
                      setForm({ ...form, telefone: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Endereço Completo *
                </label>
                <input
                  required
                  value={form.endereco}
                  onChange={(e) =>
                    setForm({ ...form, endereco: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Gerente Responsável (UK — 1 por unidade)
                </label>
                <select
                  value={form.id_gerente}
                  onChange={(e) =>
                    setForm({ ...form, id_gerente: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">— Nenhum gerente vinculado —</option>
                  {gerentes.map((g) => (
                    <option key={g.id_funcionario} value={g.id_funcionario}>
                      {g.funcionario.nome}
                      {g.unidade && g.unidade.id_unidade !== editId
                        ? ` (Gerencia: ${g.unidade.nome})`
                        : ""}
                    </option>
                  ))}
                </select>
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
                  Salvar no Banco
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}