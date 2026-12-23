import type { KeywordResearchDataset } from "@/types/seo";

export const KEYWORD_RESEARCH_DATASETS: KeywordResearchDataset[] = [
  {
    seedKey: "seo website",
    displayKeyword: "SEO Website",
    country: "VN",
    language: "Tiếng Việt",
    searchEngine: "Google",
    overview: {
      searchVolume: 1800,
      difficulty: 64,
      cpc: 1.45,
      competition: "High",
      intent: "Informational",
      trend: [1200, 1350, 1480, 1600, 1520, 1740, 1800, 1890, 1760, 1810, 1850, 1800],
    },
    suggestions: [
      { id: "kr-1", keyword: "dịch vụ seo website tổng thể", searchVolume: 2400, difficulty: 68, cpc: 2.3, competition: "High", intent: "Transactional" },
      { id: "kr-2", keyword: "cách seo website lên top google", searchVolume: 3600, difficulty: 59, cpc: 0.95, competition: "Medium", intent: "Informational" },
      { id: "kr-3", keyword: "công cụ kiểm tra seo website", searchVolume: 1900, difficulty: 46, cpc: 1.1, competition: "Medium", intent: "Commercial" },
      { id: "kr-4", keyword: "tối ưu seo onpage chuẩn google", searchVolume: 1450, difficulty: 41, cpc: 0.72, competition: "Medium", intent: "Informational" },
      { id: "kr-5", keyword: "bảng giá seo website 2026", searchVolume: 880, difficulty: 52, cpc: 2.85, competition: "High", intent: "Transactional" },
      { id: "kr-6", keyword: "google search console là gì", searchVolume: 2900, difficulty: 33, cpc: 0.4, competition: "Low", intent: "Informational" },
      { id: "kr-7", keyword: "phần mềm check thứ hạng từ khóa", searchVolume: 1300, difficulty: 49, cpc: 1.65, competition: "Medium", intent: "Commercial" },
      { id: "kr-8", keyword: "đăng nhập google analytics", searchVolume: 4400, difficulty: 24, cpc: 0.2, competition: "Low", intent: "Navigational" },
    ],
    relatedKeywords: [
      "technical seo checklist",
      "core web vitals là gì",
      "kiểm tra broken link",
      "seo audit miễn phí",
      "lập chỉ mục google",
    ],
  },
  {
    seedKey: "minecraft server",
    displayKeyword: "Minecraft Server",
    country: "VN",
    language: "Tiếng Việt",
    searchEngine: "Google",
    overview: {
      searchVolume: 2400,
      difficulty: 48,
      cpc: 0.35,
      competition: "Medium",
      intent: "Navigational",
      trend: [2100, 2200, 2300, 2600, 2900, 3100, 2800, 2500, 2350, 2400, 2450, 2400],
    },
    suggestions: [
      { id: "kr-mc1", keyword: "minecraft server việt nam", searchVolume: 4900, difficulty: 44, cpc: 0.28, competition: "Medium", intent: "Navigational" },
      { id: "kr-mc2", keyword: "cách tạo server minecraft miễn phí", searchVolume: 3800, difficulty: 38, cpc: 0.42, competition: "Medium", intent: "Informational" },
      { id: "kr-mc3", keyword: "thuê vps làm server minecraft", searchVolume: 1100, difficulty: 51, cpc: 1.9, competition: "High", intent: "Transactional" },
      { id: "kr-mc4", keyword: "top server minecraft skyblock hay", searchVolume: 2100, difficulty: 40, cpc: 0.3, competition: "Low", intent: "Commercial" },
      { id: "kr-mc5", keyword: "plugin bảo vệ spawn minecraft", searchVolume: 720, difficulty: 29, cpc: 0.15, competition: "Low", intent: "Informational" },
      { id: "kr-mc6", keyword: "mua rank vip server minecraft", searchVolume: 590, difficulty: 31, cpc: 0.55, competition: "Medium", intent: "Transactional" },
    ],
    relatedKeywords: [
      "aternos server",
      "minecraft pe server",
      "survival server 1.21",
      "bungeecord setup",
      "bedrock crossplay",
    ],
  },
  {
    seedKey: "web development",
    displayKeyword: "Web Development",
    country: "VN",
    language: "Tiếng Anh / Việt",
    searchEngine: "Google",
    overview: {
      searchVolume: 3200,
      difficulty: 71,
      cpc: 1.85,
      competition: "High",
      intent: "Informational",
      trend: [2900, 3000, 3150, 3100, 3250, 3400, 3300, 3180, 3220, 3290, 3150, 3200],
    },
    suggestions: [
      { id: "kr-wd1", keyword: "lộ trình học web development 2026", searchVolume: 2700, difficulty: 47, cpc: 0.88, competition: "Medium", intent: "Informational" },
      { id: "kr-wd2", keyword: "dịch vụ thiết kế web chuẩn seo", searchVolume: 3100, difficulty: 74, cpc: 2.95, competition: "High", intent: "Transactional" },
      { id: "kr-wd3", keyword: "so sánh react và vue cho frontend", searchVolume: 1200, difficulty: 39, cpc: 0.45, competition: "Low", intent: "Commercial" },
      { id: "kr-wd4", keyword: "khóa học fullstack laravel react", searchVolume: 1650, difficulty: 53, cpc: 1.75, competition: "High", intent: "Transactional" },
      { id: "kr-wd5", keyword: "tailwind css documentation", searchVolume: 4200, difficulty: 22, cpc: 0.15, competition: "Low", intent: "Navigational" },
      { id: "kr-wd6", keyword: "cách tối ưu tốc độ tải trang web", searchVolume: 1850, difficulty: 45, cpc: 0.9, competition: "Medium", intent: "Informational" },
    ],
    relatedKeywords: [
      "frontend roadmap",
      "typescript best practices",
      "laravel rest api",
      "responsive web design",
      "lighthouse performance",
    ],
  },
  {
    seedKey: "phụ kiện ô tô",
    displayKeyword: "Phụ kiện ô tô",
    country: "VN",
    language: "Tiếng Việt",
    searchEngine: "Google",
    overview: {
      searchVolume: 6600,
      difficulty: 58,
      cpc: 1.25,
      competition: "High",
      intent: "Commercial",
      trend: [5400, 5800, 6100, 5900, 6300, 6500, 6700, 6400, 6600, 6800, 7100, 6600],
    },
    suggestions: [
      { id: "kr-auto1", keyword: "phụ kiện ô tô chính hãng tphcm", searchVolume: 2900, difficulty: 54, cpc: 1.65, competition: "High", intent: "Transactional" },
      { id: "kr-auto2", keyword: "top phụ kiện cần thiết cho xe mới", searchVolume: 3400, difficulty: 42, cpc: 0.78, competition: "Medium", intent: "Informational" },
      { id: "kr-auto3", keyword: "màn hình android ô tô loại nào tốt", searchVolume: 4100, difficulty: 51, cpc: 1.4, competition: "High", intent: "Commercial" },
      { id: "kr-auto4", keyword: "giá dán phim cách nhiệt 3m", searchVolume: 5100, difficulty: 62, cpc: 1.95, competition: "High", intent: "Transactional" },
      { id: "kr-auto5", keyword: "zkar auto showroom", searchVolume: 920, difficulty: 18, cpc: 0.3, competition: "Low", intent: "Navigational" },
    ],
    relatedKeywords: [
      "camera hành trình vietmap",
      "cảm biến áp suất lốp",
      "độ đèn bi gầm",
      "android box zkar",
      "thảm lót sàn ô tô",
    ],
  },
];

export function findMockKeywordDataset(seedQuery: string): KeywordResearchDataset | null {
  const normalized = seedQuery.trim().toLowerCase();
  if (!normalized) return null;

  const exact = KEYWORD_RESEARCH_DATASETS.find(
    (d) => d.seedKey === normalized || d.displayKeyword.toLowerCase() === normalized
  );
  if (exact) return exact;

  const partial = KEYWORD_RESEARCH_DATASETS.find(
    (d) =>
      d.seedKey.includes(normalized) ||
      normalized.includes(d.seedKey) ||
      d.suggestions.some((s) => s.keyword.toLowerCase().includes(normalized))
  );
  return partial || null;
}
