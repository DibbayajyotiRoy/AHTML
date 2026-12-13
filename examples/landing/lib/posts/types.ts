export type Block =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'stats'; items: { value: string; label: string }[] }
  | { type: 'table'; head: string[]; rows: string[][]; caption?: string }
  | { type: 'list'; items: string[] }
  | { type: 'callout'; text: string }
  | { type: 'code'; lang: string; code: string };
export type Post = {
  slug: string; title: string; date: string /* YYYY-MM-DD */; summary: string;
  readingMinutes: number; tags: string[];
  hero: { value: string; label: string };
  blocks: Block[];
  sources: { label: string; href: string }[];
};
