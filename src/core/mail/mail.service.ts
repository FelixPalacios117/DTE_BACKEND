import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

export type SendDteEmailParams = {
  to: string;
  emisorNombre: string;
  receptorNombre: string;
  tipoDteLabel: string;
  numeroControl: string;
  codigoGeneracion: string;
  selloRecibido?: string | null;
  fecEmi?: string | null;
  totalPagar: number;
  pdfBuffer: Buffer;
  dteJson: unknown;
};

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  isConfigured(): boolean {
    return Boolean(
      process.env.SMTP_HOST &&
        process.env.SMTP_USER &&
        process.env.SMTP_PASS,
    );
  }

  private createTransport() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || '587');
    const secure =
      process.env.SMTP_SECURE === 'true' || port === 465;

    return nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  async sendDteComprobante(params: SendDteEmailParams): Promise<{
    sent: boolean;
    to: string;
    messageId?: string;
    reason?: string;
  }> {
    if (!this.isConfigured()) {
      const reason =
        'SMTP no configurado (define SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS en DTE_BACKEND/.env)';
      this.logger.warn(reason);
      return { sent: false, to: params.to, reason };
    }

    const transporter = this.createTransport();
    const from =
      process.env.SMTP_FROM ||
      `"${params.emisorNombre}" <${process.env.SMTP_USER}>`;

    const jsonString = JSON.stringify(params.dteJson ?? {}, null, 2);
    const totalFormatted = `$${Number(params.totalPagar || 0).toFixed(2)}`;

    const html = `
      <div style="font-family: Arial, sans-serif; color: #111318; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
        <div style="background: #111318; color: #ffffff; padding: 20px 24px;">
          <p style="margin: 0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #f87171;">Documento Tributario Electrónico</p>
          <h2 style="margin: 6px 0 0; font-size: 18px;">${params.emisorNombre}</h2>
        </div>
        <div style="padding: 24px;">
          <p style="margin-top: 0;">Estimado(a) <strong>${params.receptorNombre}</strong>,</p>
          <p>Adjuntamos su comprobante electrónico oficial en formato <strong>PDF</strong> y <strong>JSON</strong>.</p>
          <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px;">
            <tr><td style="padding: 6px 0; color: #525866;">Tipo de documento</td><td style="padding: 6px 0; font-weight: bold; text-align: right;">${params.tipoDteLabel}</td></tr>
            <tr><td style="padding: 6px 0; color: #525866;">N° de Control</td><td style="padding: 6px 0; font-family: monospace; text-align: right;">${params.numeroControl}</td></tr>
            <tr><td style="padding: 6px 0; color: #525866;">Código de Generación</td><td style="padding: 6px 0; font-family: monospace; font-size: 11px; text-align: right;">${params.codigoGeneracion}</td></tr>
            ${params.selloRecibido ? `<tr><td style="padding: 6px 0; color: #525866;">Sello de Recepción MH</td><td style="padding: 6px 0; font-family: monospace; font-size: 11px; text-align: right;">${params.selloRecibido}</td></tr>` : ''}
            ${params.fecEmi ? `<tr><td style="padding: 6px 0; color: #525866;">Fecha de emisión</td><td style="padding: 6px 0; text-align: right;">${params.fecEmi}</td></tr>` : ''}
            <tr style="border-top: 1px solid #e5e7eb;"><td style="padding: 10px 0 0; font-weight: bold;">Total a pagar</td><td style="padding: 10px 0 0; font-weight: bold; font-size: 16px; text-align: right;">${totalFormatted}</td></tr>
          </table>
          <p style="font-size: 12px; color: #525866; margin-bottom: 0;">Gracias por su preferencia.</p>
        </div>
      </div>
    `;

    const info = await transporter.sendMail({
      from,
      to: params.to,
      subject: `${params.tipoDteLabel} ${params.numeroControl} - ${params.emisorNombre}`,
      html,
      attachments: [
        {
          filename: `${params.numeroControl}.pdf`,
          content: params.pdfBuffer,
          contentType: 'application/pdf',
        },
        {
          filename: `${params.codigoGeneracion}.json`,
          content: jsonString,
          contentType: 'application/json',
        },
      ],
    });

    this.logger.log(
      `DTE ${params.numeroControl} enviado a ${params.to} (id: ${info.messageId})`,
    );
    return { sent: true, to: params.to, messageId: info.messageId };
  }
}
