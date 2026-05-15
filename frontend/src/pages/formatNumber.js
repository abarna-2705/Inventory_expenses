export const formatNumber = ({ value, locale, currency = "INR", decimalOption }) => {

    const getFractionDigits = (decimalOption) => {
        switch (decimalOption) {
            case "99": return 0;
            case "99.0": return 1;
            case "99.00": return 2;
            case "99.000": return 3;
            case "99.0000": return 4;
            default: return 0; // default → no override
        }
    };
    const fractionDigits = getFractionDigits(decimalOption);
    const options = { style: "currency", currency };
    if (fractionDigits !== null) {
        options.minimumFractionDigits = fractionDigits;
        options.maximumFractionDigits = fractionDigits;
    }
    return new Intl.NumberFormat(locale, options).format(value);
};