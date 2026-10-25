import QRCode from "qrcode";

/** 伺服器端產生 QR（data URL），不需要任何 client JS */
export async function QrCode({ value, size = 220, className = "" }: { value: string; size?: number; className?: string }) {
  const src = await QRCode.toDataURL(value, {
    width: size,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#1c1917", light: "#ffffff" },
  });
  return <img src={src} width={size} height={size} alt={`QR：${value}`} className={`rounded-xl ${className}`} />;
}
