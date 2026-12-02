import { db } from "@/lib/db"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"

const TENANT_ID = "tendance-001"

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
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
    const { motivo } = body

    // Verificar que la venta existe y pertenece al tenant
    const venta = await db.venta.findFirst({
      where: { id: params.id, tenantId: TENANT_ID },
      include: {
        detalles: true,
        credito: true,
      },
    })

    if (!venta) {
      return NextResponse.json({ error: "Venta no encontrada" }, { status: 404 })
    }

    if (venta.estado === "ANULADA") {
      return NextResponse.json({ error: "Esta venta ya fue anulada" }, { status: 400 })
    }

    // No permitir anular si el crédito ya tiene pagos
    if (venta.credito && venta.credito.montoPagado > 0) {
      return NextResponse.json(
        { error: "No se puede anular: el crédito ya tiene pagos registrados" },
        { status: 400 }
      )
    }

    // Anular venta + devolver stock en una transacción
    await db.$transaction([
      // Marcar venta como anulada
      db.venta.update({
        where: { id: params.id },
        data: {
          estado: "ANULADA",
          motivoAnulacion: motivo || "Sin motivo especificado",
        },
      }),
      // Devolver stock de cada ítem
      ...venta.detalles.map((detalle) =>
        db.variante.update({
          where: { id: detalle.varianteId },
          data: { stockActual: { increment: detalle.cantidad } },
        })
      ),
      // Anular crédito si existe
      ...(venta.credito
        ? [
            db.credito.update({
              where: { id: venta.credito.id },
              data: { estado: "PENDIENTE", notas: "ANULADO - " + (motivo || "") },
            }),
          ]
        : []),
    ])

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Error al anular venta" }, { status: 500 })
  }
}
