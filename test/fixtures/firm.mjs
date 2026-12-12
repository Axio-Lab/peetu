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
    deadline: "2027-02-12",
    classified: false,
    requirements: [
      { item: "Similar terminal delivered in the last five years", met: true, detail: "Harbor pier expansion, 2023" },
      { item: "Local presence for construction support", met: true, detail: "Office in the city" },
    ],
    summary: "City of Harbor terminal systems",
    status: "draft",
    draft: null,
  },
  {
    id: "TEN-15",
    key: "TEN-15",
    kind: "pursuit",
    client: "National Rail",
    scope: "Signalling interlocking",
    sector: "railway",
    region: "UK",
    value: 18500000,
    currency: "GBP",
    deadline: "2027-03-02",
    classified: false,
    requirements: [{ item: "IRSE-licensed signalling lead", met: true, detail: "Jonas Meier" }],
    summary: "National Rail signalling interlocking",
    status: "draft",
