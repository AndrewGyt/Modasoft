"use client"

import { useState, useEffect, useMemo } from "react"
import { ShoppingCart, Search, X, Ban, Pencil } from "lucide-react"
import Link from "next/link"

interface Venta {
  id: string
  createdAt: string
  total: number
  descuento: number
  metodoPago: string
  estado: string
  motivoAnulacion?: string
  cliente: { nombre: string } | null
  detalles: {
    id: string
    cantidad: number
    variante: { producto: { nombre: string; sku: string } }
  }[]
  usuario: { rol: string }
}

export default function VentasPage() {
  const [ventas, setVentas] = useState<Venta[]>([])
  const [loading, setLoading] = useState(true)
  const [filtroMes, setFiltroMes] = useState("")
  const [busqueda, setBusqueda] = useState("")
  const [anulando, setAnulando] = useState<string | null>(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState("")
  const [ventaAAnular, setVentaAAnular] = useState<Venta | null>(null)
  const [ventaAEditar, setVentaAEditar] = useState<Venta | null>(null)
  const [editForm, setEditForm] = useState({ metodoPago: "", descuento: "", clienteNombre: "" })
  const [guardando, setGuardando] = useState(false)
  const [esAdmin, setEsAdmin] = useState(false)

  const cargarVentas = () => {
    fetch("/api/ventas")
      .then((r) => r.json())
      .then((data) => { setVentas(data); setLoading(false) })
  }

  useEffect(() => {
    cargarVentas()
    // Detectar si el usuario es admin
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((s) => {
        if (s?.user?.role === "ADMIN") setEsAdmin(true)
      })
  }, [])

  const abrirEditar = (v: Venta) => {
    setEditForm({
      metodoPago: v.metodoPago,
      descuento: v.descuento > 0 ? String(v.descuento) : "",
      clienteNombre: v.cliente?.nombre ?? "",
    })
    setVentaAEditar(v)
  }

  const handleGuardar = async () => {
    if (!ventaAEditar) return
    setGuardando(true)
    try {
      const res = await fetch(`/api/ventas/${ventaAEditar.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accion: "editar",
          metodoPago: editForm.metodoPago,
          descuento: editForm.descuento || "0",
          clienteNombre: editForm.clienteNombre.trim() || null,
          clienteId: editForm.clienteNombre.trim() ? undefined : null,
        }),
      })
      const data = await res.json()
      if (!res.ok) { alert(data?.error || "Error al guardar"); return }
      setVentaAEditar(null)
      cargarVentas()
    } finally {
      setGuardando(false)
    }
  }

  const handleAnular = async () => {
    if (!ventaAAnular) return
    setAnulando(ventaAAnular.id)
    try {
      const res = await fetch(`/api/ventas/${ventaAAnular.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo: motivoAnulacion }),
      })
      const data = await res.json()
      if (!res.ok) {
        alert(data?.error || "Error al anular la venta")
        return
      }
      setVentaAAnular(null)
      setMotivoAnulacion("")
      cargarVentas()
    } finally {
      setAnulando(null)
    }
  }

  const mesesDisponibles = useMemo(() => [
    ...new Set(ventas.map((v) => (v.createdAt as string).slice(0, 7)))
  ].sort().reverse(), [ventas])

  const ventasFiltradas = useMemo(() => {
    let resultado = filtroMes
      ? ventas.filter((v) => (v.createdAt as string).slice(0, 7) === filtroMes)
      : ventas
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase()
      resultado = resultado.filter((v) =>
        v.cliente?.nombre?.toLowerCase().includes(q) ||
        v.detalles.some(
          (d) =>
            d.variante.producto.nombre.toLowerCase().includes(q) ||
            d.variante.producto.sku.toLowerCase().includes(q)
        )
      )
    }
    return resultado
  }, [ventas, filtroMes, busqueda])

  const totalHoy = ventas
    .filter((v) => new Date(v.createdAt).toDateString() === new Date().toDateString())
    .reduce((acc, v) => acc + v.total, 0)

  const totalFiltrado = ventasFiltradas.reduce((acc, v) => acc + v.total, 0)

  return (
    <div className="space-y-6">
      {/* Modal de edición */}
      {ventaAEditar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: "rgba(0,0,0,0.5)" }}>
          <div className="rounded-xl border p-6 w-full max-w-md space-y-4"
            style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <h2 className="font-semibold text-lg" style={{ color: "var(--foreground)" }}>
              Editar venta
            </h2>
            <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>
              Solo se puede cambiar el método de pago, descuento y cliente. Los productos vendidos no se pueden modificar.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium block mb-1" style={{ color: "var(--foreground)" }}>
                  Método de pago
                </label>
                <select
                  value={editForm.metodoPago}
                  onChange={(e) => setEditForm({ ...editForm, metodoPago: e.target.value })}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "var(--radius-md)", border: "1px solid var(--border)", background: "var(--input)", color: "var(--foreground)", fontSize: "14px" }}
                >
                  <option value="efectivo">Efectivo</option>
                  <option value="qr">QR</option>
                  <option value="transferencia">Transferencia</option>
                  <option value="credito">Crédito</option>
                </select>
              </div>

              <div>
                <label className="text-sm font-medium block mb-1" style={{ color: "var(--foreground)" }}>
                  Descuento (Bs.)
                </label>
                <input
                  type="number"
                  min="0"
                  value={editForm.descuento}
                  onChange={(e) => setEditForm({ ...editForm, descuento: e.target.value })}
                  placeholder="0"
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "var(--radius-md)", border: "1px solid var(--border)", background: "var(--input)", color: "var(--foreground)", fontSize: "14px" }}
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1" style={{ color: "var(--foreground)" }}>
                  Cliente
                </label>
                <input
                  type="text"
                  value={editForm.clienteNombre}
                  onChange={(e) => setEditForm({ ...editForm, clienteNombre: e.target.value })}
                  placeholder="Nombre del cliente (dejar vacío = anónimo)"
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "var(--radius-md)", border: "1px solid var(--border)", background: "var(--input)", color: "var(--foreground)", fontSize: "14px" }}
                />
              </div>
            </div>

            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setVentaAEditar(null)}
                style={{ padding: "8px 16px", borderRadius: "var(--radius-md)", border: "1px solid var(--border)", background: "transparent", color: "var(--muted-foreground)", fontSize: "14px", cursor: "pointer" }}
              >
                Cancelar
              </button>
              <button
                onClick={handleGuardar}
                disabled={guardando}
                style={{ padding: "8px 16px", borderRadius: "var(--radius-md)", background: "var(--primary)", color: "var(--primary-foreground)", fontSize: "14px", cursor: "pointer", border: "none", opacity: guardando ? 0.7 : 1 }}
              >
                {guardando ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación de anulación */}
      {ventaAAnular && (
        <div className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: "rgba(0,0,0,0.5)" }}>
          <div className="rounded-xl border p-6 w-full max-w-md space-y-4"
            style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <div className="flex items-center gap-3">
              <Ban size={20} style={{ color: "#EF4444" }} />
              <h2 className="font-semibold text-lg" style={{ color: "var(--foreground)" }}>
                Anular venta
              </h2>
            </div>
            <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
              Esta acción devolverá el stock de los productos y no se puede deshacer.
              {ventaAAnular.cliente && ` Cliente: ${ventaAAnular.cliente.nombre}.`}
            </p>
            <div>
              <label className="text-sm font-medium block mb-1" style={{ color: "var(--foreground)" }}>
                Motivo de anulación
              </label>
              <input
                type="text"
                placeholder="Ej: venta duplicada, error de ingreso..."
                value={motivoAnulacion}
                onChange={(e) => setMotivoAnulacion(e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--border)",
                  background: "var(--input)",
                  color: "var(--foreground)",
                  fontSize: "14px",
                }}
              />
            </div>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => { setVentaAAnular(null); setMotivoAnulacion("") }}
                style={{
                  padding: "8px 16px", borderRadius: "var(--radius-md)",
                  border: "1px solid var(--border)", background: "transparent",
                  color: "var(--muted-foreground)", fontSize: "14px", cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                onClick={handleAnular}
                disabled={!!anulando}
                style={{
                  padding: "8px 16px", borderRadius: "var(--radius-md)",
                  background: "#EF4444", color: "#fff",
                  fontSize: "14px", cursor: "pointer", border: "none",
                  opacity: anulando ? 0.7 : 1,
                }}
              >
                {anulando ? "Anulando..." : "Confirmar anulación"}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--foreground)" }}>
            Ventas
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--muted-foreground)" }}>
            {ventasFiltradas.length} ventas{filtroMes ? ` en ${new Date(filtroMes + "-02T00:00:00Z").toLocaleDateString("es-BO", { month: "long", year: "numeric" })}` : " registradas"}
          </p>
        </div>
        <Link
          href="/ventas/nueva"
          style={{
            padding: "10px 20px",
            borderRadius: "var(--radius-md)",
            background: "var(--primary)",
            color: "var(--primary-foreground)",
            fontSize: "14px",
            fontWeight: 500,
            textDecoration: "none",
          }}
        >
          + Nueva venta
        </Link>
      </div>

      {/* Tarjetas resumen */}
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>Ventas hoy</p>
          <p className="text-3xl font-bold mt-1" style={{ color: "var(--foreground)" }}>
            Bs. {totalHoy.toFixed(2)}
          </p>
        </div>
        <div className="rounded-xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
            {filtroMes
              ? `Total · ${new Date(filtroMes + "-02T00:00:00Z").toLocaleDateString("es-BO", { month: "long", year: "numeric" })}`
              : "Total general"}
          </p>
          <p className="text-3xl font-bold mt-1" style={{ color: "var(--foreground)" }}>
            Bs. {totalFiltrado.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Buscador */}
      <div
        className="flex items-center gap-2 px-3 rounded-lg border"
        style={{ background: "var(--input)", borderColor: "var(--border)" }}
      >
        <Search size={16} style={{ color: "var(--muted-foreground)", flexShrink: 0 }} />
        <input
          type="text"
          placeholder="Buscar por cliente, producto o SKU..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          style={{
            background: "transparent",
            border: "none",
            outline: "none",
            fontSize: "14px",
            color: "var(--foreground)",
            padding: "10px 0",
            width: "100%",
          }}
        />
        {busqueda && (
          <button
            onClick={() => setBusqueda("")}
            style={{ background: "none", border: "none", cursor: "pointer", display: "flex" }}
          >
            <X size={14} style={{ color: "var(--muted-foreground)" }} />
          </button>
        )}
      </div>

      {/* Filtro mes */}
      <div className="flex gap-3">
        <select
          value={filtroMes}
          onChange={(e) => setFiltroMes(e.target.value)}
          style={{
            background: "var(--input)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-md)",
            color: filtroMes ? "var(--foreground)" : "var(--muted-foreground)",
            padding: "8px 12px",
            fontSize: "14px",
            minWidth: 200,
          }}
        >
          <option value="">Todos los meses</option>
          {mesesDisponibles.map((m) => (
            <option key={m} value={m}>
              {new Date(m + "-02T00:00:00Z").toLocaleDateString("es-BO", { month: "long", year: "numeric" })}
            </option>
          ))}
        </select>
        {filtroMes && (
          <button
            onClick={() => setFiltroMes("")}
            style={{
              padding: "8px 14px",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border)",
              background: "transparent",
              color: "var(--muted-foreground)",
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            Limpiar
          </button>
        )}
      </div>

      {/* Tabla */}
      <div
        className="rounded-xl border overflow-hidden"
        style={{ borderColor: "var(--border)", background: "var(--card)" }}
      >
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--muted)" }}>
              <th className="text-left px-4 py-3 font-medium" style={{ color: "var(--muted-foreground)" }}>Fecha</th>
              <th className="text-left px-4 py-3 font-medium" style={{ color: "var(--muted-foreground)" }}>Productos</th>
              <th className="text-left px-4 py-3 font-medium" style={{ color: "var(--muted-foreground)" }}>Cliente</th>
              <th className="text-left px-4 py-3 font-medium" style={{ color: "var(--muted-foreground)" }}>Método</th>
              <th className="text-right px-4 py-3 font-medium" style={{ color: "var(--muted-foreground)" }}>Descuento</th>
              <th className="text-right px-4 py-3 font-medium" style={{ color: "var(--muted-foreground)" }}>Total</th>
              {esAdmin && <th className="px-4 py-3" />}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="text-center py-12" style={{ color: "var(--muted-foreground)" }}>
                  Cargando...
                </td>
              </tr>
            ) : ventasFiltradas.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-12" style={{ color: "var(--muted-foreground)" }}>
                  <ShoppingCart size={32} className="mx-auto mb-2 opacity-40" />
                  <p>No hay ventas registradas</p>
                </td>
              </tr>
            ) : (
              ventasFiltradas.map((v) => {
                const anulada = v.estado === "ANULADA"
                return (
                <tr key={v.id} className="border-t" style={{
                  borderColor: "var(--border)",
                  opacity: anulada ? 0.5 : 1,
                  background: anulada ? "var(--muted)" : undefined,
                }}>
                  <td className="px-4 py-3 whitespace-nowrap" style={{ color: "var(--muted-foreground)" }}>
                    <div>{new Date(v.createdAt).toLocaleDateString("es-BO", {
                      day: "2-digit", month: "short", year: "numeric",
                    })}</div>
                    {anulada && (
                      <span className="text-xs font-semibold" style={{ color: "#EF4444" }}>ANULADA</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {v.detalles.map((d) => (
                      <div key={d.id} className="flex items-baseline gap-2">
                        <span
                          className="font-mono text-xs px-1.5 py-0.5 rounded"
                          style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}
                        >
                          {d.variante.producto.sku}
                        </span>
                        <span style={{ color: "var(--foreground)" }}>
                          {d.variante.producto.nombre}
                          {d.cantidad > 1 && (
                            <span style={{ color: "var(--muted-foreground)" }}> ×{d.cantidad}</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </td>
                  <td className="px-4 py-3" style={{ color: "var(--muted-foreground)" }}>
                    {v.cliente?.nombre ?? (
                      <span className="italic" style={{ opacity: 0.5 }}>Anónimo</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="px-2 py-0.5 rounded-full text-xs font-medium"
                      style={{
                        background: v.metodoPago === "credito" ? "#fef3c7" : v.metodoPago === "qr" ? "#dbeafe" : "var(--muted)",
                        color: v.metodoPago === "credito" ? "#92400e" : v.metodoPago === "qr" ? "#1e40af" : "var(--muted-foreground)",
                      }}
                    >
                      {v.metodoPago}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right" style={{ color: "var(--muted-foreground)" }}>
                    {v.descuento > 0 ? `Bs. ${v.descuento.toFixed(2)}` : "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-medium" style={{ color: "var(--foreground)" }}>
                    Bs. {v.total.toFixed(2)}
                  </td>
                  {esAdmin && (
                    <td className="px-4 py-3">
                      {!anulada && (
                        <div className="flex gap-1">
                          <button
                            onClick={() => abrirEditar(v)}
                            title="Editar venta"
                            style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", borderRadius: "6px", display: "flex" }}
                          >
                            <Pencil size={14} style={{ color: "var(--muted-foreground)" }} />
                          </button>
                          <button
                            onClick={() => setVentaAAnular(v)}
                            title="Anular venta"
                            style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", borderRadius: "6px", display: "flex" }}
                          >
                            <Ban size={14} style={{ color: "#EF4444" }} />
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}