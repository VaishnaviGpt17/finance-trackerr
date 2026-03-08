import React, { useEffect, useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Trash2,
  User,
  AlertTriangle,
} from "lucide-react";

const STORAGE_KEY = "pfm_transactions_v2";
const BUDGET_KEY = "pfm_budgets_v2";

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const defaultCategories = [
  "Salary",
  "Groceries",
  "Rent",
  "Transport",
  "Eating Out",
  "Utilities",
  "Entertainment",
  "Health",
  "Others",
];

function parseCurrency(n) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : 0;
}

function monthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function App() {
  const [transactions, setTransactions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || sampleData();
    } catch {
      return sampleData();
    }
  });

  const [budgets, setBudgets] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(BUDGET_KEY)) || {};
    } catch {
      return {};
    }
  });

  const [tab, setTab] = useState("dashboard"); // "dashboard" or "account"
  const [form, setForm] = useState({
    type: "expense",
    amount: "",
    category: "Others",
    note: "",
    date: new Date().toISOString().slice(0, 10),
  });
  const [query, setQuery] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(() => monthKey(new Date()));
  const [categories] = useState(defaultCategories);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem(BUDGET_KEY, JSON.stringify(budgets));
  }, [budgets]);

  function addTransaction(e) {
    e.preventDefault();
    const amt = parseCurrency(form.amount);
    if (!amt) return alert("Enter a valid amount");
    const tx = {
      id: uid(),
      type: form.type,
      amount: amt,
      category: form.category || "Others",
      note: form.note || "",
      date: form.date || new Date().toISOString().slice(0, 10),
    };
    setTransactions((t) => [tx, ...t]);
    setForm({
      ...form,
      amount: "",
      note: "",
    });
  }

  function deleteTx(id) {
    if (!confirm("Delete this transaction?")) return;
    setTransactions((t) => t.filter((x) => x.id !== id));
  }

  function exportCSV() {
    const header = ["id", "type", "amount", "category", "note", "date"];
    const rows = [header.join(",")];
    transactions.forEach((tx) => {
      rows.push(
        [tx.id, tx.type, tx.amount, `"${tx.category}"`, `"${tx.note}"`, tx.date].join(
          ","
        )
      );
    });
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pfm_export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filtered = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (query) {
          const q = query.toLowerCase();
          if (
            !(
              tx.category.toLowerCase().includes(q) ||
              tx.note.toLowerCase().includes(q) ||
              String(tx.amount).includes(q)
            )
          )
            return false;
        }
        if (selectedMonth) {
          if (monthKey(tx.date) !== selectedMonth) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [transactions, query, selectedMonth]);

  const summary = useMemo(() => {
    const s = { income: 0, expense: 0 };
    transactions.forEach((tx) => {
      if (monthKey(tx.date) !== selectedMonth) return;
      if (tx.type === "income") s.income += tx.amount;
      else s.expense += tx.amount;
    });
    s.balance = s.income - s.expense;
    return s;
  }, [transactions, selectedMonth]);

  const chartData = useMemo(() => {
    const map = {};
    transactions.forEach((tx) => {
      if (monthKey(tx.date) !== selectedMonth) return;
      const day = tx.date;
      map[day] = map[day] || { date: day, income: 0, expense: 0 };
      if (tx.type === "income") map[day].income += tx.amount;
      else map[day].expense += tx.amount;
    });
    return Object.values(map).map((x) => ({
      date: x.date.slice(5),
      net: Math.round((x.income - x.expense) * 100) / 100,
    }));
  }, [transactions, selectedMonth]);

  const highSpends = useMemo(() => {
    return Object.entries(budgets)
      .filter(([cat, amt]) => {
        const spent = transactions
          .filter(
            (tx) => tx.category === cat && tx.type === "expense" && monthKey(tx.date) === selectedMonth
          )
          .reduce((a, b) => a + b.amount, 0);
        return spent > amt && amt > 0;
      })
      .map(([cat]) => cat);
  }, [transactions, budgets, selectedMonth]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-100 via-slate-100 to-blue-200 p-6">
      <div className="max-w-6xl mx-auto bg-white/70 backdrop-blur-md rounded-2xl p-6 shadow-xl">
        <header className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Wallet className="text-indigo-600" /> Personal Finance Manager
          </h1>
          <nav className="flex gap-4 text-sm">
            <button
              className={`px-3 py-1 rounded ${
                tab === "dashboard" ? "bg-indigo-600 text-white" : "hover:bg-indigo-100"
              }`}
              onClick={() => setTab("dashboard")}
            >
              Dashboard
            </button>
            <button
              className={`px-3 py-1 rounded ${
                tab === "account" ? "bg-indigo-600 text-white" : "hover:bg-indigo-100"
              }`}
              onClick={() => setTab("account")}
            >
              My Account
            </button>
          </nav>
        </header>

        {tab === "dashboard" && (
          <>
            {highSpends.length > 0 && (
              <div className="mb-4 p-3 bg-red-100 text-red-700 rounded flex items-center gap-2">
                <AlertTriangle size={18} />
                <span>
                  High spend alert! You exceeded your budget in:{" "}
                  <strong>{highSpends.join(", ")}</strong>
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Add Transaction */}
              <section className="bg-white rounded-xl p-4 shadow-md">
                <h2 className="font-semibold mb-2">Add Transaction</h2>
                <form onSubmit={addTransaction} className="space-y-2">
                  <div className="flex gap-2">
                    <select
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                      className="p-2 rounded border w-1/3"
                    >
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                    <input
                      placeholder="Amount"
                      value={form.amount}
                      onChange={(e) => setForm({ ...form, amount: e.target.value })}
                      className="flex-1 p-2 rounded border"
                    />
                  </div>
                  <div className="flex gap-2">
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="flex-1 p-2 rounded border"
                    >
                      {categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={form.date}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                      className="p-2 rounded border"
                    />
                  </div>
                  <input
                    placeholder="Note"
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                    className="w-full p-2 rounded border"
                  />
                  <button className="w-full bg-indigo-600 text-white rounded py-2 hover:bg-indigo-700 transition">
                    Add
                  </button>
                </form>
              </section>

              {/* Charts */}
              <section className="md:col-span-2 bg-white rounded-xl p-4 shadow-md">
                <div className="flex justify-between mb-4">
                  <h2 className="font-semibold">Monthly Summary</h2>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="p-1 rounded border"
                  >
                    {[...new Set(transactions.map((t) => monthKey(t.date)))].map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-around mb-4">
                  <div className="text-center">
                    <TrendingUp className="text-green-600 mx-auto" />
                    <p>Income</p>
                    <p className="text-green-700 font-bold">₹{summary.income.toFixed(2)}</p>
                  </div>
                  <div className="text-center">
                    <TrendingDown className="text-red-600 mx-auto" />
                    <p>Expense</p>
                    <p className="text-red-700 font-bold">₹{summary.expense.toFixed(2)}</p>
                  </div>
                  <div className="text-center">
                    <Wallet className="text-indigo-600 mx-auto" />
                    <p>Balance</p>
                    <p
                      className={`font-bold ${
                        summary.balance < 0 ? "text-red-700" : "text-green-700"
                      }`}
                    >
                      ₹{summary.balance.toFixed(2)}
                    </p>
                  </div>
                </div>

                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={chartData}>
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="net"
                      stroke="#4f46e5"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </section>
            </div>

            {/* Transaction List */}
            <section className="mt-6 bg-white rounded-xl p-4 shadow-md">
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-semibold flex items-center gap-2 text-indigo-600">
                  <Wallet size={18} /> Transactions
                </h3>
                <input
                  placeholder="Search..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="border p-1 rounded"
                />
              </div>

              {filtered.length === 0 ? (
                <p className="text-sm text-slate-500">No transactions this month.</p>
              ) : (
                <ul className="divide-y">
                  {filtered.map((tx) => (
                    <li
                      key={tx.id}
                      className="flex justify-between items-center py-2 hover:bg-slate-50 rounded"
                    >
                      <div>
                        <p className="font-medium">
                          {tx.category} —{" "}
                          <span
                            className={
                              tx.type === "expense"
                                ? "text-red-600"
                                : "text-green-600"
                            }
                          >
                            ₹{tx.amount.toFixed(2)}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {tx.note || "—"} • {tx.date}
                        </p>
                      </div>
                      <button
                        onClick={() => deleteTx(tx.id)}
                        className="text-red-500 hover:text-red-700 transition"
                        title="Delete transaction"
                      >
                        <Trash2 size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {tab === "account" && (
          <div className="bg-white rounded-xl p-6 shadow-md">
            <h2 className="font-semibold flex items-center gap-2 mb-3">
              <User /> My Account
            </h2>
            <p className="text-slate-600 mb-2">Total Transactions: {transactions.length}</p>
            <p className="text-slate-600 mb-2">
              Total Income: ₹
              {transactions
                .filter((t) => t.type === "income")
                .reduce((a, b) => a + b.amount, 0)
                .toFixed(2)}
            </p>
            <p className="text-slate-600 mb-2">
              Total Expenses: ₹
              {transactions
                .filter((t) => t.type === "expense")
                .reduce((a, b) => a + b.amount, 0)
                .toFixed(2)}
            </p>
            <button
              onClick={exportCSV}
              className="mt-4 bg-indigo-600 text-white rounded px-4 py-2 hover:bg-indigo-700 transition"
            >
              Export All Data (CSV)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function sampleData() {
  const today = new Date();
  const d = (off) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() - off)
      .toISOString()
      .slice(0, 10);
  return [
    { id: uid(), type: "income", amount: 50000, category: "Salary", note: "Monthly salary", date: d(2) },
    { id: uid(), type: "expense", amount: 4000, category: "Rent", note: "October rent", date: d(5) },
    { id: uid(), type: "expense", amount: 600, category: "Transport", note: "Fuel", date: d(3) },
    { id: uid(), type: "expense", amount: 1500, category: "Groceries", note: "Weekly groceries", date: d(1) },
  ];
}
