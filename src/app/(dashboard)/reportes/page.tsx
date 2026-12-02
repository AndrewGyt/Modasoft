"use client"

import { useState, useEffect } from "react"
import GraficoVentas from "@/components/modules/GraficoVentas"
import GraficoCategorias from "@/components/modules/GraficoCategorias"

interface LoteData {
  prefijo: string
  totalProductos: number
  costoTotal: number
  valorVenta: number
  margenPotencial: number
  stockInicialTotal: number
  stockActualTotal: number
  unidadesVendidas: number
  recaudado: number
  pctLiquidado: number
  diasParaAgotar: number | null
  loteLento: boolean
  evolucion: { mes: string; cantidad: number }[]
  top10: { nombre: string; sku: string; cantidad: number; recaudado: number }[]
}

interface ReporteData {
  totalMes: number
  totalMesAnterior: number
  crecimiento: string | null
  ventasPorDia: { dia: string; total: number }[]
  datosCategoria: { nombre: string; total: number }[]
  topProductos: { nombre: string; cantidad: number; total: number }[]
  valorInventario: number
  costoInventario: number
  margenMes: number
  margenPorcentajeMes: string
  ingresosMes: number
  costoVendidoMes: number
  ventasMesCount: number
  ventasMesAnteriorCount: number
  ventasPorMetodo: { metodo: string; count: number; total: number }[]
  totalCreditoMes: number
  totalCobradoMes: number
  totalPendienteMes: number
  creditosMesCount: number
}

interface ReporteGlobal {
  totalGeneral: number
  ventasPorMes: { mes: string; total: number }[]
  mejorMes: { mes: string; total: number }
  valorInventario: number
  costoInventario: number
  totalVentas: number
}

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
]

function nombreMes(key: string) {
  // key = "2026-09"
  return new Date(key + "-02T00:00:00Z").toLocaleDateString("es-BO", { month: "long", year: "numeric" })
}

