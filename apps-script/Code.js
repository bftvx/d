const SHEET_NAME = "Videos";
const IMAGE_FOLDER_NAME = "Asian Library Images";


/* =========================================================
   GET
   ========================================================= */

function doGet(e) {

  const sheet = getSheet();

  const collection =
    e.parameter.collection || "home";

  const rows =
    sheet
      .getDataRange()
      .getValues()
      .slice(1);

  const filtered =
    rows.filter(row => {

      return String(row[3]) ===
             String(collection);

    });

  return json(filtered);
}


/* =========================================================
   POST
   ========================================================= */

function doPost(e) {

  try {

    if (!e || !e.postData) {

      return json({
        status: "error",
        message: "No POST data received"
      });

    }


    const data =
      JSON.parse(
        e.postData.contents
      );


    const sheet = getSheet();


    /* =====================================================
       ADD VIDEO
       ===================================================== */

    if (!data.action) {

      let imageUrl = "";


      /*
       * IMAGE IS OPTIONAL
       */

      if (
        data.imageData &&
        data.imageData.length > 0
      ) {

        imageUrl = saveImage(
          data.imageData,
          data.imageName || "image.jpg"
        );

      }


      /*
       * CREATE ROW
       */

      sheet.appendRow([

        data.url || "",

        data.title || "Untitled",

        new Date(),

        data.collection || "home",

        imageUrl

      ]);


      return json({

        status: "added",

        image: imageUrl

      });

    }


    /* =====================================================
       DELETE VIDEO
       ===================================================== */

    if (data.action === "delete") {

      const rows =
        sheet
          .getDataRange()
          .getValues();


      for (
        let i = rows.length - 1;
        i > 0;
        i--
      ) {

        if (

          String(rows[i][0]) ===
            String(data.url)

          &&

          String(rows[i][3]) ===
            String(data.collection)

        ) {

          /*
           * IMAGE
           */

          const imageUrl =
            rows[i][4];


          if (imageUrl) {

            try {

              deleteDriveImage(
                imageUrl
              );

            } catch (err) {

              console.log(
                "Image delete error: " +
                err
              );

            }

          }


          /*
           * ROW
           */

          sheet.deleteRow(
            i + 1
          );

        }

      }


      return json({
        status: "deleted"
      });

    }


    /* =====================================================
       RENAME
       ===================================================== */

    if (data.action === "rename") {

      const rows =
        sheet
          .getDataRange()
          .getValues();


      for (
        let i = 1;
        i < rows.length;
        i++
      ) {

        if (

          String(rows[i][0]) ===
            String(data.url)

          &&

          String(rows[i][3]) ===
            String(data.collection)

        ) {

          sheet
            .getRange(
              i + 1,
              2
            )
            .setValue(
              data.title ||
              "Untitled"
            );

        }

      }


      return json({
        status: "renamed"
      });

    }


    /* =====================================================
       REPLACE IMAGE
       ===================================================== */

    if (data.action === "image") {

      const rows =
        sheet
          .getDataRange()
          .getValues();


      for (
        let i = 1;
        i < rows.length;
        i++
      ) {

        if (

          String(rows[i][0]) ===
            String(data.url)

          &&

          String(rows[i][3]) ===
            String(data.collection)

        ) {

          /*
           * DELETE OLD IMAGE
           */

          const oldImage =
            rows[i][4];


          if (oldImage) {

            try {

              deleteDriveImage(
                oldImage
              );

            } catch (err) {

              console.log(
                err
              );

            }

          }


          /*
           * SAVE NEW IMAGE
           */

          let newImageUrl = "";


          if (
            data.imageData &&
            data.imageData.length > 0
          ) {

            newImageUrl =
              saveImage(
                data.imageData,
                data.imageName ||
                "image.jpg"
              );

          }


          /*
           * UPDATE IMAGE COLUMN
           */

          sheet
            .getRange(
              i + 1,
              5
            )
            .setValue(
              newImageUrl
            );


          return json({

            status:
              "image updated",

            image:
              newImageUrl

          });

        }

      }


      return json({
        status: "video not found"
      });

    }


    return json({
      status: "unknown action"
    });


  } catch (error) {

    console.error(
      error
    );


    return json({

      status: "error",

      message:
        error.toString()

    });

  }

}


