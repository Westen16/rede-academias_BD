"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { formatDateBR, toISODateInput } from "@/lib/format";
import { Aluno, Unidade } from "@/types/academia";
import AlunoPerfil from "@/components/AlunoPerfil";

interface AlunoLista extends Aluno {
  plano_atual: { id_contrato: number; nome: string; data_fim: string } | null;
  _count?: { contrato: number; acompanhamento: number };
}

interface ResumoPlano {
  id_plano: number | "sem";
  nome: string;
  total: number;
}

const COR_PLANO: Record<string, string> = {
  Mensal: "bg-sky-100 text-sky-800",
  Trimestral: "bg-violet-100 text-violet-800",
  Anual: "bg-emerald-100 text-emerald-800",
};

export default function AlunosTab({
  onNotify,
}: {
  onNotify: (msg: string, type?: "ok" | "err") => void;
}) {
  const [alunos, setAlunos] = useState<AlunoLista[]>([]);
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [filtroUnidade, setFiltroUnidade] = useState("all");
  const [filtroPlano, setFiltroPlano] = useState("all");
  const [pagina, setPagina] = useState(1);
  const [info, setInfo] = useState({ total: 0, paginas: 1, tamanhoPagina: 50 });
  const [resumoPlanos, setResumoPlanos] = useState<ResumoPlano[]>([]);
  const [modalForm, setModalForm] = useState(false);
  const [perfilId, setPerfilId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({
    nome: "",
    cpf: "",
    data_nascimento: "",
    telefone: "",
    email: "",
    id_unidade_inicial: "",
  });

  // espera o usuário parar de digitar antes de buscar
  useEffect(() => {
    const t = setTimeout(() => {
      setBuscaAplicada(busca);
      setPagina(1);
    }, 350);
    return () => clearTimeout(t);
  }, [busca]);

  const carregar = useCallback(async () => {
    const params = new URLSearchParams({
      q: buscaAplicada,
      id_unidade: filtroUnidade,
      plano: filtroPlano,
      pagina: String(pagina),
    });
    const [resA, resU] = await Promise.all([
      fetch(`/api/alunos?${params}`),
      fetch("/api/unidades"),
    ]);
    if (resA.ok) {
      const json = await resA.json();
      setAlunos(json.alunos);
      setResumoPlanos(json.resumoPlanos);
      setInfo({ total: json.total, paginas: json.paginas, tamanhoPagina: json.tamanhoPagina });
    } else {
      const json = await resA.json().catch(() => ({}));
      onNotify(json.error || "Erro ao carregar alunos", "err");
    }
    if (resU.ok) {
      const uJson = await resU.json();
      setUnidades(uJson.unidades);
    }
  }, [buscaAplicada, filtroUnidade, filtroPlano, pagina, onNotify]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const totalComFiltros = resumoPlanos.reduce((s, r) => s + r.total, 0);
  const inicio = info.total === 0 ? 0 : (pagina - 1) * info.tamanhoPagina + 1;
  const fim = Math.min(info.total, pagina * info.tamanhoPagina);

  const abrirNovo = () => {
    setEditId(null);
    setForm({
      nome: "",
      cpf: "",
      data_nascimento: "2000-01-01",
      telefone: "",
      email: "",
      id_unidade_inicial: unidades[0] ? String(unidades[0].id_unidade) : "",
    });
    setModalForm(true);
  };

  const abrirEditar = (a: Aluno) => {
    setEditId(a.id_aluno);
    setForm({
      nome: a.nome,
      cpf: a.cpf,
      data_nascimento: toISODateInput(a.data_nascimento),
      telefone: a.telefone ?? "",
      email: a.email ?? "",
      id_unidade_inicial: "",
    });
    setModalForm(true);
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/alunos", {
      method: editId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(editId ? { id_aluno: editId } : {}),
        ...form,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Erro ao salvar aluno", "err");
      return;
    }
    onNotify(editId ? "Dados do aluno atualizados!" : "Aluno cadastrado!");
    setModalForm(false);
    carregar();
  };

  const excluir = async (id: number, nome: string) => {
    if (!confirm(`Excluir o aluno "${nome}" e seus registros dependentes?`))
      return;
    const res = await fetch(`/api/alunos?id=${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Erro ao excluir aluno", "err");
      return;
    }
    onNotify("Aluno removido.");
    carregar();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Alunos ({info.total})</h1>
          <p className="text-sm text-slate-500">
            Busque um aluno e clique em <strong>Perfil</strong> para ver plano, pagamentos,
            acessos e treinos
          </p>
        </div>

        <button
          onClick={abrirNovo}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Novo Aluno
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            placeholder="Buscar por nome, CPF ou e-mail..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-72 rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <select
          value={filtroUnidade}
          onChange={(e) => {
            setFiltroUnidade(e.target.value);
            setPagina(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">Todas as unidades</option>
          {unidades.map((u) => (
            <option key={u.id_unidade} value={u.id_unidade}>
              {u.nome}
            </option>
          ))}
        </select>
        <select
          value={filtroPlano}
          onChange={(e) => {
            setFiltroPlano(e.target.value);
            setPagina(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">Todos os planos</option>
          {resumoPlanos.map((r) => (
            <option key={String(r.id_plano)} value={String(r.id_plano)}>
              {r.id_plano === "sem" ? r.nome : `Plano ${r.nome}`}
            </option>
          ))}
        </select>
      </div>

      {/* Alunos por plano (clique para filtrar) */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {resumoPlanos.map((r) => {
          const ativo = filtroPlano === String(r.id_plano);
          return (
            <button
              key={String(r.id_plano)}
              onClick={() => {
                setFiltroPlano(ativo ? "all" : String(r.id_plano));
                setPagina(1);
              }}
              className={`rounded-xl border p-4 text-left shadow-sm transition ${
                ativo
                  ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <p className="text-xs font-semibold uppercase text-slate-500">
                {r.id_plano === "sem" ? r.nome : `Plano ${r.nome}`}
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{r.total}</p>
              <p className="text-xs text-slate-400">
                {totalComFiltros
                  ? `${Math.round((r.total / totalComFiltros) * 100)}% dos alunos`
                  : "—"}
              </p>
            </button>
          );
        })}
      </div>

      <div className="max-h-[600px] overflow-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Nome / E-mail</th>
              <th className="px-4 py-3">CPF</th>
              <th className="px-4 py-3">Telefone</th>
              <th className="px-4 py-3">Unidades</th>
              <th className="px-4 py-3">Plano atual</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {alunos.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                  Nenhum aluno encontrado com esses filtros.
                </td>
              </tr>
            )}
            {alunos.map((a) => (
              <tr key={a.id_aluno} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs text-slate-500">
                  #{a.id_aluno}
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => setPerfilId(a.id_aluno)}
                    className="text-left font-semibold text-slate-900 hover:text-emerald-700 hover:underline"
                  >
                    {a.nome}
                  </button>
                  <p className="text-xs text-slate-400">{a.email || "Sem e-mail"}</p>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">
                  {a.cpf}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {a.telefone || "—"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {a.frequenta?.map((f) => (
                      <span
                        key={f.id_unidade}
                        className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                      >
                        {f.unidade.nome}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {a.plano_atual ? (
                    <div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          COR_PLANO[a.plano_atual.nome] ?? "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {a.plano_atual.nome}
                      </span>
                      <p className="mt-1 text-[11px] text-slate-400">
                        até {formatDateBR(a.plano_atual.data_fim)}
                      </p>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">Sem plano ativo</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      onClick={() => setPerfilId(a.id_aluno)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                      title="Ver perfil do aluno"
                    >
                      <UserRound className="h-4 w-4" />
                      Perfil
                    </button>
                    <button
                      onClick={() => abrirEditar(a)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                      title="Editar"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => excluir(a.id_aluno, a.nome)}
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

      {/* Paginação */}
      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>
          Mostrando {inicio}–{fim} de {info.total} alunos
        </span>
        <div className="flex items-center gap-2">
          <button
            disabled={pagina <= 1}
            onClick={() => setPagina((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Anterior
          </button>
          <span>
            Página {pagina} de {info.paginas}
          </span>
          <button
            disabled={pagina >= info.paginas}
            onClick={() => setPagina((p) => Math.min(info.paginas, p + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 disabled:opacity-40"
          >
            Próxima <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Modal Criar / Editar Aluno */}
      {modalForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editId ? "Editar Aluno" : "Cadastrar Novo Aluno"}
              </h2>
              <button onClick={() => setModalForm(false)}>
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
                    placeholder="000.000.000-00"
                    value={form.cpf}
                    onChange={(e) => setForm({ ...form, cpf: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Data de Nascimento *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.data_nascimento}
                    onChange={(e) =>
                      setForm({ ...form, data_nascimento: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    E-mail
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {!editId && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Liberar Acesso Inicial na Unidade
                  </label>
                  <select
                    value={form.id_unidade_inicial}
                    onChange={(e) =>
                      setForm({ ...form, id_unidade_inicial: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">— Nenhuma no momento —</option>
                    {unidades.map((u) => (
                      <option key={u.id_unidade} value={u.id_unidade}>
                        {u.nome}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Salvar Aluno
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Perfil completo do aluno */}
      {perfilId !== null && (
        <AlunoPerfil idAluno={perfilId} onClose={() => setPerfilId(null)} />
      )}
    </div>
  );
}