export default function ReportesPage() {
  const [vista, setVista] = useState<"global" | "mes" | "lote">(() => {
    if (typeof window !== "undefined") {
      const guardado = sessionStorage.getItem("reportes-vista")
      if (guardado === "global" || guardado === "mes" || guardado === "lote") return guardado
    }
    return "mes"
  })
  const [mes, setMes] = useState(10)
  const [anio, setAnio] = useState(2026)
  const [data, setData] = useState<ReporteData | null>(null)
  const [global, setGlobal] = useState<ReporteGlobal | null>(null)
  const [loading, setLoading] = useState(true)

  // Lote
  const [prefijos, setPrefijos] = useState<string[]>([])
  const [prefijoActivo, setPrefijoActivo] = useState<string>("")
  const [loteData, setLoteData] = useState<LoteData | null>(null)

  // Cargar prefijos disponibles al entrar a la vista lote
  useEffect(() => {
    if (vista === "lote" && prefijos.length === 0) {
      fetch("/api/reportes/lote")
        .then((r) => r.json())
        .then((d) => {
          setPrefijos(d.prefijos ?? [])
          if (d.prefijos?.length > 0) setPrefijoActivo(d.prefijos[0])
        })
    }
  }, [vista])

  // Cargar datos del lote seleccionado
  useEffect(() => {
    if (vista === "lote" && prefijoActivo) {
      setLoading(true)
      fetch(`/api/reportes/lote?prefijo=${prefijoActivo}`)
        .then((r) => r.json())
        .then((d) => { setLoteData(d); setLoading(false) })
    }
  }, [vista, prefijoActivo])

  useEffect(() => {
    if (vista === "global") {
      setLoading(true)
      fetch("/api/reportes?modo=global")
        .then((r) => r.json())
        .then((d) => { setGlobal(d); setLoading(false) })
    } else if (vista === "mes") {
      setLoading(true)
      fetch(`/api/reportes?mes=${mes}&anio=${anio}`)
        .then((r) => r.json())
        .then((d) => { setData(d); setLoading(false) })
    }
  }, [vista, mes, anio])

  const anios = [2025, 2026, 2027]

  const inputStyle = {
    background: "var(--input)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-md)",
    color: "var(--foreground)",
    padding: "8px 12px",
    fontSize: "14px",
  }

  const tabStyle = (active: boolean) => ({
    padding: "8px 20px",
    borderRadius: "var(--radius-md)",
    border: "1px solid var(--border)",
    background: active ? "var(--primary)" : "transparent",
    color: active ? "var(--primary-foreground)" : "var(--muted-foreground)",
    fontSize: "14px",
    fontWeight: active ? 600 : 400,
    cursor: "pointer",
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--foreground)" }}>
            Reportes
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--muted-foreground)" }}>
            {vista === "global" ? "Todos los meses" : `${MESES[mes]} ${anio}`}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button style={tabStyle(vista === "global")} onClick={() => { setVista("global"); sessionStorage.setItem("reportes-vista", "global") }}>
            Todos los meses
          </button>
          <button style={tabStyle(vista === "mes")} onClick={() => { setVista("mes"); sessionStorage.setItem("reportes-vista", "mes") }}>
            Por mes
          </button>
          <button style={tabStyle(vista === "lote")} onClick={() => { setVista("lote"); sessionStorage.setItem("reportes-vista", "lote") }}>
            Por inventario
          </button>
          {vista === "mes" && (
            <>
              <select value={mes} onChange={(e) => setMes(parseInt(e.target.value))} style={inputStyle}>
                {MESES.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </select>
              <select value={anio} onChange={(e) => setAnio(parseInt(e.target.value))} style={inputStyle}>
                {anios.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </>
          )}
          {vista === "lote" && prefijos.length > 0 && (
            <select
              value={prefijoActivo}
              onChange={(e) => setPrefijoActivo(e.target.value)}
              style={inputStyle}
            >
              {prefijos.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <p style={{ color: "var(--muted-foreground)" }}>Cargando...</p>
      ) : vista === "global" && global ? (
        <>
          {/* Tarjetas globales */}
          <div className="grid grid-cols-4 gap-4">
            {[
              {
                label: "Ventas totales",
                value: `Bs. ${global.totalGeneral.toFixed(2)}`,
                sub: `${global.totalVentas} transacciones`,
                positivo: null,
              },
              {
                label: "Mejor mes",
                value: global.mejorMes.mes ? nombreMes(global.mejorMes.mes) : "—",
                sub: global.mejorMes.total > 0 ? `Bs. ${global.mejorMes.total.toFixed(2)}` : "",
                positivo: true,
              },
              {
                label: "Valor inventario",
                value: `Bs. ${global.valorInventario.toFixed(2)}`,
                sub: "a precio de venta",
                positivo: null,
              },
              {
                label: "Margen potencial",
                value: `Bs. ${(global.valorInventario - global.costoInventario).toFixed(2)}`,
                sub: global.costoInventario > 0
                  ? `${(((global.valorInventario - global.costoInventario) / global.costoInventario) * 100).toFixed(1)}% sobre costo`
                  : "",
                positivo: true,
              },
            ].map((card) => (
              <div key={card.label} className="rounded-xl border p-5 space-y-2"
                style={{ background: "var(--card)", borderColor: "var(--border)" }}>
                <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>{card.label}</p>
                <p className="text-2xl font-bold" style={{ color: "var(--foreground)" }}>{card.value}</p>
                <p className="text-xs" style={{
                  color: card.positivo === true ? "#10B981" : "var(--muted-foreground)",
                }}>{card.sub}</p>
              </div>
            ))}
          </div>

          {/* Gráfico ventas por mes */}
          <div className="rounded-xl border p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <h2 className="font-semibold mb-4" style={{ color: "var(--foreground)" }}>
              Ventas por mes
            </h2>
            {global.ventasPorMes.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>Sin datos</p>
            ) : (
              <GraficoVentas datos={global.ventasPorMes.map((v) => ({
                dia: nombreMes(v.mes),
                total: v.total,
              }))} />
            )}
          </div>
        </>
      ) : vista === "mes" && data ? (
        <>
          {/* Tarjetas por mes */}
          <div className="grid grid-cols-4 gap-4">
            {[
              {
                label: `Ventas ${MESES[mes]}`,
                value: `Bs. ${data.totalMes.toFixed(2)}`,
                sub: data.crecimiento
                  ? `${Number(data.crecimiento) >= 0 ? "+" : ""}${data.crecimiento}% vs mes anterior`
                  : "Sin datos anteriores",
                positivo: data.crecimiento ? Number(data.crecimiento) >= 0 : null,
              },
              {
                label: "Mes anterior",
                value: `Bs. ${data.totalMesAnterior.toFixed(2)}`,
                sub: `${data.ventasMesAnteriorCount} transacciones`,
                positivo: null,
              },
              {
                label: "Margen del mes",
                value: `Bs. ${data.margenMes.toFixed(2)}`,
                sub: `${data.margenPorcentajeMes}% sobre ventas`,
                positivo: data.margenMes >= 0,
              },
              {
                label: "Valor inventario actual",
                value: `Bs. ${data.valorInventario.toFixed(2)}`,
                sub: `Costo: Bs. ${data.costoInventario.toFixed(2)}`,
                positivo: null,
              },
            ].map((card) => (
              <div key={card.label} className="rounded-xl border p-5 space-y-2"
                style={{ background: "var(--card)", borderColor: "var(--border)" }}>
                <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>{card.label}</p>
                <p className="text-2xl font-bold" style={{ color: "var(--foreground)" }}>{card.value}</p>
                <p className="text-xs" style={{
                  color: card.positivo === true ? "#10B981" : card.positivo === false ? "var(--destructive)" : "var(--muted-foreground)",
                }}>{card.sub}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <h2 className="font-semibold mb-4" style={{ color: "var(--foreground)" }}>
              Ventas por día — {MESES[mes]} {anio}
            </h2>
            <GraficoVentas datos={data.ventasPorDia} />
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="rounded-xl border p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              <h2 className="font-semibold mb-4" style={{ color: "var(--foreground)" }}>Ventas por categoría</h2>
              {data.datosCategoria.length === 0 ? (
                <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>Sin datos</p>
              ) : (
                <GraficoCategorias datos={data.datosCategoria} />
              )}
            </div>
            <div className="rounded-xl border p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              <h2 className="font-semibold mb-4" style={{ color: "var(--foreground)" }}>Top 10 productos más vendidos</h2>
              {data.topProductos.length === 0 ? (
                <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>Sin datos</p>
              ) : (
                <div className="space-y-2">
                  {data.topProductos.map((p, i) => (
                    <div key={p.nombre} className="flex items-center justify-between">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className="text-xs font-bold w-5 text-center" style={{ color: "var(--muted-foreground)" }}>
                          {i + 1}
                        </span>
                        <p className="text-sm truncate" style={{ color: "var(--foreground)" }}>{p.nombre}</p>
                      </div>
                      <div className="text-right ml-4">
                        <p className="text-sm font-bold" style={{ color: "var(--foreground)" }}>Bs. {p.total.toFixed(2)}</p>
                        <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>{p.cantidad} uds</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Métodos de pago + Créditos del mes */}
          <div className="grid grid-cols-2 gap-6">
            <div className="rounded-xl border p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              <h2 className="font-semibold mb-4" style={{ color: "var(--foreground)" }}>Métodos de pago</h2>
              {data.ventasPorMetodo.length === 0 ? (
                <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>Sin datos</p>
              ) : (
                <div className="space-y-3">
                  {data.ventasPorMetodo.map((m) => {
                    const colores: Record<string, { bg: string; text: string }> = {
                      QR:          { bg: "#dbeafe", text: "#1e40af" },
                      CREDITO:     { bg: "#fef3c7", text: "#92400e" },
                      EFECTIVO:    { bg: "#dcfce7", text: "#166534" },
                      TRANSFERENCIA:{ bg: "#f3e8ff", text: "#6b21a8" },
                    }
                    const c = colores[m.metodo] ?? { bg: "var(--muted)", text: "var(--muted-foreground)" }
                    return (
                      <div key={m.metodo} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                            style={{ background: c.bg, color: c.text }}>
                            {m.metodo}
                          </span>
                          <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>
                            {m.count} venta{m.count !== 1 ? "s" : ""}
                          </span>
                        </div>
                        <span className="font-semibold text-sm" style={{ color: "var(--foreground)" }}>
                          Bs. {m.total.toFixed(2)}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="rounded-xl border p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              <h2 className="font-semibold mb-4" style={{ color: "var(--foreground)" }}>
                Créditos del mes
              </h2>
              {data.creditosMesCount === 0 ? (
                <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>Sin créditos este mes</p>
              ) : (
                <div className="space-y-3">
                  {[
                    { label: "Total en créditos", value: data.totalCreditoMes, color: "var(--foreground)" },
                    { label: "Ya cobrado", value: data.totalCobradoMes, color: "#10B981" },
                    { label: "Por cobrar", value: data.totalPendienteMes, color: "#EF4444" },
                  ].map((row) => (
                    <div key={row.label} className="flex justify-between items-center">
                      <span className="text-sm" style={{ color: "var(--muted-foreground)" }}>{row.label}</span>
                      <span className="font-semibold text-sm" style={{ color: row.color }}>
                        Bs. {row.value.toFixed(2)}
                      </span>
                    </div>
                  ))}
                  <div className="w-full rounded-full h-2 mt-1" style={{ background: "var(--muted)" }}>
                    <div className="h-2 rounded-full" style={{
                      width: `${data.totalCreditoMes > 0 ? (data.totalCobradoMes / data.totalCreditoMes) * 100 : 0}%`,
                      background: "#10B981"
                    }} />
                  </div>
                  <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>
                    {data.creditosMesCount} crédito{data.creditosMesCount !== 1 ? "s" : ""} · {data.totalCreditoMes > 0 ? ((data.totalCobradoMes / data.totalCreditoMes) * 100).toFixed(0) : 0}% cobrado
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      ) : vista === "lote" && !loading && loteData ? (
        <LoteView loteData={loteData} />
      ) : vista === "lote" && !loading && prefijos.length === 0 ? (
        <div className="rounded-xl border p-12 text-center" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <p className="text-lg font-medium mb-2" style={{ color: "var(--foreground)" }}>Sin lotes detectados</p>
          <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
            Asegurate de que los productos tengan SKU con prefijo de lote (ej: IAN-88196, IAS-6207700)
          </p>
        </div>
      ) : null}
    </div>
  )
}

// ── Componente separado para la vista de lote ──────────────────────────────
function LoteView({ loteData }: { loteData: LoteData }) {
  const [alertaCerrada, setAlertaCerrada] = useState(false)
  const pct = loteData.pctLiquidado
  const barColor = pct >= 60 ? "#10B981" : pct >= 30 ? "#F59E0B" : "#EF4444"
  const maxCantidad = Math.max(...loteData.evolucion.map((e) => e.cantidad), 1)

  return (
    <div className="space-y-6">
      {/* Alerta lote lento con X */}
      {loteData.loteLento && !alertaCerrada && (
        <div className="rounded-xl border p-4 flex items-center justify-between gap-3"
          style={{ background: "#FEF2F2", borderColor: "#FCA5A5" }}>
          <div className="flex items-center gap-3">
            <span className="text-lg">⚠️</span>
            <div>
              <p className="text-sm font-semibold" style={{ color: "#B91C1C" }}>
                Lote lento — menos del 40% liquidado
              </p>
              <p className="text-xs" style={{ color: "#B91C1C" }}>
                Considerá aplicar descuentos para acelerar la rotación de este inventario.
              </p>
            </div>
          </div>
          <button
            onClick={() => setAlertaCerrada(true)}
            style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", color: "#B91C1C", fontSize: "18px", lineHeight: 1 }}
          >
            ×
          </button>
        </div>
      )}

      {/* Tarjetas principales */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Costo total del lote", value: `Bs. ${loteData.costoTotal.toFixed(2)}`, sub: `${loteData.totalProductos} productos · ${loteData.stockInicialTotal} uds iniciales`, color: null },
          { label: "Valor a precio de venta", value: `Bs. ${loteData.valorVenta.toFixed(2)}`, sub: `Margen potencial: ${loteData.margenPotencial.toFixed(1)}%`, color: "#10B981" },
          { label: "Recaudado hasta hoy", value: `Bs. ${loteData.recaudado.toFixed(2)}`, sub: `${loteData.unidadesVendidas} uds vendidas`, color: "#10B981" },
          { label: "Stock restante", value: `${loteData.stockActualTotal} uds`, sub: `${pct.toFixed(1)}% liquidado`, color: barColor },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border p-5 space-y-2"
            style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>{card.label}</p>
            <p className="text-2xl font-bold" style={{ color: "var(--foreground)" }}>{card.value}</p>
            <p className="text-xs" style={{ color: card.color ?? "var(--muted-foreground)" }}>{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Barra de progreso */}
      <div className="rounded-xl border p-6 space-y-3" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold" style={{ color: "var(--foreground)" }}>
            Progreso de liquidación — lote {loteData.prefijo}
          </h2>
          <span className="text-sm font-bold" style={{ color: barColor }}>{pct.toFixed(1)}%</span>
        </div>
        <div className="w-full rounded-full h-3" style={{ background: "var(--muted)" }}>
          <div className="h-3 rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%`, background: barColor }} />
        </div>
        <div className="flex justify-between text-xs" style={{ color: "var(--muted-foreground)" }}>
          <span>{loteData.unidadesVendidas} vendidas</span>
          <span>{loteData.stockActualTotal} restantes</span>
          <span>{loteData.stockInicialTotal} total inicial</span>
        </div>
        {loteData.diasParaAgotar !== null ? (
          <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
            📈 Al ritmo de los últimos 30 días, el stock se agota en aproximadamente{" "}
            <span className="font-semibold" style={{ color: "var(--foreground)" }}>{loteData.diasParaAgotar} días</span>
          </p>
        ) : (
          <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
            Sin ventas en los últimos 30 días — no se puede proyectar liquidación.
          </p>
        )}
        <p className="text-xs" style={{ color: "var(--muted-foreground)", opacity: 0.7 }}>
          * Margen potencial estimado a precio de venta lleno. Descuentos o prendas dadas de baja pueden afectar el margen final.
        </p>
      </div>

      {/* Gráfico de barras SVG + Top 10 */}
      <div className="grid grid-cols-2 gap-6">
        <div className="rounded-xl border p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <h2 className="font-semibold mb-4" style={{ color: "var(--foreground)" }}>
            Unidades vendidas por mes — lote {loteData.prefijo}
          </h2>
          {loteData.evolucion.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>Sin ventas registradas</p>
          ) : (
            <div style={{ display: "flex", alignItems: "flex-end", gap: "12px", height: "160px", paddingBottom: "24px", position: "relative" }}>
              {loteData.evolucion.map((e) => {
                const altura = Math.round((e.cantidad / maxCantidad) * 130)
                const label = new Date(e.mes + "-02T00:00:00Z").toLocaleDateString("es-BO", { month: "short", year: "2-digit" })
                return (
                  <div key={e.mes} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", justifyContent: "flex-end" }}>
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--foreground)" }}>{e.cantidad}</span>
                    <div style={{ width: "100%", height: `${altura}px`, background: barColor, borderRadius: "4px 4px 0 0", minHeight: "4px" }} />
                    <span style={{ fontSize: "10px", color: "var(--muted-foreground)", whiteSpace: "nowrap" }}>{label}</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <h2 className="font-semibold mb-4" style={{ color: "var(--foreground)" }}>Top 10 más vendidos del lote</h2>
          {loteData.top10.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>Sin ventas registradas</p>
          ) : (
            <div className="space-y-2">
              {loteData.top10.map((p, i) => (
                <div key={p.sku} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="text-xs font-bold w-5 text-center" style={{ color: "var(--muted-foreground)" }}>{i + 1}</span>
                    <div className="min-w-0">
                      <p className="text-sm truncate" style={{ color: "var(--foreground)" }}>{p.nombre}</p>
                      <p className="text-xs font-mono" style={{ color: "var(--muted-foreground)" }}>{p.sku}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold" style={{ color: "var(--foreground)" }}>Bs. {p.recaudado.toFixed(2)}</p>
                    <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>{p.cantidad} uds</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}