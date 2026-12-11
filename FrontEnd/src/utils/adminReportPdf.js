import axios from 'axios';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const API_URL = 'http://127.0.0.1:8000/api';

const COLORS = {
    navy: [0, 51, 102],
    navyDark: [0, 31, 63],
    red: [217, 83, 79],
    gold: [212, 175, 55],
    emerald: [22, 101, 52],
    amber: [180, 83, 9],
    slateDark: [30, 41, 59],
    slateMuted: [100, 116, 139],
    bgLight: [248, 250, 252],
    borderLight: [226, 232, 240],
};

const formatCOP = (n) =>
    '$' + Number(n || 0).toLocaleString('es-CO', { maximumFractionDigits: 0 });

const ensurePageSpace = (doc, currentY, neededHeight = 40) => {
    const safeY = Number.isFinite(currentY) ? currentY : 40;
    const pageHeight = doc.internal.pageSize.height;
    if (safeY + neededHeight > pageHeight - 18) {
        doc.addPage();
        return 22;
    }
    return safeY;
};

const getNextYAfterTable = (doc, fallbackY) => {
    const lastY = doc.lastAutoTable?.finalY;
    const base = Number.isFinite(lastY) && lastY > fallbackY ? lastY : fallbackY + 18;
    return base + 10;
};

const drawSectionHeading = (doc, y, numberText, titleText) => {
    const nextY = ensurePageSpace(doc, y, 22);
    doc.setFillColor(...COLORS.navy);
    doc.rect(14, nextY - 4.5, 3, 6.5, 'F');

    doc.setTextColor(...COLORS.navy);
    doc.setFontSize(11.5);
    doc.setFont(undefined, 'bold');
    doc.text(`${numberText}. ${titleText}`, 19.5, nextY);
    doc.setFont(undefined, 'normal');
    return nextY + 5;
};

const drawKpiCards = (doc, startY, cards) => {
    const cardW = 43.5;
    const cardH = 22;
    const gap = 2.6;

    cards.forEach((card, idx) => {
        const x = 14 + idx * (cardW + gap);
        doc.setFillColor(...COLORS.bgLight);
        doc.setDrawColor(...COLORS.borderLight);
        doc.roundedRect(x, startY, cardW, cardH, 2, 2, 'FD');

        doc.setFillColor(...(card.accent || COLORS.navy));
        doc.rect(x, startY, cardW, 1.8, 'F');

        doc.setFontSize(7.5);
        doc.setTextColor(...COLORS.slateMuted);
        doc.text(String(card.label || '').toUpperCase(), x + 3, startY + 7.5);

        doc.setFontSize(11.5);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(...COLORS.slateDark);
        doc.text(String(card.value ?? '0'), x + 3, startY + 14.5);

        doc.setFont(undefined, 'normal');
        doc.setFontSize(7);
        doc.setTextColor(...(card.accent || COLORS.slateMuted));
        doc.text(String(card.sub || ''), x + 3, startY + 19.5);
    });

    return startY + cardH + 10;
};

const drawBarChart = (
    doc,
    startY,
    titulo,
    items,
    { getLabel, getValue, formatValue, getBarColor }
) => {
    if (!Array.isArray(items) || items.length === 0) return startY;

    const barHeight = 6.8;
    const gap = 4.6;
    let y = ensurePageSpace(doc, startY, 34);

    doc.setFontSize(9.5);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(...COLORS.slateDark);
    doc.text(titulo, 14, y);
    doc.setFont(undefined, 'normal');
    y += 6;

    const maxVal = Math.max(1, ...items.map((it) => Number(getValue(it)) || 0));
    const labelX = 14;
    const barX = 68;
    const maxBarWidth = 84;

    items.forEach((it) => {
        y = ensurePageSpace(doc, y, barHeight + gap + 4);
        const val = Number(getValue(it)) || 0;
        const width = val <= 0 ? 0 : Math.max(3, Math.round((val / maxVal) * maxBarWidth));
        const barColor = getBarColor ? getBarColor(it, val) : COLORS.navy;

        doc.setFontSize(8.2);
        doc.setTextColor(...COLORS.slateDark);
        doc.text(String(getLabel(it) || '').slice(0, 27), labelX, y + 4.8);

        doc.setFillColor(...COLORS.borderLight);
        doc.rect(barX, y, maxBarWidth, barHeight, 'F');

        if (width > 0) {
            doc.setFillColor(...barColor);
            doc.rect(barX, y, width, barHeight, 'F');
        }

        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
        doc.text(formatValue(val, it), barX + maxBarWidth + 4, y + 4.8);

        y += barHeight + gap;
    });

    return y + 6;
};

