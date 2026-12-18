const extractContentImages = (html = "") => {
  if (!html || typeof html !== "string") return [];
  const urls = new Set();
  const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  let match;

  while ((match = imgRegex.exec(html)) !== null) {
    const src = match[1]?.trim();
    if (src && (src.startsWith("http://") || src.startsWith("https://"))) {
      urls.add(src);
    }
  }
  return Array.from(urls);
};

module.exports = { extractContentImages };