"use client";

import { fmtFecha, fmtNumero, fmtPesos, recurso } from "@/lib/supabase";

/** Datos de la cotización tal como los entrega ver_cotizacion_publica */
export type DatosCotizacion = {
  prefijo: string; numero: number; fecha: string; valida_hasta: string; vigente: boolean;
  estado: "pendiente" | "aprobada" | "rechazada" | "convertida";
  subtotal: number; descuento: number; iva: number; impuesto_consumo: number; total: number;
  notas: string | null; respuesta_en: string | null; respuesta_nombre: string | null; respuesta_comentario: string | null;
  empresa: { razon_social: string; nombre_comercial: string | null; nit: string; dv: number | null; telefono: string | null; email: string | null; direccion: string | null; ciudad: string | null } | null;
  cliente: { razon_social: string; tipo_documento: string; numero_documento: string; dv: number | null; telefono: string | null; email: string | null; direccion: string | null; ciudad: string | null } | null;
  vendedor: { nombre: string; telefono: string | null } | null;
  items: { descripcion: string; cantidad: number; precio_unitario: number; descuento_pct: number; iva_pct: number; impuesto_consumo: number; subtotal: number; iva: number; total: number }[];
};

export const numeroCot = (d: Pick<DatosCotizacion, "prefijo" | "numero">) => `${d.prefijo}-${d.numero}`;
export const nombreEmpresa = (d: DatosCotizacion) => d.empresa?.nombre_comercial || d.empresa?.razon_social || "";
const nitEmpresa = (d: DatosCotizacion) => d.empresa ? `NIT ${d.empresa.nit}${d.empresa.dv != null ? `-${d.empresa.dv}` : ""}` : "";
const docCliente = (d: DatosCotizacion) => d.cliente ? `${d.cliente.tipo_documento} ${d.cliente.numero_documento}${d.cliente.dv != null ? `-${d.cliente.dv}` : ""}` : "";
const fechaLarga = (iso: string) =>
  new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota" });
const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString("es-CO", { dateStyle: "long", timeStyle: "short", timeZone: "America/Bogota" });

/** Enlace público que se le envía al cliente */
export const enlaceCotizacion = (token: string) =>
  `${typeof window !== "undefined" ? window.location.origin : ""}${recurso(`/cotizacion/?t=${token}`)}`;

/** Mensaje formal para WhatsApp o correo */
export function mensajeCotizacion(d: DatosCotizacion, url: string) {
  const firma = [d.vendedor?.nombre, nombreEmpresa(d), d.vendedor?.telefono || d.empresa?.telefono ? `Tel. ${d.vendedor?.telefono || d.empresa?.telefono}` : null].filter(Boolean);
  return [
    `Señores ${d.cliente?.razon_social ?? ""}`,
    "Cordial saludo.",
    "",
    `De acuerdo con su solicitud, ${nombreEmpresa(d)} le presenta la cotización No. ${numeroCot(d)} por valor de ${fmtPesos(d.total)} (IVA incluido), con validez hasta el ${fechaLarga(d.valida_hasta)}.`,
    "",
    "Puede consultarla, descargarla en PDF y aprobarla en línea en el siguiente enlace:",
    url,
    "",
    "Quedamos atentos a sus comentarios.",
    "",
    "Atentamente,",
    ...firma,
  ].join("\n");
}

export const asuntoCotizacion = (d: DatosCotizacion) => `Cotización ${numeroCot(d)} · ${nombreEmpresa(d)}`;

