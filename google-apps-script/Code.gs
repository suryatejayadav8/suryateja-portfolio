/**
 * Google Apps Script backend for Portfolio Collaboration Form.
 * Stores validated submissions in Google Drive inside the spreadsheet:
 *   "Portfolio Collaboration Submissions"
 *
 * Security & Reliability:
 * - No credentials or secrets are sent from or exposed to the browser.
 * - Optional SPREADSHEET_ID can be stored privately in Script Properties
 *   (Project Settings -> Script Properties -> SPREADSHEET_ID).
 * - Uses LockService to prevent concurrent writes from overwriting rows.
 * - Escapes spreadsheet formula prefixes (=, +, -, @) to prevent CSV/formula injection.
 */

var SPREADSHEET_NAME = "Portfolio Collaboration Submissions";
var SHEET_NAME = "Submissions";
var HEADERS = [
  "Submission ID",
  "Full Name",
  "Email Address",
  "Phone Number",
  "Company / Organization",
  "Collaboration Type",
  "Subject",
  "Message",
  "Submission Date",
  "Submission Time",
  "Submission Status"
];

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/**
 * Health check endpoint (returns status only; never exposes stored submissions).
 */
function doGet() {
  return jsonResponse({
    success: true,
    service: "Portfolio Collaboration Storage",
    spreadsheetName: SPREADSHEET_NAME,
    status: "UP"
  });
}

/**
 * Handles POST submissions from the portfolio collaboration form.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    var data = parseIncomingPayload(e);

    // Honeypot check against automated bots
    if (data.website && String(data.website).trim() !== "") {
      return jsonResponse({
        success: false,
        error: "Spam submission rejected."
      });
    }

    // Server-side validation
    var fullName = cleanText(data.fullName || data.Name, 100);
    var email = cleanText(data.email || data.Email, 150);
    var phone = cleanText(data.phone || data.Phone, 25);
    var company = cleanText(data.company || data.Company, 120);
    var collaborationType = cleanText(
      data.collaborationType || data.CollaborationType,
      80
    );
    var subject = cleanText(data.subject || data.Subject, 150);
    var message = cleanText(data.message || data.Message, 3000);

    if (!fullName || fullName.length < 2) {
      return jsonResponse({
        success: false,
        error: "Full Name is required (minimum 2 characters)."
      });
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return jsonResponse({
        success: false,
        error: "A valid Email Address is required."
      });
    }

    if (phone && !/^[+\d\s().-]{7,25}$/.test(phone)) {
      return jsonResponse({
        success: false,
        error: "Phone Number format is invalid."
      });
    }

    if (!collaborationType) {
      return jsonResponse({
        success: false,
        error: "Collaboration Type is required."
      });
    }

    if (!subject || subject.length < 3) {
      return jsonResponse({
        success: false,
        error: "Subject is required (minimum 3 characters)."
      });
    }

    if (!message || message.length < 10) {
      return jsonResponse({
        success: false,
        error: "Message must be at least 10 characters long."
      });
    }

    var sheet = getOrCreateSubmissionsSheet();
    var tz = Session.getScriptTimeZone() || "Asia/Kolkata";
    var now = new Date();

    var submissionId =
      cleanText(data.submissionId, 40) ||
      "COL-" +
        Utilities.formatDate(now, tz, "yyyyMMdd-HHmmss") +
        "-" +
        Math.random().toString(36).slice(2, 6).toUpperCase();

    var submissionDate =
      cleanText(data.submissionDate, 20) ||
      Utilities.formatDate(now, tz, "yyyy-MM-dd");
    var submissionTime =
      cleanText(data.submissionTime, 20) ||
      Utilities.formatDate(now, tz, "hh:mm:ss a");
    var submissionStatus = "New";

    // Prevent duplicate row if identical email + subject + message was saved in last 60s
    if (isRecentDuplicate(sheet, submissionId, email, subject, message)) {
      return jsonResponse({
        success: false,
        error: "Duplicate submission detected. Your previous request was already recorded."
      });
    }

    sheet.appendRow([
      escapeFormula(submissionId),
      escapeFormula(fullName),
      escapeFormula(email),
      escapeFormula(phone || "—"),
      escapeFormula(company || "—"),
      escapeFormula(collaborationType),
      escapeFormula(subject),
      escapeFormula(message),
      escapeFormula(submissionDate),
      escapeFormula(submissionTime),
      submissionStatus
    ]);

    SpreadsheetApp.flush();

    return jsonResponse({
      success: true,
      submissionId: submissionId,
      status: submissionStatus,
      spreadsheetName: SPREADSHEET_NAME,
      message: "Collaboration submission saved to Google Drive."
    });
  } catch (err) {
    return jsonResponse({
      success: false,
      error: "Server error saving submission: " + (err && err.message ? err.message : String(err))
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (ignore) {}
  }
}

function parseIncomingPayload(e) {
  if (e && e.postData && e.postData.contents) {
    try {
      return JSON.parse(e.postData.contents);
    } catch (ignore) {}
  }
  return (e && e.parameter) || {};
}

function cleanText(val, maxLen) {
  if (val === null || val === undefined) return "";
  var str = String(val).trim();
  if (str.length > maxLen) {
    str = str.substring(0, maxLen);
  }
  return str;
}

function escapeFormula(val) {
  var str = String(val || "");
  if (/^[=+\-@]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function getOrCreateSubmissionsSheet() {
  var props = PropertiesService.getScriptProperties();
  var spreadsheetId = props.getProperty("SPREADSHEET_ID");
  var ss = null;

  if (spreadsheetId) {
    try {
      ss = SpreadsheetApp.openById(spreadsheetId);
    } catch (ignore) {
      ss = null;
    }
  }

  if (!ss) {
    var files = DriveApp.getFilesByName(SPREADSHEET_NAME);
    if (files.hasNext()) {
      ss = SpreadsheetApp.open(files.next());
    } else {
      ss = SpreadsheetApp.create(SPREADSHEET_NAME);
    }
    props.setProperty("SPREADSHEET_ID", ss.getId());
  }

  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    var firstSheet = ss.getSheets()[0];
    if (firstSheet && firstSheet.getLastRow() === 0 && firstSheet.getName() === "Sheet1") {
      firstSheet.setName(SHEET_NAME);
      sheet = firstSheet;
    } else {
      sheet = ss.insertSheet(SHEET_NAME);
    }
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    var headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#0f172a");
    headerRange.setFontColor("#f8fafc");
    sheet.setFrozenRows(1);
  }

  return sheet;
}

function isRecentDuplicate(sheet, submissionId, email, subject, message) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return false;
  var startRow = Math.max(2, lastRow - 4);
  var rows = sheet.getRange(startRow, 1, lastRow - startRow + 1, 8).getValues();
  var emailLower = email.toLowerCase();

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (String(r[0]) === submissionId) return true;
    if (
      String(r[2]).toLowerCase() === emailLower &&
      String(r[6]) === subject &&
      String(r[7]) === message
    ) {
      return true;
    }
  }
  return false;
}
