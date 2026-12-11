const PEETU_ID = "peetu";

const METHODS = {
  "electrical-demand": {
    name: "Electrical demand",
    unit: "A",
    run(inputs) {
      const connected = requiredNumber(inputs.connectedLoadKw, "connected load");
      const diversity = requiredNumber(inputs.diversity, "diversity");
      const voltage = requiredNumber(inputs.voltage, "voltage");
      const powerFactor = requiredNumber(inputs.powerFactor, "power factor");
      if (diversity <= 0 || diversity > 1) throw new Error("Diversity must be between 0 and 1.");
      if (powerFactor <= 0 || powerFactor > 1) throw new Error("Power factor must be between 0 and 1.");
      if (voltage <= 0) throw new Error("Voltage must be positive.");
      const demandKw = round(connected * diversity);
      const current = round((demandKw * 1000) / (Math.sqrt(3) * voltage * powerFactor));
      return {
        result: current,
        unit: "A",
        steps: [
          `Demand = ${connected} kW × ${diversity} = ${demandKw} kW.`,
          `Current = ${demandKw} × 1000 / (√3 × ${voltage} V × ${powerFactor}) = ${current} A.`,
        ],
        extras: { demandKw },
      };
    },
  },
  "pump-power": {
    name: "Pump power",
    unit: "kW",
    run(inputs) {
      const flow = requiredNumber(inputs.flowM3s, "flow");
      const head = requiredNumber(inputs.headM, "head");
      const efficiency = requiredNumber(inputs.efficiency, "efficiency");
      if (flow <= 0) throw new Error("Flow must be positive.");
      if (head <= 0) throw new Error("Head must be positive.");
      if (efficiency <= 0 || efficiency > 1) throw new Error("Efficiency must be between 0 and 1.");
      const hydraulicKw = round(flow * head * 9.81);
      const shaftKw = round(hydraulicKw / efficiency);
      return {
        result: shaftKw,
        unit: "kW",
        steps: [
          `Hydraulic power = ${flow} m³/s × ${head} m × 9.81 = ${hydraulicKw} kW.`,
          `Shaft power = ${hydraulicKw} / ${efficiency} = ${shaftKw} kW.`,
        ],
        extras: { hydraulicKw },
      };
    },
  },
};

const DEFAULT_CRITERIA = {
  sectors: ["airport", "railway", "energy"],
  regions: ["EU", "UK", "Middle East"],
  minValue: 5000000,
  maxValue: 80000000,
};

const INPUT_LABELS = [
  ["connectedLoadKw", "Connected load kW"],
  ["diversity", "Diversity"],
  ["voltage", "Voltage"],
  ["powerFactor", "Power factor"],
  ["flowM3s", "Flow"],
  ["headM", "Head"],
  ["efficiency", "Efficiency"],
];

const REGION_FROM_LABEL = {
  eu: "EU",
  uk: "UK",
  "middle-east": "Middle East",
};

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
