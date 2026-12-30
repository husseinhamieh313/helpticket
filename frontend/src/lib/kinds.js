import { AppWindow, KeyRound, LifeBuoy, Mail, Monitor, Wifi } from "lucide-react";

// One quiet icon per category. Categories added later fall back to the life ring.
const RULES = [
  [/hard|device|print|equip/i, Monitor], [/soft|app/i, AppWindow], [/net|wi-?fi|vpn/i, Wifi],
  [/mail/i, Mail], [/access|account|password|login/i, KeyRound],
];
export const iconOf = (category = "") => RULES.find(([re]) => re.test(category || ""))?.[1] || LifeBuoy;
