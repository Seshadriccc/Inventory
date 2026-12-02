export function getApiErrorMessage(error, fallback) {
    const data = error?.response?.data;

    if (typeof data?.detail === 'string') {
        return data.detail;
    }

    if (data && typeof data === 'object') {
        const messages = Object.entries(data).flatMap(([field, value]) => {
            const details = Array.isArray(value) ? value : [value];
            return details.map((detail) => `${field}: ${detail}`);
        });

        if (messages.length) {
            return messages.join(' ');
        }
    }

    return fallback;
}
