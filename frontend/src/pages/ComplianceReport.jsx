// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/pages/ComplianceReport.jsx
// HU-12: Reporte de cumplimiento de encuestas postquirúrgicas
//
// Criterios de aceptación cubiertos:
//   ✓ Filtro por rango de fechas (start_date / end_date)
//   ✓ Totales: completadas, incompletas, pendientes
//   ✓ Gráfico de barras apiladas por día (canvas nativo, sin librerías externas)
//   ✓ Exportar a CSV con todos los datos del rango
//   ✓ Mensajes de estado: cargando, sin datos, error
//
// Endpoint: GET /api/dashboard/compliance?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from "react";
import { useNavigate }                  from "react-router-dom";

// ── Paleta de colores del gráfico ───────────────────────────────────────────
const COLORS = {
  completed:  "#0ea5e9", // sky-500
  incomplete: "#f97316", // orange-500
  pending:    "#d1d5db", // gray-300
};

// ── Helpers ─────────────────────────────────────────────────────────────────
function today()     { return new Date().toISOString().slice(0, 10); }
function daysAgo(n)  {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function pct(val, total) {
  if (!total) return 0;
  return Math.round((val / total) * 100);
}

// ─────────────────────────────────────────────────────────────────────────────
// Gráfico de barras apiladas (canvas nativo)
// ─────────────────────────────────────────────────────────────────────────────
function StackedBarChart({ data }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data.length) return;

    const dpr = window.devicePixelRatio || 1;
    const W   = canvas.offsetWidth;
    const H   = canvas.offsetHeight;
    canvas.width  = W * dpr;
    canvas.height = H * dpr;

    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    const PAD_LEFT   = 36;
    const PAD_RIGHT  = 16;
    const PAD_TOP    = 16;
    const PAD_BOTTOM = 48;
    const chartW     = W - PAD_LEFT - PAD_RIGHT;
    const chartH     = H - PAD_TOP - PAD_BOTTOM;

    const maxVal = Math.max(...data.map((d) => d.completed + d.incomplete + d.pending), 1);
    const barGap = 4;
    const barW   = Math.max(4, Math.floor(chartW / data.length) - barGap);

    // Eje Y — líneas horizontales
    ctx.strokeStyle = "#f1f5f9";
    ctx.lineWidth   = 1;
    const ySteps = 4;
    for (let i = 0; i <= ySteps; i++) {
      const y = PAD_TOP + chartH - (i / ySteps) * chartH;
      ctx.beginPath();
      ctx.moveTo(PAD_LEFT, y);
      ctx.lineTo(PAD_LEFT + chartW, y);
      ctx.stroke();

      ctx.fillStyle  = "#94a3b8";
      ctx.font       = "10px sans-serif";
      ctx.textAlign  = "right";
      ctx.fillText(Math.round((i / ySteps) * maxVal), PAD_LEFT - 4, y + 3);
    }

    // Barras
    data.forEach((d, i) => {
      const total = d.completed + d.incomplete + d.pending;
      const x     = PAD_LEFT + i * (barW + barGap);

      const segments = [
        { key: "pending",    val: d.pending    },
        { key: "incomplete", val: d.incomplete },
        { key: "completed",  val: d.completed  },
      ];

      let yBase = PAD_TOP + chartH;
      segments.forEach(({ key, val }) => {
        if (!val) return;
        const h = (val / maxVal) * chartH;
        yBase -= h;
        ctx.fillStyle = COLORS[key];
        const r = 2;
        ctx.beginPath();
        ctx.roundRect(x, yBase, barW, h, [r, r, 0, 0]);
        ctx.fill();
      });

      // Etiqueta fecha (solo día)
      if (data.length <= 31) {
        ctx.fillStyle = "#94a3b8";
        ctx.font      = "9px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(d.date.slice(8), x + barW / 2, PAD_TOP + chartH + 12);
      }
    });

    // Etiqueta mes (si hay pocas etiquetas de día)
    if (data.length <= 31 && data.length > 0) {
      const month = new Date(data[0].date + "T00:00:00")
        .toLocaleDateString("es-CO", { month: "long", year: "numeric" });
      ctx.fillStyle = "#64748b";
      ctx.font      = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(month, PAD_LEFT + chartW / 2, H - 8);
    }
  }, [data]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full"
      style={{ height: 220, display: "block" }}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ComplianceReport
