/**
 * Collection API — Google Apps Script web app.
 *
 * Backs the React site in this repo. Serves one "Videos" sheet:
 *   URL | Title | Created | Collection | Image
 *
 * GET  ?collection=Indian  -> [[url, title, created, collection, image], ...]
 * POST {url, title, collection, imageData?, imageName?}  -> add
 * POST {action:"delete", url, collection}                -> delete row + Drive image
 * POST {action:"rename", url, title, collection}         -> rename
 * POST {action:"image", url, collection, imageData, ...} -> replace image
 *
 * IMPORTANT: this script runs as a web app. getActiveSpreadsheet() returns
 * null there, so the spreadsheet is addressed by ID (SPREADSHEET_ID below).
 * https://developers.google.com/apps-script/guides/bound
 */

// Apps Script reloads globals on every invocation, so a top-level `const`
// declared in one call is not readable by the next — keep this lazy.
const SHEET_NAME = "Videos";
const IMAGE_FOLDER_NAME = "Asian Library Images";

/* =========================================================
   GET
   ========================================================= */

function doGet(e) {
  try {
    const sheet = getSheet();
    const collection = (e && e.parameter && e.parameter.collection) || "home";

    const rows = sheet.getDataRange().getValues().slice(1);

    const filtered = rows.filter(
      (row) => String(row[3]) === String(collection),
    );

    return json(filtered);
  } catch (error) {
    console.error(error);
    return json({ status: "error", message: error.toString() });
  }
}

/* =========================================================
   POST
   ========================================================= */

function doPost(e) {
  try {
    if (!e || !e.postData) {
      return json({ status: "error", message: "No POST data received" });
    }

    const data = JSON.parse(e.postData.contents);
    const sheet = getSheet();

    /* ---------- ADD VIDEO ---------- */
    if (!data.action) {
      let imageUrl = "";

      if (data.imageData && data.imageData.length > 0) {
        imageUrl = saveImage(data.imageData, data.imageName || "image.jpg");
      }

      sheet.appendRow([
        data.url || "",
        data.title || "Untitled",
        new Date(),
        data.collection || "home",
        imageUrl,
      ]);

      return json({ status: "added", image: imageUrl });
    }

    /* ---------- DELETE VIDEO ---------- */
    if (data.action === "delete") {
      const rows = sheet.getDataRange().getValues();
      const toDelete = [];

      // Collect matches first, then delete last-to-first so row numbers stay valid.
      for (let i = rows.length - 1; i > 0; i--) {
        if (
          String(rows[i][0]) === String(data.url) &&
          String(rows[i][3]) === String(data.collection)
        ) {
          toDelete.push(i);
        }
      }

      for (const i of toDelete) {
        const imageUrl = rows[i][4];
        if (imageUrl) deleteDriveImage(imageUrl);
        sheet.deleteRow(i + 1);
      }

      return json({ status: "deleted", removed: toDelete.length });
    }

    /* ---------- RENAME ---------- */
    if (data.action === "rename") {
      const rows = sheet.getDataRange().getValues();

      for (let i = 1; i < rows.length; i++) {
        if (
          String(rows[i][0]) === String(data.url) &&
          String(rows[i][3]) === String(data.collection)
        ) {
          sheet.getRange(i + 1, 2).setValue(data.title || "Untitled");
        }
      }

      return json({ status: "renamed" });
    }

    /* ---------- REPLACE IMAGE ---------- */
    if (data.action === "image") {
      const rows = sheet.getDataRange().getValues();

      for (let i = 1; i < rows.length; i++) {
        if (
          String(rows[i][0]) === String(data.url) &&
          String(rows[i][3]) === String(data.collection)
        ) {
          const oldImage = rows[i][4];
          if (oldImage) deleteDriveImage(oldImage);

          let newImageUrl = "";
          if (data.imageData && data.imageData.length > 0) {
            newImageUrl = saveImage(
              data.imageData,
              data.imageName || "image.jpg",
            );
          }

          sheet.getRange(i + 1, 5).setValue(newImageUrl);

          return json({ status: "image updated", image: newImageUrl });
        }
      }

      return json({ status: "video not found" });
    }

    return json({ status: "unknown action" });
  } catch (error) {
    console.error(error);
    return json({ status: "error", message: error.toString() });
  }
}

/* =========================================================
   GET / CREATE SHEET
   ========================================================= */

function getSpreadsheet() {
  // Read lazily, never at top level: script properties need authorization and
  // a throwing top-level statement would stop the whole project from loading.
  const id =
    PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");

  if (!id) {
    throw new Error(
      "SPREADSHEET_ID is not set. Add it under Project Settings > Script Properties.",
    );
  }
  return SpreadsheetApp.openById(id);
}

function getSheet() {
  const ss = getSpreadsheet();

  let sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(["URL", "Title", "Created", "Collection", "Image"]);
  }

  // Make sure the Image column exists.
  const lastColumn = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];

  if (!headers.includes("Image")) {
    sheet
      .getRange(1, lastColumn + 1)
      .setValue("Image")
      .setNumberFormat("@");
  }

  return sheet;
}

/* =========================================================
   SAVE IMAGE
   ========================================================= */

function saveImage(base64Data, fileName) {
  const folder = getImageFolder();

  // "data:image/jpeg;base64,/9j/4AAQ..."
  const parts = base64Data.split(",");
  if (parts.length < 2) {
    throw new Error("Invalid image data");
  }

  const match = parts[0].match(/data:(.*?);base64/);
  const mimeType = match ? match[1] : "image/jpeg";

  const blob = Utilities.newBlob(
    Utilities.base64Decode(parts[1]),
    mimeType,
    fileName,
  );

  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return "https://drive.google.com/thumbnail?id=" + file.getId() + "&sz=w1200";
}

/* =========================================================
   GET / CREATE IMAGE FOLDER
   ========================================================= */

function getImageFolder() {
  const folders = DriveApp.getFoldersByName(IMAGE_FOLDER_NAME);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(IMAGE_FOLDER_NAME);
}

/* =========================================================
   DELETE DRIVE IMAGE
   ========================================================= */

function deleteDriveImage(imageUrl) {
  if (!imageUrl) return;

  const match = String(imageUrl).match(/id=([^&]+)/);
  if (!match) return;

  try {
    DriveApp.getFileById(match[1]).setTrashed(true);
  } catch (error) {
    console.log("Could not delete Drive file: " + error);
  }
}

/* =========================================================
   JSON
   ========================================================= */

function json(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
