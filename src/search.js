import { normalizeText } from './text.js';

function bigrams(value) {
  const normalized = normalizeText(value).replace(/\s+/g, '');

  if (normalized.length <= 1) {
    return normalized ? [normalized] : [];
  }

  const result = [];
  for (let index = 0; index < normalized.length - 1; index += 1) {
    result.push(normalized.slice(index, index + 2));
  }

  return result;
}

function diceCoefficient(left, right) {
  const leftBigrams = bigrams(left);
  const rightBigrams = bigrams(right);

  if (!leftBigrams.length || !rightBigrams.length) {
    return 0;
  }

  const counts = new Map();
  for (const pair of leftBigrams) {
    counts.set(pair, (counts.get(pair) ?? 0) + 1);
  }

  let intersection = 0;
  for (const pair of rightBigrams) {
    const count = counts.get(pair) ?? 0;
    if (count > 0) {
      intersection += 1;
      counts.set(pair, count - 1);
    }
  }

  return (2 * intersection) / (leftBigrams.length + rightBigrams.length);
}

export function scoreName(query, name) {
  const normalizedQuery = normalizeText(query);
  const normalizedName = normalizeText(name);

  if (!normalizedQuery || !normalizedName) {
    return 0;
  }

  if (normalizedName === normalizedQuery) {
    return 100;
  }

  if (normalizedName.startsWith(normalizedQuery)) {
    return 92 - Math.min(normalizedName.length - normalizedQuery.length, 20) / 10;
  }

  if (normalizedName.includes(normalizedQuery)) {
    return 84 - Math.min(normalizedName.length - normalizedQuery.length, 20) / 10;
  }

  const queryTokens = normalizedQuery.split(' ').filter(Boolean);
  const matchedTokens = queryTokens.filter((token) => normalizedName.includes(token)).length;

  if (queryTokens.length > 1 && matchedTokens === queryTokens.length) {
    return 78;
  }

  if (matchedTokens > 0) {
    return 58 + (matchedTokens / queryTokens.length) * 10;
  }

  return diceCoefficient(normalizedQuery, normalizedName) * 70;
}

export function findMatches(query, names, limit = 7) {
  return names
    .map((name, index) => ({
      index,
      name,
      score: scoreName(query, name),
    }))
    .filter((match) => match.score >= 36)
    .sort((left, right) => right.score - left.score || left.name.localeCompare(right.name, 'ru'))
    .slice(0, limit);
}
