import sharp from "sharp";

export type ImageIdentity = {
  title: string;
  description: string;
  keywords: string[];
  creator: string;
  copyright: string;
};

const MAX_EDGE = 2048;
// Instagram and LinkedIn cap files at 8 MB (Facebook 10 MB). PNG is lossless, so it is used
// whenever it fits; only larger files fall back to a near-lossless JPEG.
const PNG_LIMIT_BYTES = 7.5 * 1024 * 1024;
const AI_SOURCE = "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia";
const MAX_KEYWORDS = 12;
// Instagram, Facebook and LinkedIn feeds all accept 4:5 up to 1.91:1. Some generator models ignore
// the requested ratio, so only images outside that range are trimmed, never forced to one shape.
const MIN_FEED_RATIO = 0.8;
const MAX_FEED_RATIO = 1.91;

function escapeXml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function stripEmoji(text: string) {
  return text.replace(/[\p{Extended_Pictographic}️‍]/gu, "").replace(/\s+/g, " ").trim();
}

function asciiOnly(text: string) {
  return text.replace(/[^\x20-\x7E]/g, "").trim();
}

export function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "image"
  );
}

export function buildImageIdentity(
  creatorName: string,
  post: { hook: string; body: string; hashtags: unknown }
): ImageIdentity {
  const title = stripEmoji(post.hook).slice(0, 90) || creatorName;
  const tags = Array.isArray(post.hashtags) ? post.hashtags.filter((t): t is string => typeof t === "string") : [];
  const keywords = [...new Set(tags.map((tag) => tag.replace(/^#/, "").trim()).filter(Boolean))].slice(0, MAX_KEYWORDS);
  return {
    title,
    description: stripEmoji(`${post.hook} ${post.body}`).slice(0, 200),
    keywords,
    creator: creatorName,
    copyright: `© ${new Date().getFullYear()} ${creatorName}`,
  };
}

// The AI-source flag is the standard IPTC value, kept on purpose: it replaces the vendor-specific
// credentials that re-encoding removes, so platforms can still label the image honestly.
function buildXmp(identity: ImageIdentity) {
  const alt = (text: string) => `<rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(text)}</rdf:li></rdf:Alt>`;
  const keywords = identity.keywords.map((keyword) => `<rdf:li>${escapeXml(keyword)}</rdf:li>`).join("");
  return `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/">
<dc:title>${alt(identity.title)}</dc:title>
<dc:description>${alt(identity.description)}</dc:description>
<dc:rights>${alt(identity.copyright)}</dc:rights>
<dc:creator><rdf:Seq><rdf:li>${escapeXml(identity.creator)}</rdf:li></rdf:Seq></dc:creator>
<dc:subject><rdf:Bag>${keywords}</rdf:Bag></dc:subject>
<xmp:CreatorTool>Pushpromo</xmp:CreatorTool>
<Iptc4xmpExt:DigitalSourceType>${AI_SOURCE}</Iptc4xmpExt:DigitalSourceType>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
}

// Re-encodes to platform spec and writes only our own metadata. Anything the generator embedded
// (prompts, tool names, vendor manifests) is dropped by the re-encode.
async function feedCropRegion(data: Buffer) {
  const { width = 0, height = 0, orientation = 1 } = await sharp(data).metadata();
  const [w, h] = orientation >= 5 ? [height, width] : [width, height];
  if (!w || !h) return null;
  const ratio = w / h;
  if (ratio >= MIN_FEED_RATIO && ratio <= MAX_FEED_RATIO) return null;
  const target = ratio < MIN_FEED_RATIO ? MIN_FEED_RATIO : MAX_FEED_RATIO;
  const cropW = ratio > target ? Math.round(h * target) : w;
  const cropH = ratio > target ? h : Math.round(w / target);
  return { left: Math.floor((w - cropW) / 2), top: Math.floor((h - cropH) / 2), width: cropW, height: cropH };
}

export async function formalizeImage(data: Buffer, identity: ImageIdentity) {
  const region = await feedCropRegion(data);
  const oriented = sharp(data).rotate();
  const base = (region ? oriented.extract(region) : oriented)
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });
  const exif = {
    IFD0: {
      ImageDescription: asciiOnly(identity.description),
      Artist: asciiOnly(identity.creator),
      Copyright: asciiOnly(identity.copyright),
    },
  };
  const xmp = buildXmp(identity);

  // Adaptive filtering matters: without it a photographic PNG can come out larger than the original.
  const png = await base
    .clone()
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .withExif(exif)
    .withXmp(xmp)
    .toBuffer();
  if (png.length <= PNG_LIMIT_BYTES) {
    return { data: png, extension: "png" as const, mimeType: "image/png" as const };
  }
  const jpeg = await base
    .clone()
    .jpeg({ quality: 98, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .withExif(exif)
    .withXmp(xmp)
    .toBuffer();
  return { data: jpeg, extension: "jpg" as const, mimeType: "image/jpeg" as const };
}
