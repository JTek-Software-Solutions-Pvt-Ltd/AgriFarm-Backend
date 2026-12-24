const parseDate = (value) => {
    if (!value) return null;

    const [day, month, year] = value.split("/");

    if (!day || !month || !year) return null;

    return new Date(
        Date.UTC(
            Number(year),
            Number(month) - 1,
            Number(day)
        )
    );
};

export const filterMandiRecords = (
    records,
    fromDate,
    toDate
) => {
    const from = new Date(`${fromDate}T00:00:00.000Z`);
    const to = new Date(`${toDate}T23:59:59.999Z`);

    return records.filter(record => {
        const date = parseDate(record.arrival_date);

        return (
            date &&
            date >= from &&
            date <= to
        );
    });
};

export const transformMandiRecords = (records) => {
    return records.map(record => ({
        State: record.state || "",
        District: record.district || "",
        Market: record.market || "",
        Commodity: record.commodity || "",
        Variety: record.variety || "",
        Grade: record.grade || "",
        Arrival_Date: record.arrival_date || "",
        Min_x0020_Price: record.min_price ?? null,
        Max_x0020_Price: record.max_price ?? null,
        Modal_x0020_Price: record.modal_price ?? null
    }));
};