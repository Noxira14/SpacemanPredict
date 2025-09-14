const { parse } = require("csv-parse");
const { stringify } = require("csv-stringify");

async function parseCsv(csvString) {
    return new Promise((resolve, reject) => {
        parse(csvString, { 
            columns: true, // Treat the first row as column headers
            skip_empty_lines: true,
            trim: true
        }, (err, records) => {
            if (err) {
                return reject(err);
            }
            // Validate and transform records
            const parsedRounds = records.map(record => {
                const timestamp = record.timestamp || record.ts;
                const multiplier = parseFloat(record.multiplier);

                if (!timestamp || isNaN(multiplier)) {
                    throw new Error(`Invalid CSV format: Missing timestamp or multiplier in row ${JSON.stringify(record)}`);
                }
                return { ts: timestamp, multiplier: multiplier };
            });
            resolve(parsedRounds);
        });
    });
}

async function generateCsv(data) {
    return new Promise((resolve, reject) => {
        stringify(data, { header: true }, (err, output) => {
            if (err) {
                return reject(err);
            }
            resolve(output);
        });
    });
}

module.exports = {
    parseCsv,
    generateCsv
};

