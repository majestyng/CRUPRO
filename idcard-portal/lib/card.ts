import QRCode from "qrcode";
import { verificationUrl } from "./config";

export async function verificationQrDataUrl(token: string): Promise<string> {
  return QRCode.toDataURL(verificationUrl(token), {
    errorCorrectionLevel: "H",
    margin: 1,
    width: 512,
    color: { dark: "#000000", light: "#FFFFFF" },
  });
}

export function formatIssueDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}
