// Every category has one object and one colour. Categories added later fall back to the life ring.
const RULES = [
  [/hard|device|print|equip/i, "printer"], [/soft|app/i, "laptop"], [/net|wi-?fi|vpn/i, "router"],
  [/mail/i, "mail"], [/access|account|password|login/i, "lock"],
];
export const kindOf = (category = "") => RULES.find(([re]) => re.test(category))?.[1] || "ring";
export const stillOf = (category) => `/desk/${kindOf(category)}.webp`;
export const KIND_COLOR = {
  printer: "#ff6b45", laptop: "#5aa8ff", router: "#2ccf9b", mail: "#ffc52e", lock: "#ff9ac8", ring: "#b3a4ff",
};
