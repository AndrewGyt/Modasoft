import { db } from "@/lib/db"
import { NextResponse } from "next/server"

const TENANT_ID = "tendance-001"

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const prefijo = searchParams.get("prefijo") // ej: "IAN" o "IAS"

  // 1. Detectar todos los prefijos disponibles en la DB
  if (!prefijo) {
    const productos = await db.producto.findMany({
      where: { tenantId: TENANT_ID },
      select: { sku: true },
    })

    const prefijos = [
      ...new Set(
        productos
          .map((p) => p.sku.split("-")[0])
          .filter((p) => p.length >= 2 && p.length <= 5)
      ),
    ].sort()

    return NextResponse.json({ prefijos })
  }

  // 2. Métricas del lote seleccionado
  const productos = await db.producto.findMany({
    where: {
      tenantId: TENANT_ID,
      sku: { startsWith: prefijo + "-" },
    },
    include: {
      variantes: {
        include: {
          detallesVenta: {
            include: {
              venta: { select: { createdAt: true, total: true } },
            },
          },
        },
      },
    },
    orderBy: { nombre: "asc" },
  })

  if (productos.length === 0) {
    return NextResponse.json({ error: "No se encontraron productos con ese prefijo" }, { status: 404 })
  }

  // Fecha más antigua de creación de producto del lote (días en tienda)
  const productosConFecha = await db.producto.findMany({
    where: { tenantId: TENANT_ID, sku: { startsWith: prefijo + "-" } },
    orderBy: { nombre: "asc" },
    select: { nombre: true, sku: true, precioVenta: true, precioCompra: true },
  })

  // Usar variantes para calcular métricas
  let costoTotal = 0
  let valorVenta = 0
  let stockInicialTotal = 0
  let stockActualTotal = 0
  let unidadesVendidas = 0
  let recaudado = 0

  // Para evolución por mes: { "2026-11": cantidad }
  const ventasPorMes: Record<string, number> = {}

  // Para top 10: { nombre: { cantidad, total } }
  const topMap: Record<string, { nombre: string; sku: string; cantidad: number; recaudado: number }> = {}

  for (const producto of productos) {
    for (const variante of producto.variantes) {
      const stockInicial = (variante as any).stockInicial ?? 0
      const stockActual = variante.stockActual

      costoTotal += producto.precioCompra * stockInicial
      valorVenta += producto.precioVenta * stockInicial
      stockInicialTotal += stockInicial
      stockActualTotal += stockActual

      for (const detalle of variante.detallesVenta) {
        unidadesVendidas += detalle.cantidad
        recaudado += detalle.precioUnitario * detalle.cantidad

        // Evolución por mes
        const mes = detalle.venta.createdAt.toISOString().slice(0, 7)
        ventasPorMes[mes] = (ventasPorMes[mes] ?? 0) + detalle.cantidad

        // Top productos
        const key = producto.id
        if (!topMap[key]) {
          topMap[key] = { nombre: producto.nombre, sku: producto.sku, cantidad: 0, recaudado: 0 }
        }
        topMap[key].cantidad += detalle.cantidad
        topMap[key].recaudado += detalle.precioUnitario * detalle.cantidad
      }
    }
  }

  const margenPotencial = costoTotal > 0
    ? ((valorVenta - costoTotal) / costoTotal) * 100
    : 0

  const pctLiquidado = stockInicialTotal > 0
    ? (unidadesVendidas / stockInicialTotal) * 100
    : 0

  // Proyección de liquidación: ritmo de últimos 30 días
  const hace30dias = new Date()
  hace30dias.setDate(hace30dias.getDate() - 30)
  let vendidosUltimos30 = 0
  for (const producto of productos) {
    for (const variante of producto.variantes) {
      for (const detalle of variante.detallesVenta) {
        if (new Date(detalle.venta.createdAt) >= hace30dias) {
          vendidosUltimos30 += detalle.cantidad
        }
      }
    }
  }
  const ritmo30 = vendidosUltimos30 / 30 // unidades por día
  const diasParaAgotar = ritmo30 > 0 ? Math.ceil(stockActualTotal / ritmo30) : null

  // Alerta lote lento: >60% stock sin vender y no tenemos fecha de entrada
  // Usamos pctLiquidado < 40 como proxy de "lento"
  const loteLento = pctLiquidado < 40 && stockInicialTotal > 0

  // Evolución por mes ordenada
  const evolucion = Object.entries(ventasPorMes)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mes, cantidad]) => ({ mes, cantidad }))

  // Top 10
  const top10 = Object.values(topMap)
    .sort((a, b) => b.cantidad - a.cantidad)
    .slice(0, 10)

  return NextResponse.json({
    prefijo,
    totalProductos: productos.length,
    costoTotal,
    valorVenta,
    margenPotencial,
    stockInicialTotal,
    stockActualTotal,
    unidadesVendidas,
    recaudado,
    pctLiquidado,
    diasParaAgotar,
    loteLento,
    evolucion,
    top10,
  })
}
