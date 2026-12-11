// Central config + data access for the collection backend.
// Same Google Apps Script endpoint the original site used.

export const API_URL =
  "https://script.google.com/macros/s/AKfycbwFaVWJ951P00JWxU4Lyok20Q5Guw2E2W32LjXjUAr3oBPdqHj7PCtdW6SkAm3aGVKT/exec";

export const DELETE_PASSWORD = "00000";
export const PAGE_PASSWORD = "12345";

// id must match the value stored in the sheet's "collection" column.
export const COLLECTIONS = [
  {
    id: "Asian",
    title: "Asian Collection",
    short: "Asian",
    emoji: "🌏",
    accent: "#6366f1",
    locked: true,
  },
  {
    id: "Indian",
    title: "Indian Collection",
    short: "Indian",
    emoji: "🇮🇳",
    accent: "#f59e0b",
    locked: false,
  },
  {
    id: "Jap",
    title: "Japanese Collection",
    short: "Japanese",
    emoji: "🗾",
    accent: "#ec4899",
    locked: false,
  },
  {
    id: "Western",
    title: "Western Collection",
    short: "Western",
    emoji: "🌎",
    accent: "#22d3ee",
    locked: false,
  },
  {
    id: "others",
    title: "Others Collection",
    short: "Others",
    emoji: "📦",
    accent: "#a3e635",
    locked: false,
  },
];

// A sheet row is only kept if it actually belongs to this collection, so a
// backend that ignores the filter can never leak another collection's videos.
function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

export function getCollection(id) {
  const wanted = normalize(id);
  const found = COLLECTIONS.find(
    (c) =>
      normalize(c.id) === wanted ||
      normalize(c.short) === wanted ||
      normalize(c.title) === wanted,
  );
  return found || COLLECTIONS[0];
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
}

// Returns array of { url, title, image }
export async function fetchVideos(collection, { signal } = {}) {
  const res = await fetch(
    `${API_URL}?collection=${encodeURIComponent(collection)}`,
    { signal },
  );
  const data = await res.json();

  // Sheet columns: 0 = URL, 1 = Title, 2 = Created, 3 = Collection, 4 = Image
  const rows = data
    .filter(
      (row) =>
        !row[3] ||
        normalize(row[3]) === normalize(collection) ||
        getCollection(row[3]).id === collection,
    )
    .map((row) => ({
      url: row[0] || "",
      title: row[1] || "Untitled",
      image: row[4] || "",
    }))
    .filter((v) => v.url);

  return rows.reverse(); // newest first, same as original
}

export async function addVideo({ url, title, collection, imageFile }) {
  const payload = {
    url,
    title: title || "Untitled",
    collection,
  };

  if (imageFile) {
    payload.imageData = await fileToBase64(imageFile);
    payload.imageName = imageFile.name;
  }

  const res = await fetch(API_URL, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const result = await res.json();

  if (result.status !== "added") {
    throw new Error(result.message || "Could not add video");
  }
  return result;
}

export async function deleteVideo({ url, collection }) {
  await fetch(API_URL, {
    method: "POST",
    body: JSON.stringify({ action: "delete", url, collection }),
  });
}

export async function renameTitle({ url, title, collection }) {
  await fetch(API_URL, {
    method: "POST",
    body: JSON.stringify({ action: "rename", url, title, collection }),
  });
}
