const indianRupees = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
});

export const formatCurrency = (amount) => indianRupees.format(Number(amount));
