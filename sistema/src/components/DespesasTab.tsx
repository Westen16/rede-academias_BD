"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { formatCurrency, formatDateBR, toISODateInput } from "@/lib/format";
import { Despesa, Unidade } from "@/types/academia";

// valores aceitos pela restrição CHECK da tabela despesa
const CATEGORIAS: Array<{ valor: string; rotulo: string }> = [
  { valor: "aluguel", rotulo: "Aluguel" },
  { valor: "energia", rotulo: "Energia" },
  { valor: "agua", rotulo: "Água" },
  { valor: "manutencao", rotulo: "Manutenção" },
  { valor: "limpeza", rotulo: "Limpeza" },
  { valor: "marketing", rotulo: "Marketing" },
  { valor: "equipamento", rotulo: "Equipamento" },
  { valor: "outros", rotulo: "Outros" },
];
const ROTULO_CATEGORIA = Object.fromEntries(CATEGORIAS.map((c) => [c.valor, c.rotulo]));
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const formVazio = () => ({
  id_unidade: "1",
  descricao: "",
  categoria: "manutencao",
  valor: "",
  data_despesa: new Date().toISOString().split("T")[0],
});

export default function DespesasTab({
  onNotify,
}: {
  onNotify: (msg: string, type?: "ok" | "err") => void;
}) {
  const [todas, setTodas] = useState<Despesa[]>([]);
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [filtroUnidade, setFiltroUnidade] = useState("all");
  const [filtroCategoria, setFiltroCategoria] = useState("all");
  const [filtroAno, setFiltroAno] = useState("all");
  const [filtroMes, setFiltroMes] = useState("all");
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(formVazio);

  const carregar = useCallback(async () => {
    const [resD, resU] = await Promise.all([
      fetch(`/api/despesas?id_unidade=all`),
      fetch("/api/unidades"),
    ]);
    if (resD.ok) setTodas(await resD.json());
    if (resU.ok) {
      const uJson = await resU.json();
      setUnidades(uJson.unidades);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const anos = useMemo(
    () =>
      Array.from(new Set(todas.map((d) => d.data_despesa.slice(0, 4)))).sort().reverse(),
    [todas]
  );

  // despesas dentro do período escolhido (todas as unidades)
  const noPeriodo = useMemo(
    () =>
      todas.filter((d) => {
        if (filtroAno !== "all" && d.data_despesa.slice(0, 4) !== filtroAno) return false;
        if (filtroMes !== "all" && Number(d.data_despesa.slice(5, 7)) !== Number(filtroMes))
          return false;
        return true;
      }),
    [todas, filtroAno, filtroMes]
  );

  const totalPeriodo = noPeriodo.reduce((s, d) => s + Number(d.valor), 0);

  const porUnidade = useMemo(
    () =>
      unidades.map((u) => {
        const lista = noPeriodo.filter((d) => d.id_unidade === u.id_unidade);
        const total = lista.reduce((s, d) => s + Number(d.valor), 0);
        const cats: Record<string, number> = {};
        lista.forEach((d) => (cats[d.categoria] = (cats[d.categoria] ?? 0) + Number(d.valor)));
        const maior = Object.entries(cats).sort((a, b) => b[1] - a[1])[0];
        return { unidade: u, total, qtd: lista.length, maior };
      }),
    [unidades, noPeriodo]
  );

  // despesas da unidade selecionada (ou todas) — base do detalhamento por categoria
  const daUnidade = noPeriodo.filter(
    (d) => filtroUnidade === "all" || String(d.id_unidade) === filtroUnidade
  );
  const totalUnidade = daUnidade.reduce((s, d) => s + Number(d.valor), 0);
  const porCategoria = CATEGORIAS.map((c) => {
    const lista = daUnidade.filter((d) => d.categoria === c.valor);
    return { ...c, total: lista.reduce((s, d) => s + Number(d.valor), 0), qtd: lista.length };
  })
    .filter((c) => c.qtd > 0)
    .sort((a, b) => b.total - a.total);
  const maiorCategoria = Math.max(1, ...porCategoria.map((c) => c.total));

  const visiveis = daUnidade.filter(
    (d) => filtroCategoria === "all" || d.categoria === filtroCategoria
  );
  const totalVisiveis = visiveis.reduce((s, d) => s + Number(d.valor), 0);
  const nomeUnidadeFiltro =
    filtroUnidade === "all"
      ? "Todas as unidades"
      : unidades.find((u) => String(u.id_unidade) === filtroUnidade)?.nome ?? "";

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/despesas", {
      method: editId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(editId ? { id_despesa: editId } : {}),
        ...form,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Erro ao salvar despesa", "err");
      return;
    }
    onNotify(editId ? "Despesa atualizada!" : "Despesa lançada!");
    setEditId(null);
    setForm({ ...form, descricao: "", valor: "" });
    carregar();
  };

  const excluir = async (id: number) => {
    if (!confirm("Remover esta despesa do banco?")) return;
    const res = await fetch(`/api/despesas?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      onNotify("Despesa excluída.");
      carregar();
    } else {
      const json = await res.json().catch(() => ({}));
      onNotify(json.error || "Erro ao excluir despesa", "err");
    }
  };

  const cancelarEdicao = () => {
    setEditId(null);
    setForm(formVazio());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Despesas Operacionais</h1>
          <p className="text-sm text-slate-500">
            Custos separados por unidade (impactam{" "}
            <code className="text-emerald-700">vw_despesa_mensal</code> e{" "}
            <code className="text-emerald-700">vw_lucro_mensal</code>)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filtroAno}
            onChange={(e) => setFiltroAno(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">Todos os anos</option>
            {anos.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={filtroMes}
            onChange={(e) => setFiltroMes(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">Todos os meses</option>
            {MESES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Total de cada unidade (clique para ver só ela) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <button
          onClick={() => setFiltroUnidade("all")}
          className={`rounded-xl border p-5 text-left shadow-sm transition ${
            filtroUnidade === "all"
              ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <p className="text-xs font-semibold uppercase text-slate-500">Toda a rede</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{formatCurrency(totalPeriodo)}</p>
          <p className="text-xs text-slate-400">{noPeriodo.length} lançamentos</p>
        </button>
        {porUnidade.map((p) => {
          const ativo = filtroUnidade === String(p.unidade.id_unidade);
          return (
            <button
              key={p.unidade.id_unidade}
              onClick={() => setFiltroUnidade(ativo ? "all" : String(p.unidade.id_unidade))}
              className={`rounded-xl border p-5 text-left shadow-sm transition ${
                ativo
                  ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  {p.unidade.nome}
                </p>
                <Building2 className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-1 text-2xl font-bold text-slate-900">{formatCurrency(p.total)}</p>
              <p className="text-xs text-slate-400">
                {p.qtd} lançamentos •{" "}
                {totalPeriodo ? Math.round((p.total / totalPeriodo) * 100) : 0}% da rede
              </p>
              {p.maior && (
                <p className="mt-1 text-xs text-slate-500">
                  Maior gasto: {ROTULO_CATEGORIA[p.maior[0]] ?? p.maior[0]}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Detalhamento por categoria */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold text-slate-900">
            Despesas por categoria — {nomeUnidadeFiltro}
          </h2>
          <span className="text-sm text-slate-500">
            Total: <strong className="text-slate-900">{formatCurrency(totalUnidade)}</strong>
          </span>
        </div>
        {porCategoria.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-400">Nenhuma despesa no período.</p>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2">
            {porCategoria.map((c) => {
              const ativo = filtroCategoria === c.valor;
              return (
                <button
                  key={c.valor}
                  onClick={() => setFiltroCategoria(ativo ? "all" : c.valor)}
                  className={`rounded-lg p-2 text-left text-sm transition ${
                    ativo ? "bg-emerald-50 ring-1 ring-emerald-600" : "hover:bg-slate-50"
                  }`}
                  title="Clique para listar só esta categoria"
                >
                  <div className="flex justify-between">
                    <span className="font-medium text-slate-800">
                      {c.rotulo}{" "}
                      <span className="text-xs font-normal text-slate-400">({c.qtd})</span>
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(c.total)}{" "}
                      <span className="text-xs font-normal text-slate-400">
                        {totalUnidade ? Math.round((c.total / totalUnidade) * 100) : 0}%
                      </span>
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-rose-600"
                      style={{ width: `${(c.total / maiorCategoria) * 100}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Lançar / editar */}
      <form
        onSubmit={salvar}
        className={`grid grid-cols-1 gap-3 rounded-xl border bg-white p-5 shadow-sm md:grid-cols-7 ${
          editId ? "border-amber-300" : "border-slate-200"
        }`}
      >
        <p className="text-sm font-semibold text-slate-900 md:col-span-7">
          {editId ? `Editando despesa #${editId}` : "Lançar nova despesa"}
        </p>
        <select
          value={form.id_unidade}
          onChange={(e) => setForm({ ...form, id_unidade: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {unidades.map((u) => (
            <option key={u.id_unidade} value={u.id_unidade}>
              {u.nome}
            </option>
          ))}
        </select>

        <input
          required
          placeholder="Descrição (ex: Conta de energia)"
          value={form.descricao}
          onChange={(e) => setForm({ ...form, descricao: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2"
        />

        <select
          value={form.categoria}
          onChange={(e) => setForm({ ...form, categoria: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {CATEGORIAS.map((c) => (
            <option key={c.valor} value={c.valor}>
              {c.rotulo}
            </option>
          ))}
        </select>

        <input
          type="number"
          step="0.01"
          min="0.01"
          required
          placeholder="Valor (R$)"
          value={form.valor}
          onChange={(e) => setForm({ ...form, valor: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />

        <input
          type="date"
          required
          value={form.data_despesa}
          onChange={(e) => setForm({ ...form, data_despesa: e.target.value })}
          className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
        />

        <div className="flex gap-2">
          <button
            type="submit"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            {editId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editId ? "Salvar" : "Lançar"}
          </button>
          {editId && (
            <button
              type="button"
              onClick={cancelarEdicao}
              className="rounded-lg border border-slate-300 px-2 text-slate-600"
              title="Cancelar edição"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>

      <div>
        <p className="mb-2 text-sm text-slate-600">
          {visiveis.length} despesa(s) • {nomeUnidadeFiltro}
          {filtroCategoria !== "all" && ` • ${ROTULO_CATEGORIA[filtroCategoria]}`} • total{" "}
          <strong className="text-slate-900">{formatCurrency(totalVisiveis)}</strong>
          {filtroCategoria !== "all" && (
            <button
              onClick={() => setFiltroCategoria("all")}
              className="ml-2 text-xs text-emerald-700 underline"
            >
              mostrar todas as categorias
            </button>
          )}
        </p>
        <div className="max-h-[540px] overflow-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Unidade</th>
                <th className="px-4 py-3">Descrição</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Valor</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visiveis.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Nenhuma despesa encontrada com esses filtros.
                  </td>
                </tr>
              )}
              {visiveis.map((d) => (
                <tr
                  key={d.id_despesa}
                  className={editId === d.id_despesa ? "bg-amber-50" : "hover:bg-slate-50"}
                >
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {formatDateBR(d.data_despesa)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{d.unidade?.nome}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{d.descricao}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700">
                      {ROTULO_CATEGORIA[d.categoria] ?? d.categoria}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-rose-600">
                    {formatCurrency(d.valor)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        onClick={() => {
                          setEditId(d.id_despesa);
                          setForm({
                            id_unidade: String(d.id_unidade),
                            descricao: d.descricao,
                            categoria: d.categoria,
                            valor: String(d.valor),
                            data_despesa: toISODateInput(d.data_despesa),
                          });
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600"
                        title="Editar"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => excluir(d.id_despesa)}
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-600"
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
      </div>
    </div>
  );
}