/* =========================================================
   GET / CREATE SHEET
   ========================================================= */

function getSheet() {

  const ss =
    SpreadsheetApp.getActiveSpreadsheet();


  let sheet =
    ss.getSheetByName(
      SHEET_NAME
    );


  /*
   * CREATE SHEET
   */

  if (!sheet) {

    sheet =
      ss.insertSheet(
        SHEET_NAME
      );


    sheet.appendRow([

      "URL",

      "Title",

      "Created",

      "Collection",

      "Image"

    ]);

  }


  /*
   * MAKE SURE IMAGE COLUMN EXISTS
   */

  const lastColumn =
    sheet.getLastColumn();


  const headers =
    sheet
      .getRange(
        1,
        1,
        1,
        lastColumn
      )
      .getValues()[0];


  if (
    !headers.includes("Image")
  ) {

    sheet
      .getRange(
        1,
        lastColumn + 1
      )
      .setValue(
        "Image"
      );

  }


  return sheet;

}


/* =========================================================
   SAVE IMAGE
   ========================================================= */

function saveImage(
  base64Data,
  fileName
) {

  const folder =
    getImageFolder();


  /*
   * Example:
   *
   * data:image/jpeg;base64,/9j/4AAQ...
   */

  const parts =
    base64Data.split(",");


  if (
    parts.length < 2
  ) {

    throw new Error(
      "Invalid image data"
    );

  }


  /*
   * GET MIME TYPE
   */

  const match =
    parts[0].match(
      /data:(.*?);base64/
    );


  const mimeType =
    match
      ? match[1]
      : "image/jpeg";


  /*
   * DECODE
   */

  const bytes =
    Utilities.base64Decode(
      parts[1]
    );


  /*
   * CREATE BLOB
   */

  const blob =
    Utilities.newBlob(
      bytes,
      mimeType,
      fileName
    );


  /*
   * CREATE DRIVE FILE
   */

  const file =
    folder.createFile(
      blob
    );


  /*
   * PUBLIC LINK
   */

  file.setSharing(
    DriveApp.Access.ANYONE_WITH_LINK,
    DriveApp.Permission.VIEW
  );


  const fileId =
    file.getId();


  /*
   * THUMBNAIL URL
   */

  return (
    "https://drive.google.com/thumbnail?id=" +
    fileId +
    "&sz=w1200"
  );

}


/* =========================================================
   GET / CREATE IMAGE FOLDER
   ========================================================= */

function getImageFolder() {

  const folders =
    DriveApp.getFoldersByName(
      IMAGE_FOLDER_NAME
    );


  if (
    folders.hasNext()
  ) {

    return folders.next();

  }


  return DriveApp.createFolder(
    IMAGE_FOLDER_NAME
  );

}


/* =========================================================
   DELETE DRIVE IMAGE
   ========================================================= */

function deleteDriveImage(
  imageUrl
) {

  if (!imageUrl) {
    return;
  }


  const match =
    imageUrl.match(
      /id=([^&]+)/
    );


  if (!match) {
    return;
  }


  const fileId =
    match[1];


  try {

    const file =
      DriveApp.getFileById(
        fileId
      );


    file.setTrashed(
      true
    );

  } catch (error) {

    console.log(
      "Could not delete Drive file: " +
      error
    );

  }

}


/* =========================================================
   JSON
   ========================================================= */

function json(data) {

  return ContentService

    .createTextOutput(
      JSON.stringify(data)
    )

    .setMimeType(
      ContentService.MimeType.JSON
    );

}

