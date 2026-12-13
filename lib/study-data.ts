export type WordItem = {
  id: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaning: string;
  context: string;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  unit: string;
};

export const demoWords: WordItem[] = [
  {
    id: "allocate",
    word: "allocate",
    phonetic: "/ˈæləkeɪt/",
    partOfSpeech: "verb",
    meaning: "分配；分派",
    context: "The committee decided to allocate more funds to local libraries.",
    prompt: "结合上下文，allocate 在句中最接近什么意思？",
    choices: ["借出；归还", "分配；拨给", "隐藏；遮盖", "减少；削弱"],
    answerIndex: 1,
    explanation: "句子说委员会把更多资金给了当地的图书馆，因此 allocate 表示“分配、拨给”。",
    unit: "学习与工作",
  },
  {
    id: "resilient",
    word: "resilient",
    phonetic: "/rɪˈzɪliənt/",
    partOfSpeech: "adjective",
    meaning: "有韧性的；能迅速恢复的",
    context: "Despite several setbacks, the resilient team kept moving forward.",
    prompt: "resilient 最能描述这支团队的什么特点？",
    choices: ["恢复力强", "人数众多", "行动缓慢", "目标模糊"],
    answerIndex: 0,
    explanation: "团队遇到挫折后仍继续前进，说明它很有韧性，resilient 指“有韧性的、能恢复的”。",
    unit: "性格与能力",
  },
  {
    id: "glimpse",
    word: "glimpse",
    phonetic: "/ɡlɪmps/",
    partOfSpeech: "noun / verb",
    meaning: "一瞥；瞥见",
    context: "From the train window, we caught a glimpse of the sea.",
    prompt: "catch a glimpse of the sea 表示什么？",
    choices: ["听到海浪声", "短暂地看见海", "乘船驶向海边", "在海边停留"],
    answerIndex: 1,
    explanation: "glimpse 强调短暂、匆匆的一眼；catch a glimpse of 表示“瞥见”。",
    unit: "日常表达",
  },
  {
    id: "deliberate",
    word: "deliberate",
    phonetic: "/dɪˈlɪbərət/",
    partOfSpeech: "adjective / verb",
    meaning: "深思熟虑的；故意的",
    context: "She made a deliberate choice to leave her phone at home.",
    prompt: "这里的 deliberate choice 暗示她是怎样做出选择的？",
    choices: ["经过考虑，有意为之", "偶然发生，毫无准备", "被别人要求，不情愿", "很快决定，没有理由"],
    answerIndex: 0,
    explanation: "deliberate 作形容词时可表示“深思熟虑的、有意的”，与偶然相反。",
    unit: "思考与决定",
  },
  {
    id: "vivid",
    word: "vivid",
    phonetic: "/ˈvɪvɪd/",
    partOfSpeech: "adjective",
    meaning: "生动的；鲜明的",
    context: "Years later, he still had a vivid memory of that evening.",
    prompt: "vivid memory 最接近哪一种记忆？",
    choices: ["模糊而遥远的", "生动清晰的", "不愿提起的", "很快忘掉的"],
    answerIndex: 1,
    explanation: "vivid 描述画面、记忆或颜色鲜明而清晰，因此 vivid memory 是“生动清晰的记忆”。",
    unit: "感知与记忆",
  },
  {
    id: "retain",
    word: "retain",
    phonetic: "/rɪˈteɪn/",
    partOfSpeech: "verb",
    meaning: "保留；保持",
    context: "Short breaks can help students retain what they have learned.",
    prompt: "retain what they have learned 表示什么？",
    choices: ["保留已经学到的内容", "重新安排学习时间", "减少学习内容", "解释学习的原因"],
    answerIndex: 0,
    explanation: "retain 表示继续拥有或保存某物；这里指把学过的内容记住、保留下来。",
    unit: "学习与工作",
  },
  {
    id: "assess",
    word: "assess",
    phonetic: "/əˈses/",
    partOfSpeech: "verb",
    meaning: "评估；评价",
    context: "The teacher used a short quiz to assess each student's progress.",
    prompt: "老师用小测验想要做什么？",
    choices: ["评估每位学生的进展", "安排每位学生的座位", "减少课程的难度", "公布学生的排名"],
    answerIndex: 0,
    explanation: "assess 表示判断、衡量某事的情况；assess progress 就是“评估进展”。",
    unit: "学习与工作",
  },
  {
    id: "emerge",
    word: "emerge",
    phonetic: "/ɪˈmɜːrdʒ/",
    partOfSpeech: "verb",
    meaning: "出现；显现",
    context: "A clear pattern began to emerge after we reviewed the results.",
    prompt: "a clear pattern began to emerge 表示什么？",
    choices: ["规律开始显现", "结果被全部删除", "问题变得更复杂", "计划被提前结束"],
    answerIndex: 0,
    explanation: "emerge 常表示从不明显到逐渐出现；这里指清晰的规律开始显现。",
    unit: "思考与发现",
  },
];

export type Wordbook = {
  id: string;
  name: string;
  subtitle: string;
  wordIds: string[];
  category: string;
  tint: string;
  mark: string;
};

export const demoWordbooks: Wordbook[] = [
  { id: "daily", name: "日常核心", subtitle: "日常与工作 · 体验词表", wordIds: demoWords.map((word) => word.id), category: "基础", tint: "mint", mark: "A" },
  { id: "cet4", name: "大学英语四级", subtitle: "学习与工作 · 体验词表", wordIds: ["allocate", "retain", "assess", "glimpse"], category: "考试", tint: "sand", mark: "4" },
  { id: "cet6", name: "大学英语六级", subtitle: "思考与表达 · 体验词表", wordIds: ["resilient", "deliberate", "emerge", "vivid"], category: "考试", tint: "lavender", mark: "6" },
  { id: "graduate", name: "考研核心", subtitle: "学术表达 · 体验词表", wordIds: ["allocate", "deliberate", "assess", "emerge"], category: "考试", tint: "coral", mark: "研" },
  { id: "ielts", name: "雅思精选", subtitle: "描述与观点 · 体验词表", wordIds: ["resilient", "vivid", "retain", "glimpse"], category: "留学", tint: "blue", mark: "IELTS" },
  { id: "custom", name: "我的生词本", subtitle: "内容导入即将开放", wordIds: [], category: "自定义", tint: "ink", mark: "+" },
];

export function getBookWords(bookId: string) {
  const ids = demoWordbooks.find((book) => book.id === bookId)?.wordIds ?? [];
  return ids.flatMap((id) => demoWords.find((word) => word.id === id) ?? []);
}

export const formatCount = (value: number) => new Intl.NumberFormat("zh-CN").format(value);
