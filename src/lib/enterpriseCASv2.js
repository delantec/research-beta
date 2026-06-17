/*
 * C.A.S. FULL AUTOMATED SaaS ENGINE (V2.1)
 * Zero-friction input system
 * System Type + Minimal Inputs → CAS Score
 * Lower = Better
 */

// ===============================
// SYSTEM TYPE PROFILES
// ===============================

export const systemProfiles = {
  "K12": { AL: 0.6, EI: 0.3, CS: 0.4, DI: 0.5, AB: 0.6 },
  "University": { AL: 0.7, EI: 0.4, CS: 0.5, DI: 0.6, AB: 0.7 },
  "LMS": { AL: 0.65, EI: 0.5, CS: 0.5, DI: 0.5, AB: 0.6 },

  "Workplace": { AL: 0.6, EI: 0.5, CS: 0.5, DI: 0.4, AB: 0.5 },
  "HR System": { AL: 0.65, EI: 0.3, CS: 0.5, DI: 0.4, AB: 0.6 },
  "Project Management": { AL: 0.7, EI: 0.5, CS: 0.5, DI: 0.3, AB: 0.5 },

  "Hospital": { AL: 0.8, EI: 0.5, CS: 0.6, DI: 0.7, AB: 0.8 },
  "Patient Portal": { AL: 0.7, EI: 0.4, CS: 0.5, DI: 0.7, AB: 0.8 },

  "Government Portal": { AL: 0.7, EI: 0.4, CS: 0.6, DI: 0.8, AB: 0.9 },
  "DMV": { AL: 0.8, EI: 0.4, CS: 0.6, DI: 0.7, AB: 0.8 },

  "Social Media": { AL: 0.5, EI: 0.9, CS: 0.7, DI: 0.6, AB: 0.4 },
  "Ecommerce": { AL: 0.4, EI: 0.7, CS: 0.5, DI: 0.4, AB: 0.5 },
  "SaaS Platform": { AL: 0.6, EI: 0.6, CS: 0.5, DI: 0.4, AB: 0.5 },
  "Mobile App": { AL: 0.5, EI: 0.7, CS: 0.6, DI: 0.4, AB: 0.5 },

  "Banking App": { AL: 0.6, EI: 0.5, CS: 0.5, DI: 0.5, AB: 0.6 },
  "Insurance Platform": { AL: 0.7, EI: 0.5, CS: 0.6, DI: 0.6, AB: 0.7 },

  "Transit System": { AL: 0.6, EI: 0.4, CS: 0.5, DI: 0.5, AB: 0.6 },
  "Airline Booking": { AL: 0.7, EI: 0.6, CS: 0.5, DI: 0.5, AB: 0.6 }
};

function applyModifiers(base, inputs) {
  let value = base;
  if (inputs.session === "Long") value += 0.1;
  if (inputs.session === "Short") value -= 0.1;
  if (inputs.notifications === "High") value += 0.15;
  if (inputs.notifications === "Low") value -= 0.1;
  if (inputs.complexity === "Complex") value += 0.15;
  if (inputs.complexity === "Simple") value -= 0.1;
  return Math.max(0, Math.min(1, value));
}

function volumeImpact(volume) {
  const scale = {
    "Below 100": 0,
    "100-1000": 0.05,
    "1000-10000": 0.10,
    "10000-100000": 0.15,
    "100000+": 0.20
  };
  return scale[volume] || 0;
}

export function calculateCAS(systemType, inputs, userVolume, manualUsers = null) {
  const profile = systemProfiles[systemType];
  if (!profile) throw new Error("Invalid system type");

  let AL = applyModifiers(profile.AL, inputs);
  let EI = applyModifiers(profile.EI, inputs);
  let CS = applyModifiers(profile.CS, inputs);
  let DI = applyModifiers(profile.DI, inputs);
  let AB = applyModifiers(profile.AB, inputs);

  const volImpact = volumeImpact(userVolume);
  DI = Math.min(1, DI + volImpact);
  AB = Math.min(1, AB + volImpact);

  const ASM = 100 * (0.30 * AL + 0.30 * EI + 0.40 * CS);
  const SIA = 100 * (0.60 * DI + 0.40 * AB);
  const CAS = 0.65 * ASM + 0.35 * SIA;

  let tier;
  if (CAS <= 20) tier = "Platinum";
  else if (CAS <= 35) tier = "Gold";
  else if (CAS <= 55) tier = "Silver";
  else if (CAS <= 75) tier = "Certified";
  else tier = "High Risk";

  return {
    CAS_Score: Number(CAS.toFixed(2)),
    Tier: tier,
    ASM_Score: Number(ASM.toFixed(2)),
    SIA_Score: Number(SIA.toFixed(2)),
    Inputs: { systemType, userVolume, manualUsers },
    Computed: {
      AL: Number(AL.toFixed(3)),
      EI: Number(EI.toFixed(3)),
      CS: Number(CS.toFixed(3)),
      DI: Number(DI.toFixed(3)),
      AB: Number(AB.toFixed(3))
    }
  };
}