"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { formatDateBR } from "@/lib/format";
import { Aluno, Unidade } from "@/types/academia";

export default function VinculosTab({
  onNotify,
}: {
  onNotify: (msg: string, type?: "ok" | "err") => void;
}) {
  const [frequentas, setFrequentas] = useState<
    Array<{
      id_aluno: number;
      id_unidade: number;
      data_liberacao: string;
      aluno: { nome: string; cpf: string };
      unidade: { nome: string };
    }>
  >([]);
  const [acompanhamentos, setAcompanhamentos] = useState<
    Array<{
      id_instrutor: number;
      id_aluno: number;
      data_inicio: string;
      objetivo: string | null;
      aluno: { nome: string };
      instrutor: { cref: string; funcionario: { nome: string } };
    }>
  >([]);
  const [instrutores, setInstrutores] = useState<
    Array<{ id_funcionario: number; cref: string; funcionario: { nome: string } }>
  >([]);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [unidades, setUnidades] = useState<Unidade[]>([]);

  const [freqForm, setFreqForm] = useState({ id_aluno: "", id_unidade: "" });
  const [acompForm, setAcompForm] = useState({
    id_instrutor: "",
    id_aluno: "",
    objetivo: "Hipertrofia",
  });

  const carregar = useCallback(async () => {
    const [resV, resA, resU] = await Promise.all([
      fetch("/api/vinculos"),
      fetch("/api/alunos?simples=1"),
      fetch("/api/unidades"),
    ]);
    if (resV.ok) {
      const v = await resV.json();
      setFrequentas(v.frequentas);
      setAcompanhamentos(v.acompanhamentos);
      setInstrutores(v.instrutores);
    }
    if (resA.ok) setAlunos(await resA.json());
    if (resU.ok) {
      const u = await resU.json();
      setUnidades(u.unidades);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const addFrequenta = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/vinculos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo: "frequenta", ...freqForm }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Vínculo já existente ou inválido", "err");
      return;
    }
    onNotify("Acesso do aluno liberado na unidade!");
    carregar();
  };

  const delFrequenta = async (id_aluno: number, id_unidade: number) => {
    const res = await fetch(
      `/api/vinculos?tipo=frequenta&id_aluno=${id_aluno}&id_unidade=${id_unidade}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      onNotify("Acesso revogado.");
      carregar();
    }
  };

  const addAcomp = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/vinculos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo: "acompanhamento", ...acompForm }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || "Erro ao vincular instrutor", "err");
      return;
    }
    onNotify("Acompanhamento de instrutor registrado!");
    carregar();
  };

  const delAcomp = async (id_instrutor: number, id_aluno: number) => {
    const res = await fetch(
      `/api/vinculos?tipo=acompanhamento&id_instrutor=${id_instrutor}&id_aluno=${id_aluno}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      onNotify("Acompanhamento removido.");
      carregar();
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Acessos & Acompanhamento Técnico (Relacionamentos N:M)
        </h1>
        <p className="text-sm text-slate-500">
          Gestão direta das tabelas associativas{" "}
          <code className="text-emerald-700">FREQUENTA</code> e{" "}
          <code className="text-emerald-700">ACOMPANHAMENTO</code>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* FREQUENTA */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Liberação de Unidades (FREQUENTA — {frequentas.length})
          </h2>

          <form onSubmit={addFrequenta} className="flex flex-wrap gap-2">
            <select
              required
              value={freqForm.id_aluno}
              onChange={(e) =>
                setFreqForm({ ...freqForm, id_aluno: e.target.value })
              }
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Aluno...</option>
              {alunos.map((a) => (
                <option key={a.id_aluno} value={a.id_aluno}>
                  {a.nome}
                </option>
              ))}
            </select>

            <select
              required
              value={freqForm.id_unidade}
              onChange={(e) =>
                setFreqForm({ ...freqForm, id_unidade: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Unidade...</option>
              {unidades.map((u) => (
                <option key={u.id_unidade} value={u.id_unidade}>
                  {u.nome}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Liberar
            </button>
          </form>

          <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Aluno</th>
                  <th className="px-3 py-2.5">Unidade</th>
                  <th className="px-3 py-2.5">Liberação</th>
                  <th className="px-3 py-2.5 text-right">Remover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {frequentas.slice(0, 80).map((f) => (
                  <tr key={`${f.id_aluno}-${f.id_unidade}`}>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {f.aluno.nome}
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {f.unidade.nome}
                    </td>
                    <td className="px-3 py-2 text-slate-500">
                      {formatDateBR(f.data_liberacao)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        onClick={() => delFrequenta(f.id_aluno, f.id_unidade)}
                        className="text-rose-600 hover:text-rose-800"
                      >
                        <Trash2 className="inline h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ACOMPANHAMENTO */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Instrutor × Aluno (ACOMPANHAMENTO — {acompanhamentos.length})
          </h2>

          <form onSubmit={addAcomp} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select
              required
              value={acompForm.id_instrutor}
              onChange={(e) =>
                setAcompForm({ ...acompForm, id_instrutor: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Instrutor...</option>
              {instrutores.map((i) => (
                <option key={i.id_funcionario} value={i.id_funcionario}>
                  {i.funcionario.nome}
                </option>
              ))}
            </select>

            <select
              required
              value={acompForm.id_aluno}
              onChange={(e) =>
                setAcompForm({ ...acompForm, id_aluno: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Aluno...</option>
              {alunos.map((a) => (
                <option key={a.id_aluno} value={a.id_aluno}>
                  {a.nome}
                </option>
              ))}
            </select>

            <div className="flex gap-1.5">
              <input
                placeholder="Objetivo"
                value={acompForm.objetivo}
                onChange={(e) =>
                  setAcompForm({ ...acompForm, objetivo: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </form>

          <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Instrutor</th>
                  <th className="px-3 py-2.5">Aluno</th>
                  <th className="px-3 py-2.5">Objetivo</th>
                  <th className="px-3 py-2.5 text-right">Remover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {acompanhamentos.slice(0, 80).map((ac) => (
                  <tr key={`${ac.id_instrutor}-${ac.id_aluno}`}>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {ac.instrutor.funcionario.nome}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {ac.aluno.nome}
                    </td>
                    <td className="px-3 py-2 text-slate-500">
                      {ac.objetivo || "—"}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        onClick={() => delAcomp(ac.id_instrutor, ac.id_aluno)}
                        className="text-rose-600 hover:text-rose-800"
                      >
                        <Trash2 className="inline h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}