// Deterministic health and failure-risk formulas mirrored from the backend engine.
const clamp = (n, min = 0, max = 100) => Math.max(min, Math.min(max, n));
const num = (v, fallback = 0) => v == null || Number.isNaN(Number(v)) ? fallback : Number(v);
const ENVIRONMENT_PENALTY = { low: 0, moderate: 0.06, high: 0.13 };
const CHEMICAL_PENALTY = { none: 0, occasional: 0.04, frequent: 0.10 };
const HEALTH_WEIGHTS = { age: 0.20, maintenance: 0.25, repairs: 0.15, usage: 0.15, inspection: 0.15, environment: 0.10 };

function ageInYears(asset, now = Date.now()) {
  const ref = asset.purchaseDate ? new Date(asset.purchaseDate) : (asset.manufactureYear ? new Date(`${asset.manufactureYear}-01-01`) : null);
  if (!ref || Number.isNaN(ref.getTime())) return 0;
  return Math.max(0, (now - ref.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
}

export function calculateHealthScore(asset, profile = null, now = Date.now()) {
  const lifeYears = num(asset.lifeExpectancyYearsOverride) || num(profile?.usefulLifeYears, 5);
  const ageScore = clamp(100 * (1 - (lifeYears > 0 ? ageInYears(asset, now) / lifeYears : 0)));
  const maintenanceScore = asset.maintenanceCompliance != null
    ? clamp(num(asset.maintenanceCompliance))
    : clamp(100 - Math.max(0, 2 - num(asset.maintenanceCount)) * 15);
  const repairsScore = clamp(100 - Math.min(num(asset.repairCount), 10) * 10);
  const usageBase = { light: 100, normal: 85, heavy: 65, extreme: 40 }[asset.usageIntensity] ?? 85;
  const hoursUsed = num(asset.hoursUsed);
  const idleRatio = hoursUsed > 0 ? num(asset.idleTimeHours) / (hoursUsed + num(asset.idleTimeHours)) : 0;
  const usageScore = clamp(usageBase - idleRatio * 10);
  const inspectionScore = asset.inspectionScore != null ? clamp(num(asset.inspectionScore)) : 75;
  const envPenalty = (ENVIRONMENT_PENALTY[asset.corrosionRisk] || 0) * 100
    + (ENVIRONMENT_PENALTY[asset.dustExposure] || 0) * 100
    + (CHEMICAL_PENALTY[asset.chemicalExposure] || 0) * 100
    + (asset.outdoorExposure ? 8 : 0);
  const environmentScore = clamp(100 - envPenalty);
  const breakdown = {
    age: Math.round(ageScore), maintenance: Math.round(maintenanceScore), repairs: Math.round(repairsScore),
    usage: Math.round(usageScore), inspection: Math.round(inspectionScore), environment: Math.round(environmentScore),
  };
  const total = clamp(ageScore * HEALTH_WEIGHTS.age + maintenanceScore * HEALTH_WEIGHTS.maintenance
    + repairsScore * HEALTH_WEIGHTS.repairs + usageScore * HEALTH_WEIGHTS.usage
    + inspectionScore * HEALTH_WEIGHTS.inspection + environmentScore * HEALTH_WEIGHTS.environment);
  const tier = total >= 90 ? 'Excellent' : total >= 75 ? 'Healthy' : total >= 60 ? 'Needs Attention' : total >= 40 ? 'High Risk' : 'Critical';
  return { score: Math.round(total * 10) / 10, tier, breakdown };
}

export function calculateFailureRisk(asset, profile, healthResult, now = Date.now()) {
  const lifeYears = num(asset.lifeExpectancyYearsOverride) || num(profile?.usefulLifeYears, 5);
  const ageRatio = clamp(lifeYears > 0 ? (ageInYears(asset, now) / lifeYears) * 100 : 0);
  const healthComponent = (100 - healthResult.score) * 0.45;
  const repairsComponent = Math.min(num(asset.repairCount), 10) * 3;
  const failuresComponent = Math.min(num(asset.failureCount), 5) * 8;
  const accidentsComponent = Math.min(num(asset.accidentCount), 3) * 10;
  const ageComponent = ageRatio * 0.15;
  const inspectionComponent = asset.inspectionScore != null ? (100 - num(asset.inspectionScore)) * 0.1 : 5;
  const riskIndex = clamp(healthComponent + repairsComponent + failuresComponent + accidentsComponent + ageComponent + inspectionComponent);
  const reasons = [];
  if (repairsComponent >= 15) reasons.push(`${asset.repairCount} repairs on record`);
  if (failuresComponent >= 16) reasons.push(`${asset.failureCount} past failures`);
  if (accidentsComponent >= 10) reasons.push(`${asset.accidentCount} recorded accident(s)`);
  if (ageRatio >= 80) reasons.push('Approaching or past its expected useful life');
  if (healthResult.score < 60) reasons.push(`Health score is low (${healthResult.score}%)`);
  if (asset.inspectionScore != null && num(asset.inspectionScore) < 60) reasons.push('Last inspection flagged concerns');
  if (asset.corrosionRisk === 'high') reasons.push('Operating in a high corrosion-risk environment');
  if (!reasons.length) reasons.push('No significant risk factors on record');
  return {
    probability30d: Math.round(clamp(riskIndex * 0.35) * 10) / 10,
    probability60d: Math.round(clamp(riskIndex * 0.5) * 10) / 10,
    probability90d: Math.round(clamp(riskIndex * 0.65) * 10) / 10,
    probability180d: Math.round(clamp(riskIndex * 0.9) * 10) / 10,
    riskIndex: Math.round(riskIndex * 10) / 10, reasons,
  };
}

export function calculateAssetHealthAndRisk(asset, profile = null, now = Date.now()) {
  const health = calculateHealthScore(asset, profile, now);
  return { health, failure: calculateFailureRisk(asset, profile, health, now) };
}
