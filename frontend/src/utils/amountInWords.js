// utils/amountInWords.js
import { ToWords } from "to-words";

const toWords = new ToWords({
  localeCode: "en-IN",
  converterOptions: {
    currency: true,
    ignoreDecimal: false,
    ignoreZeroCurrency: false,
  },
});

export const amountInWords = (amount) => {
  if (!amount || isNaN(amount)) return "";
  return toWords.convert(Number(amount), { currency: true });
};
