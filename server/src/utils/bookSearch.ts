export const normalizeSearch = (value: string) => value.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

export const parseSearchAliases = (value: unknown): string[] => {
  const items = typeof value === "string" ? value.split(/[,\n]/) : value;
  if (!Array.isArray(items) || items.length > 30 || items.some(item => typeof item !== "string" || item.length > 200)) {
    throw new Error("Enter up to 30 search aliases, each at most 200 characters");
  }
  return [...new Set(items.map(normalizeSearch).filter(Boolean))];
};

export const escapeSearch = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const searchFields = ["title", "author", "searchAliases"];

// Rank the whole result set before pagination; legacy books may have no aliases.
export const searchRank = (query: string) => {
  const matches = (regex: string) => ({ $anyElementTrue: [{ $map: {
    input: { $concatArrays: [["$title", "$author"], { $ifNull: ["$searchAliases", []] }] },
    as: "term", in: { $regexMatch: { input: "$$term", regex, options: "i" } },
  } }] });
  const escaped = escapeSearch(query);
  return { $switch: { branches: [
    { case: matches(`^${escaped}$`), then: 0 },
    { case: matches(`^${escaped}`), then: 1 },
  ], default: 2 } };
};