// ─────────────────────────────────────────────────────────────────────────────
export default function ComplianceReport() {
  const navigate = useNavigate();

  const [startDate, setStartDate] = useState(daysAgo(30));
  const [endDate,   setEndDate]   = useState(today());
  const [report,    setReport]    = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");

  async function fetchReport() {
    if (!startDate || !endDate) return;
    if (startDate > endDate) {
      setError("La fecha de inicio no puede ser posterior a la fecha de fin.");
      return;
    }

    setLoading(true);
    setError("");
    setReport(null);

    try {
      const token = sessionStorage.getItem("pc_token") || "";
      const res   = await fetch(
        `/api/dashboard/compliance?start_date=${startDate}&end_date=${endDate}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Error al cargar el reporte."); return; }
      setReport(data);
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  // Cargar al montar con rango por defecto
  useEffect(() => { fetchReport(); }, []); // eslint-disable-line

  // ── Exportar CSV ─────────────────────────────────────────────────────────
  function exportCSV() {
    if (!report?.by_date?.length) return;

    const rows = [
      ["Fecha", "Completadas", "Incompletas", "Pendientes", "Total"],
      ...report.by_date.map((d) => [
        d.date,
        d.completed,
        d.incomplete,
        d.pending,
        d.completed + d.incomplete + d.pending,
      ]),
      [],
      ["TOTALES", report.totals.completed, report.totals.incomplete,
        report.totals.pending, report.totals.total],
    ];

    const csv  = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `cumplimiento_${startDate}_${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const t = report?.totals;

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/dashboard")}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Volver"
          >
            <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <div>
            <h1 className="text-lg font-bold text-gray-900">Reporte de Cumplimiento</h1>
            <p className="text-xs text-gray-500">HU-12 · Encuestas postquirúrgicas</p>
          </div>
        </div>

        {report?.by_date?.length > 0 && (
          <button
            onClick={exportCSV}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Exportar CSV
          </button>
        )}
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">

        {/* ── Filtros ──────────────────────────────────────────────────────── */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Fecha inicio</label>
              <input
                type="date"
                value={startDate}
                max={endDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Fecha fin</label>
              <input
                type="date"
                value={endDate}
                min={startDate}
                max={today()}
                onChange={(e) => setEndDate(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Atajos rápidos */}
            <div className="flex gap-2">
              {[
                { label: "7 días",  start: daysAgo(7)  },
                { label: "30 días", start: daysAgo(30) },
                { label: "90 días", start: daysAgo(90) },
              ].map(({ label, start }) => (
                <button
                  key={label}
                  onClick={() => { setStartDate(start); setEndDate(today()); }}
                  className="px-3 py-2 border border-gray-200 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              onClick={fetchReport}
              disabled={loading}
              className="px-5 py-2 bg-primary text-white rounded-lg text-sm font-semibold hover:bg-primary-dark transition-colors disabled:opacity-60 flex items-center gap-2"
            >
              {loading && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {loading ? "Cargando…" : "Consultar"}
            </button>
          </div>

          {error && (
            <p className="mt-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2">
              {error}
            </p>
          )}
        </div>

        {/* ── Totales ──────────────────────────────────────────────────────── */}
        {t && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: "Total encuestas", value: t.total,      color: "bg-sky-50 text-sky-700",     dot: "bg-sky-400"    },
              { label: "Completadas",     value: t.completed,  color: "bg-green-50 text-green-700", dot: "bg-sky-500"    },
              { label: "Incompletas",     value: t.incomplete, color: "bg-orange-50 text-orange-700", dot: "bg-orange-500" },
              { label: "Pendientes",      value: t.pending,    color: "bg-gray-50 text-gray-700",   dot: "bg-gray-400"   },
            ].map(({ label, value, color, dot }) => (
              <div key={label} className={`rounded-xl p-4 ${color}`}>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`w-2.5 h-2.5 rounded-full ${dot}`} />
                  <span className="text-xs font-medium opacity-80">{label}</span>
                </div>
                <p className="text-2xl font-bold">{value}</p>
                {label !== "Total encuestas" && t.total > 0 && (
                  <p className="text-xs opacity-70 mt-0.5">{pct(value, t.total)}% del total</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── Gráfico ──────────────────────────────────────────────────────── */}
        {report?.by_date?.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-700">Encuestas por día</h2>
              <div className="flex items-center gap-4 text-xs text-gray-500">
                {[
                  { key: "completed",  label: "Completadas"  },
                  { key: "incomplete", label: "Incompletas"  },
                  { key: "pending",    label: "Pendientes"   },
                ].map(({ key, label }) => (
                  <span key={key} className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: COLORS[key] }} />
                    {label}
                  </span>
                ))}
              </div>
            </div>
            <StackedBarChart data={report.by_date} />
          </div>
        )}

        {/* ── Tabla detalle ─────────────────────────────────────────────────── */}
        {report?.by_date?.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-50">
              <h2 className="text-sm font-semibold text-gray-700">Detalle por día</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                  <tr>
                    <th className="px-5 py-3 text-left">Fecha</th>
                    <th className="px-5 py-3 text-right">Completadas</th>
                    <th className="px-5 py-3 text-right">Incompletas</th>
                    <th className="px-5 py-3 text-right">Pendientes</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">% Cumplimiento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {report.by_date.map((d) => {
                    const total = d.completed + d.incomplete + d.pending;
                    const cum   = pct(d.completed, total);
                    return (
                      <tr key={d.date} className="hover:bg-gray-50/60 transition-colors">
                        <td className="px-5 py-3 font-medium text-gray-800">
                          {new Date(d.date + "T00:00:00").toLocaleDateString("es-CO", {
                            weekday: "short", day: "numeric", month: "short"
                          })}
                        </td>
                        <td className="px-5 py-3 text-right text-sky-600 font-medium">{d.completed}</td>
                        <td className="px-5 py-3 text-right text-orange-500">{d.incomplete}</td>
                        <td className="px-5 py-3 text-right text-gray-400">{d.pending}</td>
                        <td className="px-5 py-3 text-right text-gray-700 font-medium">{total}</td>
                        <td className="px-5 py-3 text-right">
                          <span className={`inline-flex items-center gap-1 font-semibold ${
                            cum >= 80 ? "text-green-600" : cum >= 50 ? "text-amber-500" : "text-red-500"
                          }`}>
                            {cum}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Sin datos ──────────────────────────────────────────────────────── */}
        {!loading && report && report.by_date?.length === 0 && (
          <div className="text-center py-16 text-gray-400">
            <svg className="w-12 h-12 mx-auto mb-3 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6M3 10h18M3 6h18M3 14h18M3 18h18" />
            </svg>
            <p className="text-sm">No hay registros para el rango seleccionado.</p>
          </div>
        )}
      </main>
    </div>
  );
}