/** Hoja de la cotización (pantalla e impresión) */
export function HojaCotizacion({ d }: { d: DatosCotizacion }) {
  const e = d.empresa;
  return (
    <div className="zona-impresion overflow-hidden bg-white text-sm text-slate-800">
      <div className="flex flex-wrap items-start justify-between gap-4 bg-[#030E22] px-6 py-5 text-white print:bg-[#030E22]">
        <div className="min-w-0">
          <div className="text-lg font-bold leading-tight">{nombreEmpresa(d)}</div>
          {e?.nombre_comercial && e.razon_social !== e.nombre_comercial && <div className="text-xs text-slate-300">{e.razon_social}</div>}
          <div className="mt-1 text-xs text-slate-300">{nitEmpresa(d)}</div>
          <div className="text-xs text-slate-300">{[e?.direccion, e?.ciudad].filter(Boolean).join(", ")}</div>
          <div className="text-xs text-slate-300">{[e?.telefono && `Tel. ${e.telefono}`, e?.email].filter(Boolean).join(" · ")}</div>
        </div>
        <div className="sm:text-right">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D9A42B]">Cotización</div>
          <div className="text-2xl font-bold tracking-tight">{numeroCot(d)}</div>
          <div className="text-xs text-slate-300">{fechaLarga(d.fecha)}</div>
        </div>
      </div>
      <div className="h-1 bg-gradient-to-r from-[#1E6FE8] via-[#0EA5E9] to-[#D9A42B]" />

      <div className="p-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3 text-xs">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Cliente</div>
            <div className="text-sm font-semibold text-slate-900">{d.cliente?.razon_social}</div>
            <div className="text-slate-600">{docCliente(d)}</div>
            {(d.cliente?.direccion || d.cliente?.ciudad) && <div className="text-slate-600">{[d.cliente?.direccion, d.cliente?.ciudad].filter(Boolean).join(", ")}</div>}
            {(d.cliente?.telefono || d.cliente?.email) && <div className="text-slate-600">{[d.cliente?.telefono, d.cliente?.email].filter(Boolean).join(" · ")}</div>}
          </div>
          <div className="rounded-xl border border-slate-200 p-3 text-xs">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Condiciones</div>
            <div className="flex justify-between gap-2"><span className="text-slate-500">Fecha de emisión</span><span className="font-medium">{fmtFecha(d.fecha.slice(0, 10))}</span></div>
            <div className="flex justify-between gap-2"><span className="text-slate-500">Válida hasta</span><span className="font-medium">{fmtFecha(d.valida_hasta)}</span></div>
            <div className="flex justify-between gap-2"><span className="text-slate-500">Moneda</span><span className="font-medium">Pesos colombianos (COP)</span></div>
            {d.vendedor?.nombre && <div className="flex justify-between gap-2"><span className="text-slate-500">Asesor comercial</span><span className="font-medium">{d.vendedor.nombre}</span></div>}
          </div>
        </div>

        <div className="mt-5 space-y-2 sm:hidden print:hidden">
          {d.items.map((i, n) => (
            <div key={n} className="rounded-xl border border-slate-200 p-3 text-xs">
              <div className="flex justify-between gap-3"><span className="font-semibold text-slate-900">{i.descripcion}</span><span className="font-semibold">{fmtPesos(i.total)}</span></div>
              <div className="mt-1 text-slate-500">{fmtNumero(i.cantidad)} × {fmtPesos(i.precio_unitario)}{Number(i.descuento_pct) > 0 && ` · Desc. ${fmtNumero(i.descuento_pct)}%`} · IVA {fmtNumero(i.iva_pct)}%</div>
            </div>
          ))}
        </div>
        <div className="mt-5 hidden overflow-x-auto sm:block print:block">
          <table className="w-full text-xs">
            <thead><tr className="bg-[#1E6FE8] text-left text-white print:bg-[#1E6FE8]">
              <th className="rounded-l-lg px-2 py-2 font-semibold">#</th><th className="px-2 py-2 font-semibold">Descripción</th>
              <th className="px-2 py-2 text-right font-semibold">Cant.</th><th className="px-2 py-2 text-right font-semibold">Precio unit.</th>
              <th className="px-2 py-2 text-right font-semibold">Desc.</th><th className="px-2 py-2 text-right font-semibold">IVA</th>
              <th className="rounded-r-lg px-2 py-2 text-right font-semibold">Total</th>
            </tr></thead>
            <tbody>{d.items.map((i, n) => (
              <tr key={n} className="border-b border-slate-100 even:bg-slate-50/70">
                <td className="px-2 py-2 text-slate-400">{n + 1}</td>
                <td className="px-2 py-2 font-medium text-slate-900">{i.descripcion}</td>
                <td className="px-2 py-2 text-right">{fmtNumero(i.cantidad)}</td>
                <td className="px-2 py-2 text-right">{fmtPesos(i.precio_unitario)}</td>
                <td className="px-2 py-2 text-right">{Number(i.descuento_pct) > 0 ? `${fmtNumero(i.descuento_pct)}%` : "—"}</td>
                <td className="px-2 py-2 text-right">{fmtNumero(i.iva_pct)}%</td>
                <td className="px-2 py-2 text-right font-semibold">{fmtPesos(i.total)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-col-reverse gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm text-xs text-slate-600">
            {d.notas && <p className="mb-2"><span className="font-semibold text-slate-800">Observaciones:</span> {d.notas}</p>}
            <p className="font-semibold text-slate-800">Términos y condiciones</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              <li>Precios sujetos a disponibilidad de inventario al momento del pedido.</li>
              <li>Oferta válida hasta el {fechaLarga(d.valida_hasta)}.</li>
              <li>Este documento no es una factura de venta.</li>
            </ul>
          </div>
          <div className="w-full space-y-1 text-xs sm:max-w-64">
            <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{fmtPesos(Number(d.subtotal) + Number(d.descuento))}</span></div>
            {Number(d.descuento) > 0 && <div className="flex justify-between text-slate-600"><span>Descuento</span><span>- {fmtPesos(d.descuento)}</span></div>}
            {Number(d.descuento) > 0 && <div className="flex justify-between text-slate-600"><span>Base gravable</span><span>{fmtPesos(d.subtotal)}</span></div>}
            <div className="flex justify-between text-slate-600"><span>IVA</span><span>{fmtPesos(d.iva)}</span></div>
            {Number(d.impuesto_consumo) > 0 && <div className="flex justify-between text-slate-600"><span>Impuesto al consumo</span><span>{fmtPesos(d.impuesto_consumo)}</span></div>}
            <div className="mt-1 flex justify-between rounded-lg bg-[#030E22] px-3 py-2 text-base font-bold text-white print:bg-[#030E22]"><span>Total</span><span>{fmtPesos(d.total)}</span></div>
          </div>
        </div>

        {d.respuesta_en && d.estado !== "pendiente" && (
          <div className={`mt-5 rounded-xl border px-4 py-3 text-xs ${d.estado === "rechazada" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
            <b>{d.estado === "rechazada" ? "Rechazada" : "Aprobada"} en línea</b> por {d.respuesta_nombre} el {fechaHora(d.respuesta_en)}
            {d.respuesta_comentario && <span className="mt-0.5 block">Comentario: “{d.respuesta_comentario}”</span>}
          </div>
        )}
        <p className="mt-6 border-t border-slate-200 pt-3 text-center text-[11px] text-slate-400">Desarrollado por DHSoftwareData</p>
      </div>
    </div>
  );
}

/** PDF de la cotización (vectorial, tamaño carta). Se carga solo cuando se pide. */
export async function generarPdfCotizacion(d: DatosCotizacion, url?: string): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 15;
  const NAVY: [number, number, number] = [3, 14, 34], AZUL: [number, number, number] = [30, 111, 232], DORADO: [number, number, number] = [217, 164, 43];
  const GRIS: [number, number, number] = [100, 116, 139], TINTA: [number, number, number] = [15, 23, 42];
  const e = d.empresa;

  // Encabezado
  doc.setFillColor(...NAVY); doc.rect(0, 0, W, 38, "F");
  doc.setFillColor(...AZUL); doc.rect(0, 38, W * 0.62, 1.4, "F");
  doc.setFillColor(...DORADO); doc.rect(W * 0.62, 38, W * 0.38, 1.4, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(15);
  doc.text(nombreEmpresa(d), M, 14, { maxWidth: W * 0.55 });
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(203, 213, 225);
  const lineasEmp = [
    e?.nombre_comercial && e.razon_social !== e.nombre_comercial ? e.razon_social : null,
    nitEmpresa(d),
    [e?.direccion, e?.ciudad].filter(Boolean).join(", ") || null,
    [e?.telefono && `Tel. ${e.telefono}`, e?.email].filter(Boolean).join("  ·  ") || null,
  ].filter(Boolean) as string[];
  lineasEmp.forEach((l, i) => doc.text(l, M, 20 + i * 4));
  doc.setTextColor(...DORADO); doc.setFont("helvetica", "bold"); doc.setFontSize(9);
  doc.text("COTIZACIÓN", W - M, 13, { align: "right", charSpace: 1 });
  doc.setTextColor(255, 255, 255); doc.setFontSize(20); doc.text(numeroCot(d), W - M, 22, { align: "right" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(203, 213, 225);
  doc.text(fechaLarga(d.fecha), W - M, 28, { align: "right" });

  // Cliente y condiciones
  let y = 48;
  const cajaW = (W - 2 * M - 6) / 2;
  const caja = (x: number, titulo: string, filas: [string, string][] | string[]) => {
    doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.3); doc.roundedRect(x, y, cajaW, 30, 2, 2, "S");
    doc.setFont("helvetica", "bold"); doc.setFontSize(7.5); doc.setTextColor(...GRIS); doc.text(titulo.toUpperCase(), x + 4, y + 6, { charSpace: 0.6 });
    filas.forEach((f, i) => {
      const yy = y + 12 + i * 4.6;
      if (typeof f === "string") {
        doc.setFont("helvetica", i === 0 ? "bold" : "normal"); doc.setFontSize(i === 0 ? 10 : 8.5); doc.setTextColor(...(i === 0 ? TINTA : GRIS));
        doc.text(f, x + 4, yy, { maxWidth: cajaW - 8 });
      } else {
        doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...GRIS); doc.text(f[0], x + 4, yy);
        doc.setFont("helvetica", "bold"); doc.setTextColor(...TINTA); doc.text(f[1], x + cajaW - 4, yy, { align: "right" });
      }
    });
  };
  caja(M, "Cliente", [d.cliente?.razon_social ?? "", docCliente(d),
    [d.cliente?.direccion, d.cliente?.ciudad].filter(Boolean).join(", "),
    [d.cliente?.telefono, d.cliente?.email].filter(Boolean).join("  ·  ")].filter(Boolean));
  caja(M + cajaW + 6, "Condiciones", ([
    ["Fecha de emisión", fmtFecha(d.fecha.slice(0, 10))],
    ["Válida hasta", fmtFecha(d.valida_hasta)],
    ["Moneda", "Pesos colombianos (COP)"],
    d.vendedor?.nombre ? ["Asesor comercial", d.vendedor.nombre] : null,
  ].filter(Boolean)) as [string, string][]);
  y += 38;

  // Detalle
  autoTable(doc, {
    startY: y, margin: { left: M, right: M, bottom: 20 },
    head: [["#", "Descripción", "Cant.", "Precio unit.", "Desc.", "IVA", "Total"]],
    body: d.items.map((i, n) => [String(n + 1), i.descripcion, fmtNumero(i.cantidad), fmtPesos(i.precio_unitario),
      Number(i.descuento_pct) > 0 ? `${fmtNumero(i.descuento_pct)}%` : "—", `${fmtNumero(i.iva_pct)}%`, fmtPesos(i.total)]),
    theme: "plain",
    styles: { font: "helvetica", fontSize: 8.5, textColor: TINTA, cellPadding: { top: 2.4, bottom: 2.4, left: 2, right: 2 } },
    headStyles: { fillColor: AZUL, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: { 0: { cellWidth: 8, textColor: GRIS }, 2: { halign: "right", cellWidth: 16 }, 3: { halign: "right", cellWidth: 26 },
      4: { halign: "right", cellWidth: 15 }, 5: { halign: "right", cellWidth: 13 }, 6: { halign: "right", cellWidth: 28, fontStyle: "bold" } },
    didParseCell: (h) => { if (h.section === "head" && h.column.index >= 2) h.cell.styles.halign = "right"; },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  if (y > H - 80) { doc.addPage(); y = 20; }

  // Totales
  const tx = W - M - 70;
  const filasTot: [string, string][] = [["Subtotal", fmtPesos(Number(d.subtotal) + Number(d.descuento))]];
  if (Number(d.descuento) > 0) filasTot.push(["Descuento", `- ${fmtPesos(d.descuento)}`], ["Base gravable", fmtPesos(d.subtotal)]);
  filasTot.push(["IVA", fmtPesos(d.iva)]);
  if (Number(d.impuesto_consumo) > 0) filasTot.push(["Impuesto al consumo", fmtPesos(d.impuesto_consumo)]);
  doc.setFontSize(9);
  filasTot.forEach(([a, b], i) => {
    doc.setFont("helvetica", "normal"); doc.setTextColor(...GRIS); doc.text(a, tx + 3, y + 4 + i * 5.2);
    doc.setTextColor(...TINTA); doc.text(b, W - M - 3, y + 4 + i * 5.2, { align: "right" });
  });
  const yt = y + filasTot.length * 5.2 + 1.5;
  doc.setFillColor(...NAVY); doc.roundedRect(tx, yt, 70, 10, 1.5, 1.5, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(11);
  doc.text("TOTAL", tx + 3, yt + 6.6); doc.text(fmtPesos(d.total), W - M - 3, yt + 6.6, { align: "right" });

  // Observaciones y términos (columna izquierda)
  let yl = y + 4;
  const anchoIzq = tx - M - 8;
  doc.setFontSize(8.5);
  if (d.notas) {
    doc.setFont("helvetica", "bold"); doc.setTextColor(...TINTA); doc.text("Observaciones", M, yl);
    doc.setFont("helvetica", "normal"); doc.setTextColor(...GRIS);
    const ln = doc.splitTextToSize(d.notas, anchoIzq) as string[]; doc.text(ln, M, yl + 4.5); yl += 6 + ln.length * 4;
  }
  doc.setFont("helvetica", "bold"); doc.setTextColor(...TINTA); doc.text("Términos y condiciones", M, yl);
  doc.setFont("helvetica", "normal"); doc.setTextColor(...GRIS);
  ["Precios sujetos a disponibilidad de inventario al momento del pedido.", `Oferta válida hasta el ${fechaLarga(d.valida_hasta)}.`, "Este documento no es una factura de venta."]
    .forEach((t, i) => doc.text(`•  ${t}`, M, yl + 4.5 + i * 4.2, { maxWidth: anchoIzq }));
  y = Math.max(yt + 16, yl + 20);

  // Respuesta o aprobación en línea
  if (d.respuesta_en && d.estado !== "pendiente") {
    const ok = d.estado !== "rechazada";
    doc.setFillColor(...(ok ? [236, 253, 245] as [number, number, number] : [254, 242, 242] as [number, number, number]));
    doc.roundedRect(M, y, W - 2 * M, 12, 2, 2, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...(ok ? [6, 95, 70] as [number, number, number] : [153, 27, 27] as [number, number, number]));
    doc.text(`${ok ? "Aprobada" : "Rechazada"} en línea por ${d.respuesta_nombre} el ${fechaHora(d.respuesta_en)}`, M + 4, y + 7.5, { maxWidth: W - 2 * M - 8 });
    y += 16;
  } else if (url && d.estado === "pendiente") {
    doc.setDrawColor(...AZUL); doc.setLineWidth(0.4); doc.roundedRect(M, y, W - 2 * M, 16, 2, 2, "S");
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...AZUL); doc.text("Apruebe esta cotización en línea", M + 4, y + 6);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...GRIS);
    doc.textWithLink(url, M + 4, y + 11.5, { url });
    y += 20;
  }

  // Pie en cada página
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.3); doc.line(M, H - 12, W - M, H - 12);
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...GRIS);
    doc.text(`${nombreEmpresa(d)} · Cotización ${numeroCot(d)}`, M, H - 7.5);
    doc.text("Desarrollado por DHSoftwareData", W / 2, H - 7.5, { align: "center" });
    doc.text(`Página ${p} de ${paginas}`, W - M, H - 7.5, { align: "right" });
  }
  return doc.output("blob");
}

export const nombreArchivoPdf = (d: DatosCotizacion) =>
  `Cotizacion-${numeroCot(d)}-${(d.cliente?.razon_social ?? "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "")}.pdf`;

export function descargarBlob(blob: Blob, nombre: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
