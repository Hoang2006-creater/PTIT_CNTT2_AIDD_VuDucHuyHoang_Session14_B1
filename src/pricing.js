export const SERVICE_RATES = {
  wash: 15000,
  wash_dry: 20000,
  wash_iron: 30000
};

export const BULK_DISCOUNT_MIN_WEIGHT = 5;
export const BULK_DISCOUNT_RATE = 0.1;
export const EXPRESS_SURCHARGE_RATE = 0.3;

export function calculateOrderTotal(service, weight, express = false) {
  const rate = Object.hasOwn(SERVICE_RATES, service) ? SERVICE_RATES[service] : 0;
  const numericWeight = Number(weight);
  if (!Number.isFinite(numericWeight) || !(numericWeight > 0) || !rate) return 0;

  let total = rate * numericWeight;
  if (numericWeight >= BULK_DISCOUNT_MIN_WEIGHT) {
    total = total * (1 - BULK_DISCOUNT_RATE);
  }
  if (express) {
    total = total * (1 + EXPRESS_SURCHARGE_RATE);
  }
  return Math.round(total);
}
