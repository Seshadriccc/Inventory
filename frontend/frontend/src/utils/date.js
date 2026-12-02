const millisecondsPerDay = 24 * 60 * 60 * 1000;

export const getDaysUntilDate = (date, today = new Date()) => {
    if (!date) {
        return null;
    }

    const targetTime = Date.parse(`${date}T00:00:00Z`);
    if (Number.isNaN(targetTime)) {
        return null;
    }

    const todayTime = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.round((targetTime - todayTime) / millisecondsPerDay);
};
