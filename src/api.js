// Central config + data access for the collection backend.
// Same Google Apps Script endpoint the original site used.

export const API_URL =
  "https://script.google.com/macros/s/AKfycbwFaVWJ951P00JWxU4Lyok20Q5Guw2E2W32LjXjUAr3oBPdqHj7PCtdW6SkAm3aGVKT/exec";

export const DELETE_PASSWORD = "00000";
export const PAGE_PASSWORD = "12345";

// LG page lock password. Stored as a SHA-256 hash so the plain value is not
// sitting in the bundle; checked in LinksPage. To change it, run
//   node scripts/hash-password.mjs <new password>
// and paste the printed hash here.
export const LG_PASSWORD_HASH =
  "ce8457d59078a699acb70416f88155a96a906b7b7aad43708402e3a3bcc8a4b4"; // sha256("1999")

// id must match the value stored in the sheet's "collection" column.
export const COLLECTIONS = [
  {
    id: "Asian",
    title: "Asian Collection",
    short: "Asian",
    emoji: "🌏",
    accent: "#6366f1",
  },
  {
    id: "Indian",
    title: "Indian Collection",
    short: "Indian",
    emoji: "🇮🇳",
    accent: "#f59e0b",
  },
  {
    id: "Jap",
    title: "Japanese Collection",
    short: "Japanese",
    emoji: "🗾",
    accent: "#ec4899",
  },
  {
    id: "Western",
    title: "Western Collection",
    short: "Western",
    emoji: "🌎",
    accent: "#22d3ee",
  },
  {
    id: "others",
    title: "Others Collection",
    short: "Others",
    emoji: "📦",
    accent: "#a3e635",
  },
  {
    id: "LG",
    title: "LG Collection",
    short: "LG",
    emoji: "🌐",
    accent: "#14b8a6",
    kind: "links",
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

// ---------------------------------------------------------
// URL helpers
// ---------------------------------------------------------

// Sites that wrap a player behind their own domain. The label is more useful
// than "example.com", so we name the known ones.
const SITE_LABELS = {
  youtu: "YouTube",
  xhamster: "xHamster",
  boyfriendtv: "BoyfriendTV",
  streamtape: "StreamTape",
  netfuck: "NetFuck",
  igay69: "iGay69",
};

// "xhamster46.desi" -> "xHamster". Falls back to the registrable-ish name,
// capitalised, so an unknown site still reads as a name and not a raw host.
export function siteLabel(url) {
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
  const key = Object.keys(SITE_LABELS).find((k) => host.includes(k));
  if (key) return SITE_LABELS[key];
  const name = host.split(".")[0];
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : host;
}

// A missing title is common (the add form allows it). Rather than print a wall
// of "Untitled", turn the URL's path into something readable:
//   /watch/my-cool-video_x86f/ -> "My cool video"
//   /rocket-01/               -> "Rocket 01"
// Returns "" when there is nothing usable, and the card shows its site label.
export function titleFromUrl(url) {
  let pathname = "";
  try {
    pathname = new URL(url).pathname;
  } catch {
    return "";
  }

  const segment = pathname
    .split("/")
    .filter(Boolean)
    // Skip segments that are clearly route words rather than titles.
    .filter((s) => !/^(watch|video|videos|v|embed|player|view|p)$/i.test(s))
    .pop();

  if (!segment) return "";

  const words = decodeURIComponent(segment)
    // Strip file extensions and, before splitting, any long hex/base64 id glued
    // to the end of the slug ("roomate-romance-x7f82a» -> "roomate-romance").
    .replace(/\.(html?|php|aspx?|mp4)$/i, "")
    .replace(/[_-][a-f0-9]{6,}$/i, "")
    .replace(/[_-]+/g, " ")
    // Drop any remaining id-looking fragments but keep short real words.
    .split(" ")
    .filter((w) => !/^[a-f0-9]{6,}$/i.test(w))
    .join(" ")
    .trim();

  // Reject pure noise like "srjap" or "x86f9a2": no spaces and no real word
  // shape, so the card falls back to the site name ("xHamster") instead.
  if (!words || /^\d+$/.test(words)) return "";
  if (!words.includes(" ") && words.replace(/\d+/g, "").length < 4) return "";

  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Real title if the sheet has one; otherwise a readable guess from the URL.
export function displayTitle(video) {
  const title = String(video.title || "").trim();
  if (title && title.toLowerCase() !== "untitled") return title;
  return titleFromUrl(video.url) || siteLabel(video.url) || "Untitled";
}

// The site name lives in exactly ONE place: the meta line under the title. It is
// never also drawn inside the placeholder art, which duplicated it on cards whose
// title falls back to the site name. Returns "" when the title already IS the
// site name, so a card never reads "BoyfriendTV" twice.
export function metaLabel(video) {
  const site = siteLabel(video.url);
  return site && site !== displayTitle(video) ? site : "";
}

// Pull the Drive file id out of any of the URL shapes the sheet has accumulated
// over time (lh3.googleusercontent.com/d/<id>, drive.google.com/thumbnail?id=<id>,
// drive.google.com/file/d/<id>, /uc?id=<id>). Returns "" for non-Drive images.
export function driveFileId(imageUrl) {
  const url = String(imageUrl || "");
  if (!/googleusercontent\.com|drive\.google\.com/i.test(url)) return "";
  const m = url.match(/\/d\/([\w-]{20,})/) || url.match(/[?&]id=([\w-]{20,})/);
  return m ? m[1] : "";
}

// The few URL forms a Drive image can be requested in, most reliable first.
// Stored rows mix these formats, and some forms fail for some files, so the
// card walks the list until one renders.
export function imageSources(imageUrl) {
  const url = String(imageUrl || "");
  if (!url) return [];
  const id = driveFileId(url);
  if (!id) return [url];
  return [
    `https://drive.google.com/thumbnail?id=${id}&sz=w640`,
    `https://lh3.googleusercontent.com/d/${id}=w640`,
    `https://drive.google.com/thumbnail?id=${id}&sz=w1200`,
  ];
}

// Third-party image hosts often reject a request that carries our page as the
// referrer, and Drive's thumbnail CDN does too. Sending no referrer makes the
// same URL that fails in the browser succeed.
export const IMAGE_REFERRER_POLICY = "no-referrer";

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

  return {
    url,
    title: payload.title,
    image: result.image || "",
  };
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
