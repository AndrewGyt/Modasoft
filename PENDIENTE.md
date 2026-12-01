# Pendientes ModaSoft

## Reporte por inventario/lote

### Métricas a implementar
| Métrica | Lógica |
|---|---|
| Costo total del lote | `sum(precioCompra × stockInicial)` de variantes con ese prefijo SKU |
| Valor a precio de venta | `sum(precioVenta × stockInicial)` |
| Margen potencial | `(valorVenta - costoTotal) / costoTotal × 100` |
| Vendido hasta hoy | `sum(cantidad)` de DetalleVenta donde variante.sku empieza con el prefijo |
| Recaudado | `sum(total)` de esas ventas |
| Stock restante | `sum(stockActual)` actual |
| % liquidado | `vendido / stockInicial × 100` |
| Evolución por mes | gráfico de barras: cuánto se vendió de ese lote cada mes |
| Top 10 del lote | los productos más vendidos dentro del lote |

### Extras útiles
- **Días en tienda** — días desde la fecha del primer producto creado con ese prefijo SKU. Útil para decidir si bajar precio.
- **Proyección de liquidación** — a ritmo de ventas de los últimos 30 días, en cuántos días se agota el stock restante.
- **Alerta de lote lento** — si el lote tiene >60% stock sin vender y lleva >60 días, marcar en rojo.

### Nota sobre márgenes
- El margen potencial es un **estimado a precio de venta lleno**
- Descuentos (ej: Black Friday 15%) o prendas dadas de baja pueden afectar el margen final
- Aclarar esto en la UI con una nota

### Convención SKU
- `IAN-` = Inventario Noviembre (marca: Cheers)
- `IAS-` = Inventario Septiembre (marca: Pury)

### Prerequisito
- Migración `stockInicial` en tabla `Variante` — correr en terminal local:
  ```bash
  npx prisma migrate dev --name add_stock_inicial_to_variante
  ```
- Luego cargar stock inicial de cada prenda desde los Excel de Cheers (IAN) y Pury (IAS)
