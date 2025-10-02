import { QRCodeCanvas } from "qrcode.react";

type Props = {
  tableId: string;
  size?: number;
};

export default function GeneratedQr({ tableId, size = 200 }: Props) {
  // ใช้ base URL ของเว็บคุณ เช่น http://localhost:3000 หรือ domain จริง
  const link = `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/order/${tableId}`;

  return (
    <div style={{ textAlign: "center" }}>
      <QRCodeCanvas value={link} size={size} includeMargin={true} />
      <p style={{ marginTop: 8, fontSize: 14, color: "#333" }}>{link}</p>
    </div>
  );
}
