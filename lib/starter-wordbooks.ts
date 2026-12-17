export const starterWordbooks = [
  { slug: "daily-life", file: "daily-life-50.csv", topics: "居家、备餐与出行", title: "日常生活", name: "日常生活 50 词（原创测试）" },
  { slug: "study-campus", file: "study-campus-50.csv", topics: "课程、交流与写作", title: "学习与校园", name: "学习与校园 50 词（原创测试）" },
  { slug: "workplace", file: "workplace-50.csv", topics: "排班、会议、邮件与协作", title: "职场沟通", name: "职场沟通 50 词（原创测试）" },
] as const;

export const openWordbooks = [
  { slug: "travel", file: "travel-50.csv", topics: "登机、住宿与换乘", title: "旅行与住宿", name: "旅行与住宿 50 词" },
  { slug: "nature", file: "nature-50.csv", topics: "天气、植物与动物", title: "自然与天气", name: "自然与天气 50 词" },
  { slug: "people", file: "people-50.csv", topics: "感受、性格与相处", title: "情绪与人际", name: "情绪与人际 50 词" },
  { slug: "science", file: "science-50.csv", topics: "论文、实验与图表", title: "科研与阅读", name: "科研与阅读 50 词" },
  { slug: "cet4", file: "cet4-50.csv", topics: "校园、社会与阅读", title: "四级高频", name: "四级高频 50 词" },
  { slug: "cet6", file: "cet6-50.csv", topics: "经济、制度与论证", title: "六级进阶", name: "六级进阶 50 词" },
  { slug: "kaoyan", file: "kaoyan-50.csv", topics: "思辨、文化与学术", title: "考研英语", name: "考研英语 50 词" },
  { slug: "ielts", file: "ielts-50.csv", topics: "留学、趋势与写作", title: "雅思学术", name: "雅思学术 50 词" },
] as const;

export const allStarterWordbooks = [...starterWordbooks, ...openWordbooks];
export const openBookSource = "词舟选编 · Open English Wordnet 2026（CC BY 4.0）· 部分补充例句来自 Tatoeba（CC0）";