const resumirPedidosDesdeLista = (lista) => {
    const arr = Array.isArray(lista) ? lista : [];
    let entregados = 0;
    let cancelados = 0;
    let pendientes = 0;

    arr.forEach((p) => {
        const est = String(p?.estado || '').toLowerCase();
        if (est.includes('cancel')) cancelados += 1;
        else if (est.includes('entregad') || est.includes('completad')) entregados += 1;
        else pendientes += 1;
    });

    return {
        total: arr.length,
        entregados,
        pendientes,
        cancelados,
    };
};

const resumirCitas = (citasAgenda) => {
    const arr = Array.isArray(citasAgenda) ? citasAgenda : [];
    const resumen = {
        total: arr.length,
        Pendiente: 0,
        Confirmada: 0,
        Completada: 0,
        Cancelada: 0,
    };

    arr.forEach((c) => {
        const lower = String(c?.estado || 'Pendiente').trim().toLowerCase();
        if (lower.startsWith('confirm')) resumen.Confirmada += 1;
        else if (lower.startsWith('complet')) resumen.Completada += 1;
        else if (lower.startsWith('cancel')) resumen.Cancelada += 1;
        else resumen.Pendiente += 1;
    });

    return resumen;
};

export const generateAdminExecutivePDF = async ({
    stats,
    citasAgenda = [],
    adminUser = null,
    headers = {},
}) => {
    let reporte = {
        ...stats,
        pedidosResumen: null,
        devolucionesResumen: null,
    };

    const [adminRes, pedidosRes, devRes] = await Promise.allSettled([
        axios.get(`${API_URL}/admin/reports/dashboard`, { headers }),
        axios.get(`${API_URL}/pedidos`, { headers }),
        axios.get(`${API_URL}/devoluciones`, { headers }),
    ]);

    if (adminRes.status === 'fulfilled' && adminRes.value.data?.success) {
        const d = adminRes.value.data.data || {};
        reporte = {
            ...reporte,
            totalIngresos: Number(d.total_ingresos ?? reporte.totalIngresos ?? 0),
            totalVentas: reporte.totalVentas || Number(d.total_ventas_count ?? 0),
            stockCritico: Number(d.stock_critico_count ?? reporte.stockCritico ?? 0),
            ventasMensuales: Array.isArray(d.ventas_mensuales)
                ? d.ventas_mensuales.filter(
                      (m) => Number(m.total || 0) > 0 || Number(m.cantidad_ventas || 0) > 0
                  )
                : reporte.ventasMensuales,
            topProductos: Array.isArray(d.top_productos) ? d.top_productos : reporte.topProductos,
            productosStock: Array.isArray(d.productos_stock)
                ? d.productos_stock
                : reporte.productosStock,
            pedidosResumen: d.pedidos_resumen || null,
            devolucionesResumen: d.devoluciones_resumen || null,
        };
    }

    if (!reporte.pedidosResumen && pedidosRes.status === 'fulfilled') {
        const rawPedidos = Array.isArray(pedidosRes.value.data)
            ? pedidosRes.value.data
            : pedidosRes.value.data?.data || [];
        reporte.pedidosResumen = resumirPedidosDesdeLista(rawPedidos);
    }

    if (!reporte.devolucionesResumen && devRes.status === 'fulfilled') {
        const rawDev = Array.isArray(devRes.value.data)
            ? devRes.value.data
            : devRes.value.data?.data || [];
        const arrDev = Array.isArray(rawDev) ? rawDev : [];
        reporte.devolucionesResumen = {
            total: arrDev.length,
            pendientes: arrDev.filter((d) =>
                String(d?.estado || '').toLowerCase().includes('pendient')
            ).length,
        };
    }

    const pedidosInfo = reporte.pedidosResumen || {
        total: 0,
        entregados: 0,
        pendientes: 0,
        cancelados: 0,
    };
    const devInfo = reporte.devolucionesResumen || { total: 0, pendientes: 0 };
    const citasInfo = resumirCitas(citasAgenda);

    const tasaEntrega =
        pedidosInfo.total > 0
            ? Math.round((pedidosInfo.entregados / pedidosInfo.total) * 100)
            : 0;
    const ticketPromedio =
        Number(reporte.totalVentas) > 0
            ? Number(reporte.totalIngresos || 0) / Number(reporte.totalVentas)
            : 0;

    const doc = new jsPDF();
    const fechaEmision = `${new Date().toLocaleDateString('es-CO')} · ${new Date().toLocaleTimeString('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
    })}`;

    // Encabezado Corporativo
    doc.setFillColor(...COLORS.navy);
    doc.rect(0, 0, 210, 34, 'F');
    doc.setFillColor(...COLORS.red);
    doc.rect(0, 34, 210, 2.5, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(17);
    doc.setFont(undefined, 'bold');
    doc.text('REPORTE EJECUTIVO INTEGRAL — JACKETSCORP', 14, 15);
    doc.setFont(undefined, 'normal');
    doc.setFontSize(9);
    doc.text(
        `Generado por: ${adminUser?.name || 'Administrador'} | Fecha: ${fechaEmision}`,
        14,
        23
    );
    doc.text('Consolidado de Ventas, Inventario, Pedidos Verificados y Agenda de Citas', 14, 29);

    // Tarjetas KPI superiores
    let y = drawKpiCards(doc, 42, [
        {
            label: 'Ingresos Totales',
            value: formatCOP(reporte.totalIngresos),
            sub: `Ticket prom: ${formatCOP(ticketPromedio)}`,
            accent: COLORS.navy,
        },
        {
            label: 'Ventas Registradas',
            value: String(reporte.totalVentas ?? 0),
            sub: `${reporte.totalProductos ?? 0} productos activos`,
            accent: COLORS.emerald,
        },
        {
            label: 'Pedidos Entregados',
            value: `${pedidosInfo.entregados}/${pedidosInfo.total}`,
            sub: `Cumplimiento: ${tasaEntrega}%`,
            accent: COLORS.gold,
        },
        {
            label: 'Stock Crítico',
            value: String(reporte.stockCritico ?? 0),
            sub: `${citasInfo.total} citas registradas`,
            accent: Number(reporte.stockCritico) > 0 ? COLORS.red : COLORS.emerald,
        },
    ]);

    // 1. Resumen Ejecutivo Consolidado
    y = drawSectionHeading(doc, y, '1', 'Resumen Ejecutivo del Sistema');
    autoTable(doc, {
        startY: y,
        head: [['Módulo / Indicador', 'Métrica Actual', 'Detalle Operativo']],
        body: [
            [
                'Ventas e Ingresos',
                formatCOP(reporte.totalIngresos),
                `${reporte.totalVentas ?? 0} transacciones · Ticket promedio ${formatCOP(ticketPromedio)}`,
            ],
            [
                'Catálogo e Inventario',
                `${reporte.totalProductos ?? 0} referencias`,
                `${reporte.stockCritico ?? 0} ítem(s) en stock bajo o agotado`,
            ],
            [
                'Pedidos y Verificación',
                `${pedidosInfo.total} pedidos`,
                `${pedidosInfo.entregados} entregados · ${pedidosInfo.pendientes} pendientes · ${pedidosInfo.cancelados} cancelados`,
            ],
            [
                'Devoluciones',
                `${devInfo.total} solicitudes`,
                `${devInfo.pendientes} pendiente(s) de revisión`,
            ],
            [
                'Agendamiento de Citas',
                `${citasInfo.total} citas`,
                `${citasInfo.Confirmada} confirmadas · ${citasInfo.Completada} completadas · ${citasInfo.Pendiente} pendientes`,
            ],
        ],
        theme: 'grid',
        headStyles: { fillColor: COLORS.navy, halign: 'left' },
        columnStyles: {
            0: { fontStyle: 'bold', cellWidth: 48 },
            1: { halign: 'right', fontStyle: 'bold', cellWidth: 38 },
        },
    });

    // 2. Rendimiento Mensual de Ventas
    y = drawSectionHeading(doc, getNextYAfterTable(doc, y), '2', 'Rendimiento Mensual de Ventas');
    const tablaMesStart = y;
    autoTable(doc, {
        startY: tablaMesStart,
        head: [['Mes', 'Cantidad de Ventas', 'Ingresos ($)', 'Promedio por Venta']],
        body: reporte.ventasMensuales.length
            ? reporte.ventasMensuales.map((m) => {
                  const cant = Number(m.cantidad_ventas ?? 0);
                  const tot = Number(m.total ?? 0);
                  return [
                      m.mes,
                      String(cant),
                      formatCOP(tot),
                      formatCOP(cant > 0 ? tot / cant : 0),
                  ];
              })
            : [['Sin movimientos mensuales registrados', '0', '$0', '$0']],
        theme: 'striped',
        headStyles: { fillColor: COLORS.navy },
        columnStyles: {
            1: { halign: 'center' },
            2: { halign: 'right', fontStyle: 'bold' },
            3: { halign: 'right' },
        },
    });

    y = drawBarChart(
        doc,
        getNextYAfterTable(doc, tablaMesStart),
        'Distribución de Ingresos Mensuales ($)',
        reporte.ventasMensuales,
        {
            getLabel: (m) => m.mes,
            getValue: (m) => m.total,
            formatValue: (v) => formatCOP(v),
            getBarColor: () => COLORS.gold,
        }
    );

    // 3. Productos Más Vendidos y Participación
    y = drawSectionHeading(doc, y, '3', 'Productos Más Vendidos y Participación');
    const totalUnidadesTop = reporte.topProductos.reduce(
        (acc, p) => acc + (Number(p.total_vendido) || 0),
        0
    );
    const tablaTopStart = y;

    autoTable(doc, {
        startY: tablaTopStart,
        head: [['Producto', 'Unidades', '% Participación', 'Ingresos Generados']],
        body: reporte.topProductos.length
            ? reporte.topProductos.map((p) => {
                  const und = Number(p.total_vendido ?? 0);
                  const pct =
                      totalUnidadesTop > 0
                          ? `${((und / totalUnidadesTop) * 100).toFixed(1)}%`
                          : '0%';
                  return [
                      p.nombre,
                      String(und),
                      pct,
                      formatCOP(p.ingresos_generados ?? 0),
                  ];
              })
            : [['Sin ventas registradas en detalle_ventas', '0', '0%', '$0']],
        theme: 'grid',
        headStyles: { fillColor: COLORS.red },
        columnStyles: {
            1: { halign: 'center' },
            2: { halign: 'center' },
            3: { halign: 'right', fontStyle: 'bold' },
        },
    });

    y = drawBarChart(
        doc,
        getNextYAfterTable(doc, tablaTopStart),
        'Volumen de Unidades Vendidas por Producto',
        reporte.topProductos,
        {
            getLabel: (p) => p.nombre,
            getValue: (p) => p.total_vendido,
            formatValue: (v) => `${v} und.`,
            getBarColor: () => COLORS.red,
        }
    );

    // 4. Control de Inventario y Alertas de Stock
    y = drawSectionHeading(doc, y, '4', 'Control de Inventario y Niveles de Stock');
    const tablaInvStart = y;
    autoTable(doc, {
        startY: tablaInvStart,
        head: [['Referencia / Ítem', 'Stock Actual', 'Stock Mínimo', 'Estado']],
        body: reporte.productosStock.length
            ? reporte.productosStock.map((item) => {
                  const cant = Number(item.stock) || 0;
                  const min = Number(item.stock_minimo) || 0;
                  const estado =
                      item.estado ||
                      (cant <= 0 ? 'Agotado' : cant <= min ? 'Stock Bajo' : 'Disponible');
                  return [item.nombre, String(cant), String(min), estado];
              })
            : [['Sin registros en inventarios', '0', '0', '-']],
        theme: 'striped',
        headStyles: { fillColor: COLORS.slateDark },
        columnStyles: {
            1: { halign: 'center' },
            2: { halign: 'center' },
            3: { halign: 'center', fontStyle: 'bold' },
        },
        didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 3) {
                const text = String(data.cell.raw || '').toLowerCase();
                if (text.includes('agotad')) data.cell.styles.textColor = COLORS.red;
                else if (text.includes('bajo')) data.cell.styles.textColor = COLORS.amber;
                else if (text.includes('dispon')) data.cell.styles.textColor = COLORS.emerald;
            }
        },
    });

    y = drawBarChart(
        doc,
        getNextYAfterTable(doc, tablaInvStart),
        'Nivel de Existencias por Referencia (Verde: Óptimo | Ámbar: Bajo | Rojo: Agotado)',
        reporte.productosStock,
        {
            getLabel: (item) => item.nombre,
            getValue: (item) => item.stock,
            formatValue: (v) => `${v} und.`,
            getBarColor: (item, val) => {
                const min = Number(item.stock_minimo) || 0;
                if (val <= 0) return COLORS.red;
                if (val <= min) return COLORS.amber;
                return COLORS.emerald;
            },
        }
    );

    // 5. Estado Operativo de Pedidos y Citas
    y = drawSectionHeading(doc, y, '5', 'Operación de Pedidos y Agenda de Citas');
    const tablaOpStart = y;
    autoTable(doc, {
        startY: tablaOpStart,
        head: [['Área Operativa', 'Estado', 'Cantidad', 'Observación']],
        body: [
            ['Pedidos', 'Entregados y Confirmados', String(pedidosInfo.entregados), 'Verificados con código de registro'],
            ['Pedidos', 'Pendientes de Entrega', String(pedidosInfo.pendientes), 'En preparación o tránsito'],
            ['Pedidos', 'Cancelados', String(pedidosInfo.cancelados), 'Órdenes anuladas'],
            ['Citas', 'Confirmadas / Completadas', String(citasInfo.Confirmada + citasInfo.Completada), 'Atención agendada en tienda o virtual'],
            ['Citas', 'Pendientes por Confirmar', String(citasInfo.Pendiente), 'Requieren seguimiento administrativo'],
            ['Devoluciones', 'Pendientes de Gestión', String(devInfo.pendientes), `De ${devInfo.total} registradas en total`],
        ],
        theme: 'grid',
        headStyles: { fillColor: COLORS.navy },
        columnStyles: {
            0: { fontStyle: 'bold' },
            2: { halign: 'center', fontStyle: 'bold' },
        },
    });

    // 6. Recomendaciones y Alertas Gerenciales
    y = drawSectionHeading(doc, getNextYAfterTable(doc, tablaOpStart), '6', 'Alertas y Recomendaciones Ejecutivas');
    const alertas = [];
    if (Number(reporte.stockCritico) > 0) {
        alertas.push(
            `Reabastecimiento prioritario: existen ${reporte.stockCritico} referencia(s) en stock bajo o agotado que requieren orden de reposición.`
        );
    }
    if (pedidosInfo.pendientes > 0) {
        alertas.push(
            `Despacho y verificación: hay ${pedidosInfo.pendientes} pedido(s) pendiente(s) de entrega; recuerda validarlos mediante el módulo Verificador de Pedidos.`
        );
    }
    if (citasInfo.Pendiente > 0) {
        alertas.push(
            `Agenda comercial: ${citasInfo.Pendiente} cita(s) se encuentran en estado Pendiente y requieren confirmación con el cliente.`
        );
    }
    if (alertas.length === 0) {
        alertas.push(
            'Operación estable: los niveles de inventario, entregas de pedidos y confirmaciones de citas se encuentran al día.'
        );
    }

    autoTable(doc, {
        startY: y,
        head: [['Diagnóstico y Acción Sugerida']],
        body: alertas.map((a) => [`• ${a}`]),
        theme: 'plain',
        headStyles: { fillColor: COLORS.bgLight, textColor: COLORS.navy, fontStyle: 'bold' },
        styles: { fontSize: 8.8, cellPadding: 3.5, textColor: COLORS.slateDark },
    });

    // Pie de página corporativo en todas las hojas
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setDrawColor(...COLORS.borderLight);
        doc.line(14, doc.internal.pageSize.height - 13, 196, doc.internal.pageSize.height - 13);

        doc.setFontSize(8);
        doc.setTextColor(...COLORS.slateMuted);
        doc.text(
            `JacketsCorp — Reporte Ejecutivo Confidencial © 2026`,
            14,
            doc.internal.pageSize.height - 8
        );
        doc.text(
            `Página ${i} de ${pageCount}`,
            196,
            doc.internal.pageSize.height - 8,
            { align: 'right' }
        );
    }

    doc.save(`Reporte_Ejecutivo_JacketsCorp_${new Date().toISOString().slice(0, 10)}.pdf`);
};