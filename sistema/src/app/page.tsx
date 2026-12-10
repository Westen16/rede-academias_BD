"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  Dumbbell,
  FileSpreadsheet,
  LayoutDashboard,
  Link2,
  LogOut,
  Receipt,
  UserCheck,
  Users,
} from "lucide-react";
import DashboardTab from "@/components/DashboardTab";
import UnidadesTab from "@/components/UnidadesTab";
import AlunosTab from "@/components/AlunosTab";
import FuncionariosTab from "@/components/FuncionariosTab";
import PlanosContratosTab from "@/components/PlanosContratosTab";
import DespesasTab from "@/components/DespesasTab";
import VinculosTab from "@/components/VinculosTab";
import { SessionUser } from "@/types/academia";

type TabId =
  | "dashboard"
  | "unidades"
  | "alunos"
  | "funcionarios"
  | "contratos"
  | "despesas"
  | "vinculos";

export default function HomePage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loginInput, setLoginInput] = useState("Ian");
  const [senhaInput, setSenhaInput] = useState("12345678");
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [toast, setToast] = useState<{
    msg: string;
    type: "ok" | "err";
  } | null>(null);

  const notify = useCallback((msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    fetch("/api/auth")
      .then((r) => r.json())
      .then((d) => setUser(d.user))
      .finally(() => setCheckingAuth(false));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login: loginInput, senha: senhaInput }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Falha no login", "err");
      return;
    }
    setUser(json.user);
    notify(`Bem-vindo, ${json.user.nome}!`);
  };

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setUser(null);
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        Conectando ao PostgreSQL...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Dumbbell className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">
                Rede de Academias
              </h1>
              <p className="text-xs text-slate-400">
                Sistema de Gestão Integrado • PostgreSQL
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Gerente ou Funcionário (Nome ou CPF)
              </label>
              <input
                required
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Senha de Acesso
              </label>
              <input
                type="password"
                required
                value={senhaInput}
                onChange={(e) => setSenhaInput(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
            >
              Entrar no Sistema
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-slate-500">
            Acesso padrão configurado: <strong>Ian</strong> /{" "}
            <strong>12345678</strong>
          </p>
        </div>

        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
              toast.type === "err" ? "bg-rose-600" : "bg-emerald-600"
            }`}
          >
            {toast.msg}
          </div>
        )}
      </div>
    );
  }

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    {
      id: "dashboard",
      label: "Dashboard & Views",
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: "unidades",
      label: "Unidades",
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      id: "alunos",
      label: "Alunos",
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "funcionarios",
      label: "Funcionários",
      icon: <UserCheck className="h-4 w-4" />,
    },
    {
      id: "contratos",
      label: "Planos & Contratos",
      icon: <FileSpreadsheet className="h-4 w-4" />,
    },
    {
      id: "despesas",
      label: "Despesas",
      icon: <Receipt className="h-4 w-4" />,
    },
    {
      id: "vinculos",
      label: "Acessos & Treinos",
      icon: <Link2 className="h-4 w-4" />,
    },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar Fixa */}
      <aside className="flex w-64 flex-col justify-between border-r border-slate-800 bg-slate-950 p-4 text-slate-200">
        <div>
          <div className="mb-6 flex items-center gap-3 px-2 pt-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Rede Academias</p>
              <p className="text-[11px] text-emerald-400">PostgreSQL Live</p>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  activeTab === item.id
                    ? "bg-emerald-600 text-white"
                    : "text-slate-400 hover:bg-slate-900 hover:text-white"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="border-t border-slate-800 pt-4">
          <div className="mb-3 px-2">
            <p className="truncate text-sm font-semibold text-white">
              {user.nome}
            </p>
            <p className="truncate text-xs capitalize text-slate-400">
              {user.tipo} • {user.unidade_nome}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-900 hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
            Sair do Sistema
          </button>
        </div>
      </aside>

      {/* Conteúdo Principal */}
      <main className="flex-1 overflow-auto p-6 lg:p-8">
        <div className="mx-auto max-w-7xl">
          {activeTab === "dashboard" && <DashboardTab onNotify={notify} />}
          {activeTab === "unidades" && <UnidadesTab onNotify={notify} />}
          {activeTab === "alunos" && <AlunosTab onNotify={notify} />}
          {activeTab === "funcionarios" && (
            <FuncionariosTab onNotify={notify} />
          )}
          {activeTab === "contratos" && (
            <PlanosContratosTab onNotify={notify} />
          )}
          {activeTab === "despesas" && <DespesasTab onNotify={notify} />}
          {activeTab === "vinculos" && <VinculosTab onNotify={notify} />}
        </div>
      </main>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
            toast.type === "err" ? "bg-rose-600" : "bg-emerald-600"
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}