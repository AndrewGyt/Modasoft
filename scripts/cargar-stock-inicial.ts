import { PrismaClient } from "@prisma/client"

const db = new PrismaClient()
const TENANT_ID = "tendance-001"

const IAN = [
  { sku: "IAN-89396", cant: 2 },
  { sku: "IAN-90699", cant: 3 },
  { sku: "IAN-88196", cant: 2 },
  { sku: "IAN-89355", cant: 3 },
  { sku: "IAN-88197", cant: 1 },
  { sku: "IAN-85597", cant: 3 },
  { sku: "IAN-91799", cant: 2 },
  { sku: "IAN-91796", cant: 2 },
  { sku: "IAN-88499", cant: 5 },
  { sku: "IAN-88498", cant: 5 },
  { sku: "IAN-88696", cant: 2 },
  { sku: "IAN-86995", cant: 3 },
  { sku: "IAN-81098", cant: 3 },
  { sku: "IAN-80699", cant: 3 },
  { sku: "IAN-47499", cant: 2 },
  { sku: "IAN-65068", cant: 1 },
  { sku: "IAN-6122600", cant: 3 },
  { sku: "IAN-6200700", cant: 2 },
  { sku: "IAN-6302800", cant: 1 },
  { sku: "IAN-6112000", cant: 1 },
  { sku: "IAN-6117200", cant: 1 },
  { sku: "IAN-6114800", cant: 1 },
  { sku: "IAN-6123400", cant: 2 },
  { sku: "IAN-6302600", cant: 1 },
  { sku: "IAN-6112500", cant: 1 },
]

const IAS = [
  { sku: "IAS-6207700", cant: 2 },
  { sku: "IAS-5183208", cant: 2 },
  { sku: "IAS-6102500", cant: 3 },
  { sku: "IAS-6116900", cant: 2 },
  { sku: "IAS-6116500", cant: 3 },
  { sku: "IAS-5184400", cant: 2 },
  { sku: "IAS-6208400", cant: 4 },
  { sku: "IAS-6208600", cant: 3 },
  { sku: "IAS-6208800", cant: 1 },
  { sku: "IAS-6201700", cant: 3 },
  { sku: "IAS-6205400", cant: 2 },
  { sku: "IAS-6207100", cant: 5 },
  { sku: "IAS-6117800", cant: 3 },
  { sku: "IAS-6117500", cant: 3 },
  { sku: "IAS-6103400", cant: 3 },
  { sku: "IAS-6117200", cant: 3 },
  { sku: "IAS-6114800", cant: 2 },
  { sku: "IAS-6119100", cant: 4 },
  { sku: "IAS-6118200", cant: 4 },
  { sku: "IAS-6114000", cant: 5 },
  { sku: "IAS-6303600", cant: 3 },
  { sku: "IAS-6302600", cant: 3 },
  { sku: "IAS-5438500", cant: 1 },
]

async function main() {
  const todos = [...IAN, ...IAS]
  let ok = 0
  let noEncontrado: string[] = []

  for (const item of todos) {
    const producto = await db.producto.findFirst({
      where: { tenantId: TENANT_ID, sku: item.sku },
      include: { variantes: true },
    })

    if (!producto) {
      noEncontrado.push(item.sku)
      continue
    }

    for (const variante of producto.variantes) {
      await db.variante.update({
        where: { id: variante.id },
        data: { stockInicial: item.cant },
      })
    }

    console.log(`✓ ${item.sku} → stockInicial = ${item.cant}`)
    ok++
  }

  console.log(`\n✅ Actualizados: ${ok}`)
  if (noEncontrado.length > 0) {
    console.log(`⚠️  No encontrados en DB: ${noEncontrado.join(", ")}`)
    console.log("   → Verificá que el SKU en la DB coincida exactamente.")
  }
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect())
