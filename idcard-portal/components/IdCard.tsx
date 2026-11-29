import type { CSSProperties, ReactNode } from "react";
import { BASE_PATH } from "@/lib/config";

export type IdCardData = {
  surname?: string | null;
  otherNames?: string | null;
  staffNumber?: string | null;
  designation?: string | null;
  department?: string | null;
  bloodGroup?: string | null;
  issuedDate?: string | null;
  photoUrl?: string | null;
  signatureUrl?: string | null;
  qrDataUrl?: string | null;
};

const CARD_CLASS =
  "@container relative w-full aspect-[1011/638] overflow-hidden bg-white select-none";

const VALUE_CLASS =
  "absolute -translate-y-1/2 whitespace-nowrap font-extrabold uppercase text-black leading-none overflow-hidden text-ellipsis";

function Value({
  x,
  y,
  maxWidth,
  size = "3.2cqw",
  children,
}: {
  x: string;
  y: string;
  maxWidth?: string;
  size?: string;
  children: ReactNode;
}) {
  const style: CSSProperties = {
    left: x,
    top: y,
    fontSize: size,
    letterSpacing: "0.12em",
    maxWidth,
  };
  return (
    <span className={VALUE_CLASS} style={style}>
      {children}
    </span>
  );
}

export function IdCardFront({ data }: { data: IdCardData }) {
  return (
    <div className={CARD_CLASS} data-card-side="front">
      <img
        src={`${BASE_PATH}/templates/front-template.jpeg`}
        alt=""
        className="absolute inset-0 h-full w-full object-fill"
        draggable={false}
      />

      <Value x="28.4%" y="36.8%" maxWidth="44%">{data.surname}</Value>
      <Value x="28.7%" y="49.5%" maxWidth="44%">{data.otherNames}</Value>
      <Value x="28.4%" y="60.2%">{data.staffNumber}</Value>
      <Value x="28.4%" y="70.2%" maxWidth="44%" size="3cqw">{data.designation}</Value>
      <Value x="28.4%" y="82.8%" maxWidth="44%">{data.department}</Value>

      <div
        className="absolute flex items-center justify-center overflow-hidden"
        style={{ left: "28.9%", top: "89.7%", width: "9.2%", height: "9.5%" }}
      >
        {data.signatureUrl ? (
          <img src={data.signatureUrl} alt="" className="h-full w-full object-contain" />
        ) : null}
      </div>

      <Value x="61.5%" y="95.6%" size="3cqw">{data.issuedDate}</Value>
      <Value x="92.7%" y="94.7%" size="3.4cqw">{data.bloodGroup}</Value>

      <div
        className="absolute flex items-center justify-center overflow-hidden bg-zinc-100"
        style={{ left: "73.9%", top: "33.7%", width: "21.3%", height: "47.3%" }}
      >
        {data.photoUrl ? (
          <img src={data.photoUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="text-[2.5cqw] text-zinc-400">PHOTO</span>
        )}
      </div>
    </div>
  );
}

export function IdCardBack({ data }: { data: IdCardData }) {
  return (
    <div className={CARD_CLASS} data-card-side="back">
      <img
        src={`${BASE_PATH}/templates/back-template.jpeg`}
        alt=""
        className="absolute inset-0 h-full w-full object-fill"
        draggable={false}
      />

      <div
        className="absolute flex items-center justify-center bg-white"
        style={{ left: "71.1%", top: "54.6%", width: "21.1%", height: "37.3%" }}
      >
        {data.qrDataUrl ? (
          <img src={data.qrDataUrl} alt="Verification QR code" className="aspect-square w-[92%]" />
        ) : (
          <span className="px-[2cqw] text-center text-[2.2cqw] leading-tight text-zinc-500">
            QR code issued on approval
          </span>
        )}
      </div>
    </div>
  );
}
