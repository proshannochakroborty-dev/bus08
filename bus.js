import { google } from "googleapis";
import creds from "../credentials.json";

const SPREADSHEET_ID = "1qaQfw1ToIPFgrjrXzpY0kZVBpNKh2mb-BYWCJnapie0";
const SHEETS = ["DestinationToCampus", "CampusToDestination"];

const auth = new google.auth.GoogleAuth({
  credentials: creds,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});

const sheetsAPI = google.sheets({ version: "v4", auth });

export default async function handler(req, res) {
  if (req.method === "GET") {
    try {
      let allData = [];

      for (let sheetName of SHEETS) {
        const response = await sheetsAPI.spreadsheets.values.get({
          spreadsheetId: SPREADSHEET_ID,
          range: sheetName,
        });

        const values = response.data.values;
        if (!values || values.length < 2) continue;

        const headers = values[0].map((h) => (h || "").toString().trim());

        for (let i = 1; i < values.length; i++) {
          let rowObj = {};
          headers.forEach((h, j) => {
            rowObj[h] = (values[i][j] || "").toString().trim();
          });
          rowObj["Source"] = sheetName;
          allData.push(rowObj);
        }
      }

      return res.status(200).json(allData);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Failed to fetch data" });
    }
  }

  // Toggle bus status by RU BUS NO
  if (req.method === "PUT") {
    try {
      const { ruBusNo } = req.body;
      if (!ruBusNo) return res.status(400).json({ error: "RU BUS NO is required" });

      for (let sheetName of SHEETS) {
        const response = await sheetsAPI.spreadsheets.values.get({
          spreadsheetId: SPREADSHEET_ID,
          range: sheetName,
        });

        const values = response.data.values;
        if (!values || values.length < 2) continue;

        const headers = values[0].map((h) => (h || "").toString().trim());
        const busNoIndex = headers.indexOf("RU BUS NO");
        const statusIndex = headers.indexOf("Status");

        if (busNoIndex === -1 || statusIndex === -1) continue;

        let updates = [];

        for (let i = 1; i < values.length; i++) {
          if ((values[i][busNoIndex] || "").toString().trim() === ruBusNo) {
            let currentStatus = (values[i][statusIndex] || "").toString().trim().toLowerCase();
            let newStatus = currentStatus === "active" ? "Deactive" : "Active";
            updates.push({
              range: `${sheetName}!${String.fromCharCode(65 + statusIndex)}${i + 1}`,
              values: [[newStatus]],
            });
          }
        }

        if (updates.length > 0) {
          await sheetsAPI.spreadsheets.values.batchUpdate({
            spreadsheetId: SPREADSHEET_ID,
            requestBody: {
              valueInputOption: "RAW",
              data: updates,
            },
          });
        }
      }

      return res.status(200).json({ message: `Status toggled for RU BUS NO: ${ruBusNo}` });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Failed to toggle status" });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}

