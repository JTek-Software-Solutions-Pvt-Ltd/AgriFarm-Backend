import ExcelJS from "exceljs";

export const createMandiExcelBuffer = async (rows) => {
    const workbook = new ExcelJS.Workbook();

    const worksheet = workbook.addWorksheet("Mandi Prices");

    worksheet.columns = [
        { header: "State", key: "State", width: 25 },
        { header: "District", key: "District", width: 25 },
        { header: "Market", key: "Market", width: 25 },
        { header: "Commodity", key: "Commodity", width: 30 },
        { header: "Variety", key: "Variety", width: 20 },
        { header: "Grade", key: "Grade", width: 15 },
        { header: "Arrival_Date", key: "Arrival_Date", width: 18 },
        { header: "Min_x0020_Price", key: "Min_x0020_Price", width: 18 },
        { header: "Max_x0020_Price", key: "Max_x0020_Price", width: 18 },
        { header: "Modal_x0020_Price", key: "Modal_x0020_Price", width: 18 }
    ];

    worksheet.addRows(rows);

    worksheet.getRow(1).font = { bold: true };

    return Buffer.from(await workbook.xlsx.writeBuffer());
};