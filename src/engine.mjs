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
