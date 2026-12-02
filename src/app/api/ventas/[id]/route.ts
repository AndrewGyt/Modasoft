import { db } from "@/lib/db"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"

const TENANT_ID = "tendance-001"

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 })
    }

    // Solo ADMIN puede anular ventas
    const usuario = await db.usuario.findFirst({
      where: { tenantId: TENANT_ID, email: session.user.email! },
    })
    const esAdmin =
      usuario?.rol === "ADMIN" ||
      (session.user as any)?.role === "ADMIN"

    if (!esAdmin) {
      return NextResponse.json(
        { error: "Solo el administrador puede anular ventas" },
        { status: 403 }
      )
    }

    const body = await req.json()
    const { accion, motivo, metodoPago, descuento, clienteNombre, clienteTelefono, clienteId } = body

    // Verificar que la venta existe y pertenece al tenant
    const venta = await db.venta.findFirst({
      where: { id, tenantId: TENANT_ID },
      include: { detalles: true, credito: true },
    })

    if (!venta) {
      return NextResponse.json({ error: "Venta no encontrada" }, { status: 404 })
    }

    if (venta.estado === "ANULADA") {
      return NextResponse.json({ error: "Esta venta ya fue anulada" }, { status: 400 })
    }

    // ── EDITAR ────────────────────────────────────────────────────────────
    if (accion === "editar") {
      // Resolver cliente: usar clienteId existente, crear uno nuevo, o limpiar
      let resolvedClienteId: string | null = venta.clienteId

      if (clienteId === null) {
        // Limpiar cliente explícitamente
        resolvedClienteId = null
      } else if (clienteId) {
        resolvedClienteId = clienteId
      } else if (clienteNombre?.trim()) {
        // Buscar o crear cliente por nombre
        let cliente = await db.cliente.findFirst({
          where: { tenantId: TENANT_ID, nombre: clienteNombre.trim() },
        })
        if (!cliente) {
          cliente = await db.cliente.create({
            data: { tenantId: TENANT_ID, nombre: clienteNombre.trim(), telefono: clienteTelefono || null },
          })
        }
        resolvedClienteId = cliente.id
      }

      await db.venta.update({
        where: { id },
        data: {
          ...(metodoPago !== undefined && { metodoPago }),
          ...(descuento !== undefined && { descuento: parseFloat(descuento) }),
          clienteId: resolvedClienteId,
        },
      })

      return NextResponse.json({ ok: true })
    }

    // ── ANULAR ────────────────────────────────────────────────────────────
    // No permitir anular si el crédito ya tiene pagos
    if (venta.credito && venta.credito.montoPagado > 0) {
      return NextResponse.json(
        { error: "No se puede anular: el crédito ya tiene pagos registrados" },
        { status: 400 }
      )
    }

    await db.$transaction([
      db.venta.update({
        where: { id },
        data: { estado: "ANULADA", motivoAnulacion: motivo || "Sin motivo especificado" },
      }),
      ...venta.detalles.map((detalle) =>
        db.variante.update({
          where: { id: detalle.varianteId },
          data: { stockActual: { increment: detalle.cantidad } },
        })
      ),
      ...(venta.credito
        ? [db.credito.update({
            where: { id: venta.credito.id },
            data: { estado: "PENDIENTE", notas: "ANULADO - " + (motivo || "") },
          })]
        : []),
    ])

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Error al anular venta" }, { status: 500 })
  }
}
