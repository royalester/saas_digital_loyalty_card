import Image from "next/image";
import { Familjen_Grotesk } from "next/font/google";
import type { Theme } from "../types";
import type { ShopView } from "../view";
import { Count } from "./count";
import "./theme.css";

const face = Familjen_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--l-face", preload: false });

/** The shop's own photo. Without one, large lettering in the accent colour takes its place. */
const Picture = ({ shop }: { shop: ShopView }) => (
  <div className="pic" style={shop.photoUrl ? { backgroundImage: `url(${JSON.stringify(shop.photoUrl)})` } : undefined}>
    {!shop.photoUrl && <span aria-hidden="true" data-decor>{shop.name}</span>}
    {shop.logoUrl && <Image className="logo" src={shop.logoUrl} alt="" width={64} height={64} unoptimized loading="eager" />}
  </div>
);

export const linya: Theme = {
  id: "linya", label: "Linya", defaultAccent: "#0d5a50",
  className: `linya ${face.variable}`,
  joinText: { title: "Get your card", name: "Name", phone: "Mobile number", submit: "Get my card", privacy: (s) => `I agree to the privacy notice of ${s}.` },
  Join: ({ shop, rule, children }) => (<><Picture shop={shop} /><div className="bod"><h2>{shop.name}</h2><p>{rule}.</p><div className="frm">{children}</div></div></>),
  Card: ({ view, qr }) => {
    const cost = view.size || 100;
    const ready = view.ready.at(-1);
    return (<>
      <Picture shop={view.shop} />
      <div className="bod">
        <div className="ln"><h2>{view.shop.name}</h2>{view.tier && <span>{view.tier}</span>}</div>
        <div className="num"><Count to={view.balance} /></div><p>{view.kind}</p>
        <div className="line"><i style={{ width: `${Math.min(100, (view.balance / cost) * 100)}%` }} />
          {view.milestones.map((m) => <u key={m} style={{ left: `calc(${(m / cost) * 100}% - 3px)` }}><span>{m}</span></u>)}</div>
        <div className="end"><div><b>{ready ? ready.name : view.goal?.name}</b>{ready ? "Ready to claim" : view.remaining}</div><div className="qr">{qr}</div></div>
      </div>
    </>);
  },
  Reward: ({ view, reward }) => (<>
    <div className="bod acc"><span>{view.shop.name}</span><h1>{reward.name}</h1><p>{reward.details}</p><p>{reward.spends ? `Uses ${reward.spends} ${view.kind}` : `Your ${view.kind} stay on your card`}. Show your card to the staff.</p><div className="line full"><i /></div></div>
    <Picture shop={view.shop} />
  </>),
  Poster: ({ shop, offer, qr }) => (<>
    <Picture shop={shop} />
    <div className="bod poster"><p className="head">{offer[0]} {offer[1]}</p><div className="line"><i style={{ width: "62%" }} /></div><div className="end"><div><b>{shop.name}</b>Scan to get your card.<br />No app needed.</div><div className="qr">{qr}</div></div></div>
  </>),
};
