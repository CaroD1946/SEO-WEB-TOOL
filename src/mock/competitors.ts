import type { CompetitorProfile } from "@/types/seo";

export const INITIAL_COMPETITORS: CompetitorProfile[] = [
  {
    id: "comp-1",
    projectId: "proj-zkar",
    domain: "autoprogear.vn",
    name: "AutoPro Gear VN (Mock)",
    organicKeywords: 195,
    estimatedTraffic: 24800,
    keywordOverlapPct: 46,
    seoHealthScore: 81,
    avgPosition: 10.6,
    sharedKeywords: [
      { keyword: "phụ kiện ô tô chính hãng", volume: 4400, ourPosition: 3, competitorPosition: 5, url: "/phu-kien-o-to" },
      { keyword: "màn hình android ô tô giá rẻ", volume: 2900, ourPosition: 4, competitorPosition: 2, url: "/man-hinh-android" },
      { keyword: "camera hành trình 4k", volume: 3600, ourPosition: 9, competitorPosition: 6, url: "/camera-hanh-trinh" },
      { keyword: "dán phim cách nhiệt 3m", volume: 5100, ourPosition: 11, competitorPosition: 8, url: "/dan-phim-cach-nhiet" },
    ],
    keywordGap: [
      { keyword: "cách âm chống ồn xe hơi", volume: 3200, difficulty: 47, competitorPosition: 3, intent: "Commercial", opportunity: "High" },
      { keyword: "lắp đặt cửa hít ô tô", volume: 1850, difficulty: 39, competitorPosition: 4, intent: "Transactional", opportunity: "High" },
      { keyword: "bảo dưỡng gầm xe mùa mưa", volume: 2400, difficulty: 31, competitorPosition: 5, intent: "Informational", opportunity: "Medium" },
      { keyword: "camera 360 độ cho xe sedan", volume: 2950, difficulty: 52, competitorPosition: 6, intent: "Commercial", opportunity: "High" },
    ],
  },
  {
    id: "comp-2",
    projectId: "proj-zkar",
    domain: "carzone247.vn",
    name: "CarZone 247 (Mock)",
    organicKeywords: 142,
    estimatedTraffic: 15900,
    keywordOverlapPct: 38,
    seoHealthScore: 74,
    avgPosition: 13.1,
    sharedKeywords: [
      { keyword: "phụ kiện ô tô chính hãng", volume: 4400, ourPosition: 3, competitorPosition: 9, url: "/phu-kien-o-to" },
      { keyword: "cảm biến áp suất lốp van trong", volume: 1600, ourPosition: 2, competitorPosition: 7, url: "/cam-bien-ap-suat-lop" },
      { keyword: "thảm lót sàn 6d ô tô", volume: 2100, ourPosition: 18, competitorPosition: 10, url: "/tham-lot-san" },
    ],
    keywordGap: [
      { keyword: "nẹp bước chân ô tô inox", volume: 1400, difficulty: 28, competitorPosition: 4, intent: "Transactional", opportunity: "Medium" },
      { keyword: "bọc ghế da nappa ô tô", volume: 3900, difficulty: 56, competitorPosition: 5, intent: "Commercial", opportunity: "High" },
    ],
  },
  {
    id: "comp-3",
    projectId: "proj-mc",
    domain: "mcvietnam-hub.net",
    name: "MC Vietnam Hub (Mock)",
    organicKeywords: 160,
    estimatedTraffic: 31200,
    keywordOverlapPct: 54,
    seoHealthScore: 79,
    avgPosition: 9.8,
    sharedKeywords: [
      { keyword: "Minecraft Server", volume: 2400, ourPosition: 3, competitorPosition: 4, url: "/minecraft-server" },
      { keyword: "cách cài mod minecraft 1.21", volume: 5400, ourPosition: 4, competitorPosition: 2, url: "/guides/cai-mod-1-21" },
    ],
    keywordGap: [
      { keyword: "resource pack minecraft đẹp", volume: 4200, difficulty: 37, competitorPosition: 2, intent: "Commercial", opportunity: "High" },
      { keyword: "seed minecraft sinh tồn 1.21", volume: 6100, difficulty: 34, competitorPosition: 3, intent: "Informational", opportunity: "High" },
    ],
  },
  {
    id: "comp-4",
    projectId: "proj-dev",
    domain: "devmaster.vn",
    name: "DevMaster VN (Mock)",
    organicKeywords: 118,
    estimatedTraffic: 19400,
    keywordOverlapPct: 41,
    seoHealthScore: 86,
    avgPosition: 8.5,
    sharedKeywords: [
      { keyword: "Web Development", volume: 3200, ourPosition: 5, competitorPosition: 3, url: "/web-development" },
      { keyword: "SEO Website", volume: 1800, ourPosition: 4, competitorPosition: 8, url: "/seo" },
    ],
    keywordGap: [
      { keyword: "docker cho người mới bắt đầu", volume: 2800, difficulty: 43, competitorPosition: 2, intent: "Informational", opportunity: "High" },
    ],
  },
];

export function createMockCompetitor(projectId: string, domain: string): CompetitorProfile {
  const clean = domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
  const hash = Array.from(clean).reduce((acc, c) => acc + c.charCodeAt(0), 0);

  return {
    id: `comp-${Date.now()}`,
    projectId,
    domain: clean,
    name: `${clean} (Mô phỏng)`,
    organicKeywords: (hash % 120) + 85,
    estimatedTraffic: ((hash % 20) + 8) * 1100,
    keywordOverlapPct: (hash % 35) + 25,
    seoHealthScore: (hash % 24) + 70,
    avgPosition: Number(((hash % 8) + 6.4).toFixed(1)),
    sharedKeywords: [
      { keyword: "SEO Website", volume: 1800, ourPosition: 8, competitorPosition: (hash % 12) + 3, url: "/seo" },
      { keyword: "Web Development", volume: 3200, ourPosition: 7, competitorPosition: (hash % 10) + 4, url: "/web-development" },
    ],
    keywordGap: [
      { keyword: `từ khóa gợi ý cho ${clean}`, volume: 1500, difficulty: 42, competitorPosition: 4, intent: "Commercial", opportunity: "High" },
      { keyword: `hướng dẫn tối ưu ${clean}`, volume: 980, difficulty: 33, competitorPosition: 6, intent: "Informational", opportunity: "Medium" },
    ],
  };
}
