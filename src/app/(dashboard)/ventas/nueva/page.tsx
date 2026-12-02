"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Trash2, Search, X, User, Plus } from "lucide-react"

interface Variante {
  id: string
  talla: string
  color: string
  stockActual: number
  producto: {
    id: string
    nombre: string
    sku: string
    precioVenta: number
    categoria: { nombre: string }
  }
}

interface ItemCarrito {
  varianteId: string
  nombre: string
  talla: string
  color: string
  precioUnitario: number
  cantidad: number
  stockDisponible: number
}

export default function NuevaVentaPage() {
  const router = useRouter()
  const [variantes, setVariantes] = useState<Variante[]>([])
  const [carrito, setCarrito] = useState<ItemCarrito[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [descuento, setDescuento] = useState(0)
  const [metodoPago, setMetodoPago] = useState("efectivo")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Cliente autocompletar
  const [clienteInput, setClienteInput] = useState("")
  const [clienteId, setClienteId] = useState<string | null>(null)
  const [clienteSugerencias, setClienteSugerencias] = useState<{id: string, nombre: string, telefono: string | null}[]>([])
  const [clienteDropdown, setClienteDropdown] = useState(false)
  const clienteRef = useRef<HTMLDivElement>(null)
  const [clienteFiel, setClienteFiel] = useState(false)
  const [clienteTelefono, setClienteTelefono] = useState("")
  const [creditoData, setCreditoData] = useState({
  clienteNombre: "",
  clienteTelefono: "",
  montoPagado: "",
  fechaVencimiento: "",
})

  const subtotal = carrito.reduce((acc, i) => acc + i.precioUnitario * i.cantidad, 0)
  const total = Math.max(0, subtotal - descuento)

  useEffect(() => {
    fetch("/api/productos")
      .then((r) => r.json())
      .then((productos) => {
        const todasVariantes: Variante[] = []
        productos.forEach((p: any) => {
          p.variantes.forEach((v: any) => {
            todasVariantes.push({
              ...v,
              producto: {
                id: p.id,
                nombre: p.nombre,
                sku: p.sku ?? "",
                precioVenta: p.precioVenta,
                categoria: p.categoria,
              },
            })
          })
        })
        setVariantes(todasVariantes)
      })
  }, [])

  // Buscar clientes con debounce
  useEffect(() => {
    if (!clienteInput.trim() || clienteId) {
      setClienteSugerencias([])
      return
    }
    const t = setTimeout(() => {
      fetch(`/api/clientes?q=${encodeURIComponent(clienteInput)}`)
        .then((r) => r.json())
        .then((data) => setClienteSugerencias(data.slice(0, 6)))
    }, 200)
    return () => clearTimeout(t)
  }, [clienteInput, clienteId])

  // Cerrar dropdown al clickar afuera
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) {
        setClienteDropdown(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  useEffect(() => {
    if (clienteFiel) {
      setDescuento(parseFloat((subtotal * 0.07).toFixed(2)))
    }
  }, [subtotal, clienteFiel])

  const variantesFiltradas = variantes.filter((v) => {
    if (!busqueda) return true
    const q = busqueda.toLowerCase()
    return (
      v.producto.nombre.toLowerCase().includes(q) ||
      v.producto.sku.toLowerCase().includes(q) ||
      v.talla.toLowerCase().includes(q) ||
      v.color.toLowerCase().includes(q)
    )
  })

  const agregarAlCarrito = (v: Variante) => {
    const existe = carrito.find((i) => i.varianteId === v.id)
    if (existe) {
      if (existe.cantidad >= v.stockActual) return
      setCarrito(carrito.map((i) =>
        i.varianteId === v.id ? { ...i, cantidad: i.cantidad + 1 } : i
      ))
    } else {
      setCarrito([...carrito, {
        varianteId: v.id,
        nombre: v.producto.nombre,
        talla: v.talla,
        color: v.color,
        precioUnitario: v.producto.precioVenta,
        cantidad: 1,
        stockDisponible: v.stockActual,
      }])
    }
  }

  const quitarDelCarrito = (varianteId: string) => {
    setCarrito(carrito.filter((i) => i.varianteId !== varianteId))
  }

  const cambiarCantidad = (varianteId: string, cantidad: number) => {
    if (cantidad < 1) return
    const item = carrito.find((i) => i.varianteId === varianteId)
    if (item && cantidad > item.stockDisponible) return
    setCarrito(carrito.map((i) =>
      i.varianteId === varianteId ? { ...i, cantidad } : i
    ))
  }

  const handleRegistrarVenta = async () => {
    if (carrito.length === 0) return

    // Validar ANTES de guardar nada
    if (metodoPago === "credito") {
      const nombreParaValidar = clienteInput.trim() || creditoData.clienteNombre?.trim()
      if (!nombreParaValidar) {
        setError("El crédito requiere un nombre de cliente")
        return
      }
      if (!creditoData.fechaVencimiento) {
        setError("El crédito requiere una fecha de vencimiento")
        return
      }
    }

    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/ventas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: carrito.map((i) => ({
            varianteId: i.varianteId,
            cantidad: i.cantidad,
            precioUnitario: i.precioUnitario,
          })),
          total,
          descuento,
          metodoPago,
          clienteId: clienteId || undefined,
          clienteNombre: !clienteId && clienteInput.trim() ? clienteInput.trim() : undefined,
          clienteTelefono: !clienteId && clienteInput.trim() && clienteTelefono.trim() ? clienteTelefono.trim() : undefined,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data?.error || `Error ${res.status} al registrar la venta`)
        return
      }

      if (metodoPago === "credito") {
        const clienteNombreCredito = clienteInput.trim() || creditoData.clienteNombre
        const resCredito = await fetch("/api/creditos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ventaId: data.id,
            clienteNombre: clienteNombreCredito,
            clienteTelefono: creditoData.clienteTelefono,
            montoTotal: total,
            montoPagado: parseFloat(creditoData.montoPagado) || 0,
            fechaVencimiento: creditoData.fechaVencimiento,
          }),
        })
        if (!resCredito.ok) {
          const errCredito = await resCredito.json()
          setError(errCredito?.error || "Error al registrar el crédito")
          return
        }
      }

      router.push("/ventas")
    } catch (e) {
      setError("Error de conexión. Revisá tu internet e intentá de nuevo.")
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const inputStyle = {
    background: "var(--input)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-md)",
    color: "var(--foreground)",
    padding: "8px 12px",
    fontSize: "14px",
  }

  return (
    <div className="flex gap-6 h-full">
      <div className="flex-1 space-y-4">
        <h1 className="text-2xl font-bold" style={{ color: "var(--foreground)" }}>
          Nueva venta
        </h1>

        <div
          className="flex items-center gap-2 px-3 rounded-lg border"
          style={{ background: "var(--input)", borderColor: "var(--border)" }}
        >
          <Search size={16} style={{ color: "var(--muted-foreground)", flexShrink: 0 }} />
          <input
            type="text"
            placeholder="Buscar por nombre, SKU, talla o color..."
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

        <div className="grid grid-cols-2 gap-3 overflow-y-auto" style={{ maxHeight: "calc(100vh - 260px)" }}>
          {variantesFiltradas.map((v) => (
            <button
              key={v.id}
              onClick={() => agregarAlCarrito(v)}
              disabled={v.stockActual === 0}
              style={{
                padding: "16px",
                borderRadius: "var(--radius-md)",
                border: "1px solid var(--border)",
                background: "var(--card)",
                cursor: v.stockActual === 0 ? "not-allowed" : "pointer",
                opacity: v.stockActual === 0 ? 0.5 : 1,
                textAlign: "left",
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <p className="font-medium text-sm" style={{ color: "var(--foreground)" }}>
                  {v.producto.nombre}
                </p>
                {v.producto.sku && (
                  <span
                    className="font-mono text-xs px-1.5 py-0.5 rounded shrink-0"
                    style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}
                  >
                    {v.producto.sku}
                  </span>
                )}
              </div>
              <p className="text-xs mt-1" style={{ color: "var(--muted-foreground)" }}>
                {v.talla} · {v.color} · Stock: {v.stockActual}
              </p>
              <p className="text-sm font-bold mt-2" style={{ color: "var(--foreground)" }}>
                Bs. {v.producto.precioVenta.toFixed(2)}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div
        className="w-80 flex flex-col rounded-xl border p-5 gap-4"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
      >
        <h2 className="font-bold text-lg" style={{ color: "var(--foreground)" }}>
          Carrito
        </h2>

        <div className="flex-1 space-y-3 overflow-y-auto">
          {carrito.length === 0 ? (
            <p className="text-sm text-center py-8" style={{ color: "var(--muted-foreground)" }}>
              Selecciona productos
            </p>
          ) : (
            carrito.map((item) => (
              <div
                key={item.varianteId}
                className="flex items-center gap-2 p-3 rounded-lg"
                style={{ background: "var(--muted)" }}
              >
                <div className="flex-1">
                  <p className="text-xs font-medium" style={{ color: "var(--foreground)" }}>
                    {item.nombre}
                  </p>
                  <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>
                    {item.talla} · {item.color}
                  </p>
                  <p className="text-xs font-bold mt-1" style={{ color: "var(--foreground)" }}>
                    Bs. {(item.precioUnitario * item.cantidad).toFixed(2)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => cambiarCantidad(item.varianteId, item.cantidad - 1)}
                    style={{ ...inputStyle, padding: "2px 8px", cursor: "pointer" }}
                  >-</button>
                  <span className="text-sm w-6 text-center" style={{ color: "var(--foreground)" }}>
                    {item.cantidad}
                  </span>
                  <button
                    onClick={() => cambiarCantidad(item.varianteId, item.cantidad + 1)}
                    style={{ ...inputStyle, padding: "2px 8px", cursor: "pointer" }}
                  >+</button>
                </div>
                <button onClick={() => quitarDelCarrito(item.varianteId)}>
                  <Trash2 size={14} color="var(--destructive)" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3 border-t pt-4" style={{ borderColor: "var(--border)" }}>
          {/* Campo cliente con autocompletar */}
          <div ref={clienteRef} style={{ position: "relative" }}>
            <div
              className="flex items-center gap-2 px-3 rounded-lg border"
              style={{
                background: "var(--input)",
                borderColor: clienteId ? "var(--primary)" : "var(--border)",
              }}
            >
              <User size={14} style={{ color: "var(--muted-foreground)", flexShrink: 0 }} />
              <input
                type="text"
                placeholder="Cliente (opcional)"
                value={clienteInput}
                onChange={(e) => {
                  setClienteInput(e.target.value)
                  setClienteId(null)
                  setClienteDropdown(true)
                }}
                onFocus={() => { if (clienteInput && !clienteId) setClienteDropdown(true) }}
                style={{
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  fontSize: "14px",
                  color: "var(--foreground)",
                  padding: "9px 0",
                  width: "100%",
                }}
              />
              {clienteInput && (
                <button
                  onClick={() => { setClienteInput(""); setClienteId(null); setClienteSugerencias([]); setClienteTelefono("") }}
                  style={{ background: "none", border: "none", cursor: "pointer", display: "flex" }}
                >
                  <X size={13} style={{ color: "var(--muted-foreground)" }} />
                </button>
              )}
            </div>

            {/* Dropdown sugerencias */}
            {clienteDropdown && (clienteSugerencias.length > 0 || clienteInput.trim()) && (
              <div
                className="absolute left-0 right-0 rounded-lg border shadow-lg overflow-hidden z-50"
                style={{ top: "calc(100% + 4px)", background: "var(--card)", borderColor: "var(--border)" }}
              >
                {clienteSugerencias.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => { setClienteInput(c.nombre); setClienteId(c.id); setClienteDropdown(false); setClienteTelefono("") }}
                    style={{
                      display: "flex", alignItems: "center", gap: 10,
                      width: "100%", padding: "10px 14px",
                      background: "transparent", border: "none",
                      borderBottom: "1px solid var(--border)",
                      cursor: "pointer", textAlign: "left",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "var(--muted)")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <User size={14} style={{ color: "var(--muted-foreground)", flexShrink: 0 }} />
                    <div>
                      <p className="text-sm font-medium" style={{ color: "var(--foreground)" }}>{c.nombre}</p>
                      {c.telefono && (
                        <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>{c.telefono}</p>
                      )}
                    </div>
                  </button>
                ))}
                {/* Opción crear nuevo */}
                {clienteInput.trim() && !clienteSugerencias.find((c) => c.nombre.toLowerCase() === clienteInput.toLowerCase()) && (
                  <button
                    onClick={() => { setClienteId(null); setClienteDropdown(false) }}
                    style={{
                      display: "flex", alignItems: "center", gap: 10,
                      width: "100%", padding: "10px 14px",
                      background: "transparent", border: "none",
                      cursor: "pointer", textAlign: "left",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "var(--muted)")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <Plus size={14} style={{ color: "var(--primary)", flexShrink: 0 }} />
                    <p className="text-sm" style={{ color: "var(--primary)" }}>
                      Crear &quot;{clienteInput}&quot; como nuevo cliente
                    </p>
                  </button>
                )}
              </div>
            )}
            {clienteId && (
              <p className="text-xs mt-1" style={{ color: "var(--primary)" }}>
                ✓ Cliente registrado seleccionado
              </p>
            )}
            {/* Celular para cliente nuevo */}
            {clienteInput.trim() && !clienteId && (
              <input
                type="tel"
                placeholder="Celular (opcional)"
                value={clienteTelefono}
                onChange={(e) => setClienteTelefono(e.target.value)}
                style={{ ...inputStyle, width: "100%", marginTop: "6px" }}
              />
            )}
          </div>

          <div className="flex justify-between text-sm" style={{ color: "var(--muted-foreground)" }}>
            <span>Subtotal</span>
            <span>Bs. {subtotal.toFixed(2)}</span>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={clienteFiel}
                onChange={(e) => {
                  setClienteFiel(e.target.checked)
                  if (e.target.checked) {
                    setDescuento(parseFloat((subtotal * 0.07).toFixed(2)))
                  } else {
                    setDescuento(0)
                  }
                }}
              />
              <span className="text-sm" style={{ color: "var(--muted-foreground)" }}>
                Cliente fiel (7% descuento)
              </span>
            </label>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm" style={{ color: "var(--muted-foreground)" }}>Descuento (Bs.)</span>
              <input
                type="number"
                value={descuento}
                onChange={(e) => {
                  setDescuento(parseFloat(e.target.value) || 0)
                  setClienteFiel(false)
                }}
                style={{ ...inputStyle, width: "90px", textAlign: "right" }}
              />
            </div>
          </div>

          <div className="flex justify-between font-bold" style={{ color: "var(--foreground)" }}>
            <span>Total</span>
            <span>Bs. {total.toFixed(2)}</span>
          </div>

          <select
            value={metodoPago}
            onChange={(e) => setMetodoPago(e.target.value)}
            style={{ ...inputStyle, width: "100%" }}
          >
            <option value="efectivo">Efectivo</option>
            <option value="transferencia">Transferencia</option>
            <option value="qr">QR</option>
            <option value="tarjeta">Tarjeta</option>
            <option value="credito">Crédito</option>
          
            
          </select>

                  {metodoPago === "credito" && (
          <div className="space-y-2 p-3 rounded-lg" style={{ background: "var(--muted)" }}>
            <p className="text-xs font-semibold" style={{ color: "var(--muted-foreground)" }}>DATOS DEL CRÉDITO</p>
            <input
              placeholder="Teléfono (opcional)"
              value={creditoData.clienteTelefono}
              onChange={(e) => setCreditoData({ ...creditoData, clienteTelefono: e.target.value })}
              style={{ ...inputStyle, width: "100%", marginBottom: "6px" }}
            />
            <input
              placeholder="Monto inicial (abono)"
              type="number"
              value={creditoData.montoPagado}
              onChange={(e) => setCreditoData({ ...creditoData, montoPagado: e.target.value })}
              style={{ ...inputStyle, width: "100%", marginBottom: "6px" }}
            />
            <input
              type="date"
              value={creditoData.fechaVencimiento}
              onChange={(e) => setCreditoData({ ...creditoData, fechaVencimiento: e.target.value })}
              style={{ ...inputStyle, width: "100%" }}
            />
          </div>
        )}
          

          {error && (
            <div
              className="p-3 rounded-lg text-xs font-medium"
              style={{ background: "var(--destructive)", color: "white" }}
            >
              {error}
            </div>
          )}

          <button
            onClick={handleRegistrarVenta}
            disabled={carrito.length === 0 || loading}
            style={{
              width: "100%",
              padding: "12px",
              borderRadius: "var(--radius-md)",
              border: "none",
              background: carrito.length === 0 ? "var(--muted)" : "var(--primary)",
              color: carrito.length === 0 ? "var(--muted-foreground)" : "var(--primary-foreground)",
              fontSize: "14px",
              fontWeight: 600,
              cursor: carrito.length === 0 || loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "Registrando..." : "Registrar venta"}
          </button>
        </div>
      </div>
    </div>
  )
}