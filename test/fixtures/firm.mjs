const people = [
  { id: "noah", name: "Noah Adeyemi", role: "Package manager" },
  { id: "ada", name: "Ada Okonkwo", role: "Electrical engineer" },
  { id: "jonas", name: "Jonas Meier", role: "Signalling engineer" },
  { id: "leila", name: "Leila Haddad", role: "Power engineer" },
];

const criteria = {
  sectors: ["airport", "railway", "energy"],
  regions: ["EU", "UK", "Middle East"],
  minValue: 5000000,
  maxValue: 80000000,
};

const opportunities = [
  {
    id: "TEN-14",
    key: "TEN-14",
    kind: "pursuit",
    client: "City of Harbor",
    scope: "Terminal systems package",
    sector: "airport",
    region: "EU",
    value: 42000000,
    currency: "EUR",
