import { Schibsted_Grotesk, Sometype_Mono } from "next/font/google";
import type { ReactNode } from "react";
import type { Theme } from "../types";
import type { CardView } from "../view";
import "./theme.css";

const head = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--r-head", preload: false });
const mono = Sometype_Mono({ subsets: ["latin", "latin-ext"], variable: "--r-mono", preload: false });
const tilt = [-9, 6, -4, 11, -13, 5, -7, 9];

const Slip = ({ shop, left, right, children }: { shop: string; left: string; right?: string; children: ReactNode }) => (
  <div className="pap"><h2>{shop}</h2><div className="ln"><span>{left}</span><span>{right}</span></div><hr />{children}</div>
);
const Boxes = ({ view, cost, added }: { view: CardView; cost: number; added: number }) => (
  <div className="box">
    {Array.from({ length: cost }, (_, i) => {
      if (i >= view.balance) return <div key={i}>{i + 1}</div>;
      const [d = "OK", m] = (view.marks[i] ?? "OK").split(" ");
      return <div key={i}><div className={`ink ${i >= view.balance - added ? "press" : ""}`} style={{ rotate: `${tilt[i % 8]}deg` }}>{d}{m && <br />}{m}</div></div>;
    })}
  </div>
);

export const resibo: Theme = {
  id: "resibo", label: "Resibo", defaultAccent: "#2447b5",
  className: `resibo ${head.variable} ${mono.variable}`,
  joinText: { title: "Get your card", name: "Name", phone: "Mobile number", submit: "Open my card", privacy: (s) => `I agree to the privacy notice of ${s}.` },
  Join: ({ shop, rule, children }) => (
    <Slip shop={shop.name} left="New customer slip"><div className="frm">{children}</div><div className="tear" /><p className="note">{rule}.<br />No app. No paper to lose.</p></Slip>
  ),
  Card: ({ view, qr, added }) => {
    const cost = view.goal?.cost ?? 8;
    const ready = view.ready.at(-1);
    return (
      <Slip shop={view.shop.name} left={view.customer} right={`No. ${view.cardNo}`}>
        <table><tbody>
          {view.visits.slice(-3).map((v) => <tr key={v.id}><td>{v.date}</td><td>{v.detail}</td><td>{v.units}</td></tr>)}
          {!view.visits.length && <tr><td>{view.rule}</td></tr>}
        </tbody></table>
        {view.kind === "stamps" && cost <= 20 && <Boxes view={view} cost={cost} added={added} />}
        <div className="ln tot"><span>{view.kind === "stamps" ? "Stamps" : `Points${view.tier ? ` (${view.tier})` : ""}`}</span><strong>{view.balance} / {cost}</strong></div>
        <div className="tear" />
        <div className="stub"><div className="qr">{qr}</div><div><b>{ready ? `${ready.name} ready` : "Show this stub"}</b>{ready ? "Claim it at the counter" : `${view.remaining} for ${view.goal?.name ?? "a reward"}`}</div></div>
      </Slip>
    );
  },
  Reward: ({ view, reward }) => (
    <Slip shop={view.shop.name} left="Claim stub" right={`No. ${view.cardNo}`}>
      <div className="lib">LIBRE</div><h1>{reward.name}</h1><p>{reward.details}</p>
      <table><tbody><tr><td>{view.kind === "stamps" ? "Stamps" : "Points"} used</td><td>{reward.cost}</td></tr><tr><td>You have</td><td>{view.balance}</td></tr></tbody></table>
      <div className="tear" /><p className="note">Show your card to the staff to claim this.</p>
    </Slip>
  ),
  Poster: ({ shop, offer, qr }) => (
    <div className="pap poster"><h2>{shop.name}</h2><hr /><p className="head">{offer[0]}<br />{offer[1]}</p><div className="qr">{qr}</div><div className="tear" /><h1>Scan for your card</h1><p>No app. No paper to lose.</p></div>
  ),
};
