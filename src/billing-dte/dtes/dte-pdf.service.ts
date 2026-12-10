import { Injectable, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import { PrismaService } from '../../core/prisma/prisma.service';

@Injectable()
export class DtePdfService {
  constructor(private readonly prisma: PrismaService) {}

  private formatCurrency(amount: number): string {
    return `$${(amount || 0).toFixed(2)}`;
  }

  /**
   * Genera el documento PDF de representación gráfica oficial del DTE
   */
  async generatePdf(
    organizationId: string,
    idOrCodigo: string,
  ): Promise<Buffer> {
    const dte = await this.prisma.dte.findFirst({
      where: {
        organizationId,
        OR: [
          { id: idOrCodigo },
          { codigoGeneracion: idOrCodigo },
          { numeroControl: idOrCodigo },
        ],
      },
      include: {
        organization: {
          include: {
            emisor: true,
          },
        },
      },
    });

    if (!dte) {
      throw new NotFoundException(
        `Comprobante con identificador '${idOrCodigo}' no encontrado`,
      );
    }

    const json = (dte.jsonBody as any) || {};
    const emisor = dte.organization?.emisor;
    const receptor = json.receptor || { nombre: 'CONSUMIDOR FINAL' };
    const items = json.cuerpoDocumento || [];
    const resumen = json.resumen || {};
    const respuestaMh = (dte.respuestaMh as any) || {};

    const ambiente = json.identificacion?.ambiente || emisor?.ambiente || '00';
    const ambienteLabel =
      ambiente === '01' ? 'PRODUCCIÓN (01)' : 'PRUEBAS (00)';
    const fecEmi =
      json.identificacion?.fecEmi || dte.createdAt.toISOString().slice(0, 10);
    const horEmi =
      json.identificacion?.horEmi || dte.createdAt.toISOString().slice(11, 19);

    // Generar buffer de QR oficial
    const qrUrl = `https://admin.factura.gob.sv/consultaPublica?ambiente=${ambiente}&codGen=${dte.codigoGeneracion}&fechaEmi=${fecEmi}`;
    const qrBuffer = await QRCode.toBuffer(qrUrl, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 140,
    });

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'LETTER',
        margin: 36, // 0.5 pulgada
        info: {
          Title: `DTE-${dte.numeroControl}`,
          Author: emisor?.nombre || 'Taller Automotriz',
          Subject:
            'Representación Gráfica de Documento Tributario Electrónico (El Salvador)',
        },
      });

      const buffers: Buffer[] = [];
      doc.on('data', (chunk) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', (err) => reject(err));

      const pageWidth = 612;
      const margin = 36;
      const contentWidth = pageWidth - margin * 2; // 540 pt

      // ==========================================
      // CABECERA: EMISOR (IZQ) Y CONTROL DTE (DER)
      // ==========================================
      let y = margin;

      // Columna Izquierda: Emisor
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#0f172a');
      doc.text(emisor?.nombre || 'TALLER AUTOMOTRIZ S.A. DE C.V.', margin, y, {
        width: 310,
      });

      y = doc.y + 2;
      if (emisor?.nombreComercial) {
        doc.fontSize(9).font('Helvetica-Bold').fillColor('#2563eb');
        doc.text(emisor.nombreComercial, margin, y, { width: 310 });
        y = doc.y + 2;
      }

      doc.fontSize(8).font('Helvetica').fillColor('#334155');
      doc.text(
        `NIT: ${emisor?.nit || '0614-010190-101-1'}  |  NRC: ${emisor?.nrc || '123456-7'}`,
        margin,
        y,
      );
      y = doc.y + 1;
      doc.text(
        `Giro / Actividad: ${emisor?.descActividad || 'Mantenimiento y reparación de vehículos'}`,
        margin,
        y,
        { width: 310 },
      );
      y = doc.y + 1;
      const emisorPartesDir: string[] = [];
      if (emisor?.direccionComplemento)
        emisorPartesDir.push(emisor.direccionComplemento);
      if (emisor?.direccionDistrito)
        emisorPartesDir.push(`Dist. ${emisor.direccionDistrito}`);
      if (emisor?.direccionMunicipio)
        emisorPartesDir.push(emisor.direccionMunicipio);
      if (emisor?.direccionDepartamento)
        emisorPartesDir.push(emisor.direccionDepartamento);
      const emisorDirTexto =
        emisorPartesDir.length > 0
          ? emisorPartesDir.join(', ')
          : 'San Salvador, El Salvador';

      doc.text(`Dirección: ${emisorDirTexto}`, margin, y, { width: 310 });
      y = doc.y + 1;
      doc.text(
        `Tel: ${emisor?.telefono || '2200-0000'}  |  Email: ${emisor?.correo || 'facturacion@taller.sv'}`,
        margin,
        y,
      );
      const emisorBottomY = doc.y;

      // Columna Derecha: Cuadro Oficial DTE
      const boxX = 360;
      const boxY = margin;
      const boxWidth = 216;
      const boxHeight = 110;

      doc
        .roundedRect(boxX, boxY, boxWidth, boxHeight, 5)
        .lineWidth(1)
        .strokeColor('#cbd5e1')
        .stroke();
      doc.rect(boxX, boxY, boxWidth, 22).fillColor('#1e293b').fill();

      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#ffffff');
      doc.text('DOCUMENTO TRIBUTARIO ELECTRÓNICO', boxX, boxY + 6, {
        width: boxWidth,
        align: 'center',
      });

      let innerY = boxY + 28;
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#2563eb');
      const pdfHeading =
        dte.tipoDte === '03'
          ? 'CRÉDITO FISCAL (DTE-03 · V4)'
          : dte.tipoDte === '05'
            ? 'NOTA DE CRÉDITO (DTE-05 · V4)'
            : 'FACTURA ELECTRÓNICA (DTE-01 · V2)';
      doc.text(pdfHeading, boxX + 6, innerY, {
        width: boxWidth - 12,
        align: 'center',
      });

      innerY += 12;
      doc.fontSize(7.5).font('Helvetica').fillColor('#64748b');
      doc.text('No. Control:', boxX + 8, innerY);
      doc.font('Helvetica-Bold').fillColor('#0f172a');
      doc.text(dte.numeroControl || '', boxX + 54, innerY);

      innerY += 11;
      doc.font('Helvetica').fillColor('#64748b');
      doc.text('Cód. Gen.:', boxX + 8, innerY);
      doc.fontSize(6.5).font('Helvetica-Bold').fillColor('#0f172a');
      doc.text(dte.codigoGeneracion || '', boxX + 54, innerY);

      innerY += 11;
      doc.fontSize(7.5).font('Helvetica').fillColor('#64748b');
      doc.text('Fecha / Hora:', boxX + 8, innerY);
      doc.font('Helvetica').fillColor('#0f172a');
      doc.text(`${fecEmi}  ${horEmi}`, boxX + 62, innerY);

      innerY += 11;
      doc.font('Helvetica').fillColor('#64748b');
      doc.text('Ambiente:', boxX + 8, innerY);
      doc
        .font('Helvetica-Bold')
        .fillColor(ambiente === '01' ? '#16a34a' : '#d97706');
      doc.text(ambienteLabel, boxX + 54, innerY);

      innerY += 11;
      doc.font('Helvetica').fillColor('#64748b');
      doc.text('Modelo:', boxX + 8, innerY);
      doc.font('Helvetica').fillColor('#0f172a');
      doc.text('Previo  |  Transmisión: Normal', boxX + 54, innerY);

      y = Math.max(emisorBottomY, boxY + boxHeight) + 12;

      // ==========================================
      // SECCIÓN: RECEPTOR (CLIENTE)
      // ==========================================
      const receptorPartesDir: string[] = [];
      if (receptor?.direccion?.complemento)
        receptorPartesDir.push(receptor.direccion.complemento);
      if (receptor?.direccion?.distrito)
        receptorPartesDir.push(`Dist. ${receptor.direccion.distrito}`);
      if (receptor?.direccion?.municipio)
        receptorPartesDir.push(`Mun. ${receptor.direccion.municipio}`);
      if (receptor?.direccion?.departamento)
        receptorPartesDir.push(`Depto. ${receptor.direccion.departamento}`);
      const receptorDirTexto = receptorPartesDir.join(', ');

      const recBoxHeight = receptorDirTexto ? 64 : 52;
      doc
        .roundedRect(margin, y, contentWidth, recBoxHeight, 4)
        .lineWidth(0.8)
        .strokeColor('#e2e8f0')
        .stroke();
      doc.rect(margin, y, contentWidth, 16).fillColor('#f1f5f9').fill();

      doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#334155');
      doc.text('DATOS DEL RECEPTOR (CLIENTE)', margin + 8, y + 4.5);

      let recY = y + 21;
      doc.fontSize(8).font('Helvetica').fillColor('#64748b');
      doc.text('Nombre / Razón Social:', margin + 8, recY);
      doc.font('Helvetica-Bold').fillColor('#0f172a');
      doc.text(receptor.nombre || 'CONSUMIDOR FINAL', margin + 105, recY, {
        width: 240,
      });

      const receptorDocId =
        receptor.numDocumento || (receptor as { nit?: string }).nit || null;
      const receptorDocLabel = (receptor as { nit?: string }).nit
        ? 'NIT'
        : receptor.tipoDocumento === '36'
          ? 'NIT'
          : 'DUI';
      if (receptorDocId) {
        doc.font('Helvetica').fillColor('#64748b');
        doc.text('No. Documento:', 360, recY);
        doc.font('Helvetica-Bold').fillColor('#0f172a');
        doc.text(`${receptorDocId} (${receptorDocLabel})`, 430, recY);
      }
      if ((receptor as { nrc?: string }).nrc) {
        doc.font('Helvetica').fillColor('#64748b');
        doc.text('NRC:', 360, recY + 12);
        doc.font('Helvetica-Bold').fillColor('#0f172a');
        doc.text(String((receptor as { nrc: string }).nrc), 430, recY + 12);
      }

      recY += (receptor as { nrc?: string }).nrc ? 24 : 12;
      if (receptor.nombreComercial) {
        doc.font('Helvetica').fillColor('#64748b');
        doc.text('Nombre Comercial:', margin + 8, recY);
        doc.font('Helvetica-Bold').fillColor('#2563eb');
        doc.text(receptor.nombreComercial, margin + 105, recY, { width: 240 });
      }

      if (receptor.correo || receptor.telefono) {
        doc.font('Helvetica').fillColor('#64748b');
        doc.text('Contacto:', 360, recY);
        doc.font('Helvetica').fillColor('#0f172a');
        doc.text(
          `${receptor.telefono || ''}  ${receptor.correo || ''}`.trim(),
          430,
          recY,
        );
      }

      if (receptorDirTexto) {
        recY += 12;
        doc.font('Helvetica').fillColor('#64748b');
        doc.text('Dirección:', margin + 8, recY);
        doc.font('Helvetica').fillColor('#0f172a');
        doc.text(receptorDirTexto, margin + 105, recY, {
          width: contentWidth - 115,
        });
      }

      y += recBoxHeight + 12;

      // ==========================================
      // TABLA DE ÍTEMS
      // ==========================================
      const colX = {
        item: margin + 4,
        cant: margin + 26,
        codigo: margin + 65,
        desc: margin + 130,
        precio: margin + 370,
        descItem: margin + 440,
        subtotal: margin + 485,
      };

      const tableHeaderHeight = 18;

      const drawTableHeader = (curY: number): number => {
        doc
          .rect(margin, curY, contentWidth, tableHeaderHeight)
          .fillColor('#1e293b')
          .fill();

        doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#ffffff');
        doc.text('#', colX.item, curY + 5);
        doc.text('CANT', colX.cant, curY + 5);
        doc.text('CÓDIGO', colX.codigo, curY + 5);
        doc.text('DESCRIPCIÓN DEL PRODUCTO / SERVICIO', colX.desc, curY + 5);
        doc.text('P. UNIT', colX.precio, curY + 5, {
          width: 55,
          align: 'right',
        });
        doc.text('DESC.', colX.descItem, curY + 5, {
          width: 40,
          align: 'right',
        });
        doc.text('VENTA GRAV.', colX.subtotal, curY + 5, {
          width: 50,
          align: 'right',
        });

        return curY + tableHeaderHeight;
      };

      const drawFooter = () => {
        doc.fontSize(6.5).font('Helvetica').fillColor('#94a3b8');
        doc.text(
          'Representación Gráfica de Factura Electrónica conforme a la Normativa de Cumplimiento DTE 2.0 del Ministerio de Hacienda de El Salvador.',
          margin,
          755,
          { align: 'center', width: contentWidth },
        );
      };

      y = drawTableHeader(y);

      // Filas de la tabla
      items.forEach((item: any, idx: number) => {
        const rowHeight = 18;

        // Si la fila se acerca al pie de página, agregar nueva página
        if (y + rowHeight > 730) {
          drawFooter();
          doc.addPage();
          y = margin;
          y = drawTableHeader(y);
        }

        if (idx % 2 === 1) {
          doc
            .rect(margin, y, contentWidth, rowHeight)
            .fillColor('#f8fafc')
            .fill();
        }

        doc.fontSize(7.5).font('Helvetica').fillColor('#334155');
        doc.text(String(item.numItem || idx + 1), colX.item, y + 5);
        doc.text(String(item.cantidad || 1), colX.cant, y + 5);
        doc.text(String(item.codigo || 'S/C'), colX.codigo, y + 5);
        doc.text(String(item.descripcion || '').slice(0, 52), colX.desc, y + 5);
        doc.text(this.formatCurrency(item.precioUni), colX.precio, y + 5, {
          width: 55,
          align: 'right',
        });
        doc.text(
          item.montoDescu > 0
            ? `-${this.formatCurrency(item.montoDescu)}`
            : '-',
          colX.descItem,
          y + 5,
          {
            width: 40,
            align: 'right',
          },
        );
        const ventaGravada =
          item.ventaGravada ?? item.subtotal ?? item.cantidad * item.precioUni;
        doc.font('Helvetica-Bold').fillColor('#0f172a');
        doc.text(this.formatCurrency(ventaGravada), colX.subtotal, y + 5, {
          width: 50,
          align: 'right',
        });

        y += rowHeight;
      });

      doc
        .moveTo(margin, y)
        .lineTo(pageWidth - margin, y)
        .lineWidth(0.5)
        .strokeColor('#cbd5e1')
        .stroke();
      y += 8;

      // ==========================================
      // SECCIÓN: TOTALES Y RESUMEN FINANCIERO
      // ==========================================
      const totalsWidth = 200;
      const totalsX = pageWidth - margin - totalsWidth;
      const leftColWidth = contentWidth - totalsWidth - 15;

      // Si los totales y la certificación no caben en la página actual, pasar a la siguiente página
      if (y + 190 > 740) {
        drawFooter();
        doc.addPage();
        y = margin;
      }

      const totalsBoxY = y;

      // Cuadro izquierdo: Monto en letras y observaciones
      doc
        .roundedRect(margin, y, leftColWidth, 80, 4)
        .lineWidth(0.8)
        .strokeColor('#e2e8f0')
        .stroke();
      doc.rect(margin, y, leftColWidth, 16).fillColor('#f1f5f9').fill();
      doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#334155');
      doc.text('VALOR EN LETRAS & CONDICIONES', margin + 8, y + 4.5);

      let wordsY = y + 22;
      doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#0f172a');
      doc.text(
        resumen.totalLetras || 'CERO DÓLARES CON 00/100 USD',
        margin + 8,
        wordsY,
        {
          width: leftColWidth - 16,
        },
      );

      wordsY = doc.y + 6;
      doc.fontSize(7).font('Helvetica').fillColor('#64748b');
      const condOpStr = String(resumen.condicionOperacion ?? '1');
      const condOpLabel =
        condOpStr === '2' ? 'Crédito' : condOpStr === '3' ? 'Otro' : 'Contado';
      doc.text(
        `Condición de Operación: ${condOpLabel}   |   Forma de Pago: Efectivo / Electrónico`,
        margin + 8,
        wordsY,
      );

      if (json.apendice?.[0]?.valor) {
        wordsY = doc.y + 4;
        doc.text(
          `Observaciones: ${json.apendice[0].valor}`,
          margin + 8,
          wordsY,
          {
            width: leftColWidth - 16,
          },
        );
      }

      // Cuadro derecho: Desglose de totales
      doc
        .roundedRect(totalsX, totalsBoxY, totalsWidth, 80, 4)
        .lineWidth(0.8)
        .strokeColor('#e2e8f0')
        .stroke();
      let tY = totalsBoxY + 8;

      const drawTotalLine = (
        label: string,
        value: string,
        bold = false,
        color = '#0f172a',
      ) => {
        doc
          .fontSize(7.5)
          .font(bold ? 'Helvetica-Bold' : 'Helvetica')
          .fillColor('#475569');
        doc.text(label, totalsX + 10, tY);
        doc.fillColor(color);
        doc.text(value, totalsX + totalsWidth - 75, tY, {
          width: 65,
          align: 'right',
        });
        tY += 12;
      };

      const ivaTributo = Array.isArray(resumen.tributos)
        ? (resumen.tributos.find((t: any) => t?.codigo === '20')?.valor ?? 0)
        : 0;
      const ivaValor = resumen.iva13 ?? resumen.totalIva ?? ivaTributo ?? 0;
      const ivaLabel =
        dte.tipoDte === '03' || dte.tipoDte === '05'
          ? 'IVA (13%):'
          : 'IVA Contenido (13%):';

      drawTotalLine(
        'Total Gravado:',
        this.formatCurrency(
          resumen.totalGravada ?? resumen.subTotalVentas ?? 0,
        ),
      );
      if (resumen.totalExenta > 0) {
        drawTotalLine(
          'Total Exento:',
          this.formatCurrency(resumen.totalExenta),
        );
      }
      if (resumen.totalDescu > 0) {
        drawTotalLine(
          'Descuento:',
          `-${this.formatCurrency(resumen.totalDescu)}`,
          false,
          '#b45309',
        );
      }
      drawTotalLine(ivaLabel, this.formatCurrency(ivaValor));

      doc
        .moveTo(totalsX + 8, tY)
        .lineTo(totalsX + totalsWidth - 8, tY)
        .lineWidth(0.5)
        .strokeColor('#cbd5e1')
        .stroke();
      tY += 4;

      doc.fontSize(9).font('Helvetica-Bold').fillColor('#0f172a');
      doc.text('TOTAL A PAGAR:', totalsX + 10, tY);
      doc.fontSize(11).fillColor('#2563eb');
      doc.text(
        this.formatCurrency(resumen.totalPagar ?? 0),
        totalsX + totalsWidth - 85,
        tY - 1.5,
        {
          width: 75,
          align: 'right',
        },
      );

      y = totalsBoxY + 88;

      // ==========================================
      // SECCIÓN: CERTIFICACIÓN MH & QR
      // ==========================================
      const certBoxHeight = 84;
      doc
        .roundedRect(margin, y, contentWidth, certBoxHeight, 4)
        .lineWidth(0.8)
        .strokeColor('#cbd5e1')
        .stroke();

      // Dibujar QR oficial a la izquierda
      doc.image(qrBuffer, margin + 8, y + 6, { width: 72, height: 72 });

      // Textos oficiales a la derecha del QR
      const certTextX = margin + 88;
      let certY = y + 8;

      doc.fontSize(8).font('Helvetica-Bold').fillColor('#16a34a');
      doc.text(
        'CONSULTA PÚBLICA & CERTIFICACIÓN MINISTERIAL (DGII / MH)',
        certTextX,
        certY,
      );

      certY += 12;
      doc.fontSize(7).font('Helvetica').fillColor('#475569');
      doc.text(
        'Este comprobante tributario electrónico cuenta con certificación del Ministerio de Hacienda. Puede verificar su autenticidad escaneando el código QR o accediendo al portal oficial:',
        certTextX,
        certY,
        { width: contentWidth - 96 },
      );

      certY = doc.y + 4;
      doc.fontSize(6.5).font('Courier-Bold').fillColor('#2563eb');
      doc.text(qrUrl, certTextX, certY, { width: contentWidth - 96 });

      certY = doc.y + 4;
      if (dte.selloRecibido) {
        doc.fontSize(7).font('Helvetica-Bold').fillColor('#0f172a');
        doc.text('Sello de Recepción MH:', certTextX, certY);
        doc.font('Courier-Bold').fillColor('#16a34a');
        doc.text(dte.selloRecibido, certTextX + 90, certY);
      }

      certY += 9;
      const firmaJws = (dte.jsonFirmado as string) || null;
      if (firmaJws) {
        doc.fontSize(6.5).font('Helvetica').fillColor('#64748b');
        doc.text('Firma Digital JWS:', certTextX, certY);
        doc.font('Courier').fillColor('#475569');
        doc.text(`${firmaJws.slice(0, 68)}…`, certTextX + 75, certY);
      }

      // ==========================================
      // MARCA DE AGUA / BANNER SI ESTÁ INVALIDADO
      // ==========================================
      if (dte.estado === 'INVALIDADO' || dte.estado === 'ANULADO') {
        y += certBoxHeight + 8;
        doc
          .roundedRect(margin, y, contentWidth, 32, 4)
          .fillColor('#fee2e2')
          .fill();
        doc
          .roundedRect(margin, y, contentWidth, 32, 4)
          .lineWidth(1)
          .strokeColor('#ef4444')
          .stroke();

        doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#b91c1c');
        doc.text(
          'DOCUMENTO TRIBUTARIO ELECTRÓNICO INVALIDADO (ANULADO)',
          margin + 10,
          y + 6,
        );

        doc.fontSize(7).font('Helvetica').fillColor('#7f1d1d');
        const motivo =
          respuestaMh.eventoInvalidacion?.motivo ||
          'Anulación de documento a solicitud';
        const fecAnula = respuestaMh.eventoInvalidacion?.fecAnula || '';
        const horAnula = respuestaMh.eventoInvalidacion?.horAnula || '';
        doc.text(
          `Fecha Anulación: ${fecAnula} ${horAnula}   |   Motivo: ${motivo}`,
          margin + 10,
          y + 18,
        );
      }

      // Pie de página normativo
      drawFooter();

      doc.end();
    });
  }
}
