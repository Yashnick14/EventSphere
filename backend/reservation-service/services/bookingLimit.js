export function validQuantity(quantity) {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 20;
}

export const limitMessage = "Choose between 1 and 20 tickets per reservation.";
