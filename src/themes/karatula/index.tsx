import Image from "next/image";
import { Bowlby_One, Figtree } from "next/font/google";
import type { Theme } from "../types";
import { BigEmblem, Mark, Sign } from "./art";
import "./theme.css";

const sign = Bowlby_One({ weight: "400", subsets: ["latin"], variable: "--k-sign", preload: false });
const text = Figtree({ subsets: ["latin", "latin-ext"], variable: "--k-text", preload: false });
const MAX_MARKS = 20;

export const karatula: Theme = {
  id: "karatula", label: "Karatula", defaultAccent: "#d3202b",
  className: `karatula ${sign.variable} ${text.variable}`,
  joinText: { title: "Sali na, suki!", name: "Pangalan", phone: "Mobile number", submit: "Kunin ang card", privacy: (s) => `Pumapayag ako sa privacy notice ng ${s}.` },
  Join: ({ shop, rule, children }) => (<>
    <Sign name={shop.name} logo={shop.logoUrl} /><div className="pin" />
    <div className="sky frm">{children}</div><div className="pin" />
    <div className="yel"><strong>{rule}</strong></div>
  </>),
  Card: ({ view, qr, added }) => {
    const { goal, balance } = view;
    const cost = view.size || 10;
    const free = view.along ? view.ready.length > 0 : balance >= cost;
    return (<>
      <Sign name={view.shop.name} logo={view.shop.logoUrl} /><div className="pin" />
      <div className="sky">
        {view.kind === "stamps" && cost <= MAX_MARKS ? (
          <div className="cups" style={{ gridTemplateColumns: `repeat(${cost % 4 === 0 && cost <= 8 ? 4 : 5},1fr)` }}>
            {Array.from({ length: cost }, (_, i) => (
              <Mark key={i} emblem={view.shop.emblem} n={i + 1} earned={i < balance} last={i === cost - 1 || (view.along && view.milestones.includes(i + 1))} painting={i < balance && i >= balance - added} />
            ))}
          </div>
        ) : (
          <div className="tally"><p className="big">{balance}</p><strong>{view.kind}{view.tier && ` · ${view.tier}`}</strong>
            <div className="meter"><i style={{ width: `${Math.min(100, (balance / cost) * 100)}%` }} /></div><span>{goal?.name}: {cost}</span></div>
        )}
      </div>
      <div className="pin" />
      <div className="yel"><p className="big">{free ? "Libre na, suki!" : <>{Math.max(0, (goal?.cost ?? cost) - balance)} na lang,<br />libre na!</>}</p></div>
      <div className="foot"><div className="qr">{qr}</div><div><b>Ipakita sa staff</b>{view.customer}<br />{balance}{view.kind === "stamps" ? ` sa ${cost} stamps` : " points"}</div></div>
    </>);
  },
  Reward: ({ view, reward }) => (<>
    <div className="yel head"><p className="big">{reward.name}</p></div><div className="pin" />
    <div className="sky"><BigEmblem emblem={view.shop.emblem} /></div><div className="pin" />
    <div className="acc"><p className="big">{reward.details || "Libre para sa suki"}</p><p>Ipakita ang card sa staff.<br />{reward.spends ? `${reward.spends} ${view.kind} ang gagamitin.` : `Hindi mababawasan ang ${view.kind} mo.`}</p></div>
  </>),
  // On paper the QR code needs the room, so the logo moves from the sign to the bottom strip.
  Poster: ({ shop, offer, qr }) => (<>
    <Sign name={shop.name} /><div className="pin" />
    <div className="sky poster"><p className="big">{offer[0]}<br />{offer[1]}</p><div className="qr">{qr}</div></div><div className="pin" />
    <div className={`yel${shop.logoUrl ? " badge" : ""}`}>
      {shop.logoUrl && <span className="plate"><Image src={shop.logoUrl} alt="" width={64} height={64} unoptimized loading="eager" /></span>}
      <div><p className="big">I-scan para sumali</p><strong>Walang app na ida-download</strong></div>
    </div>
  </>),
};
