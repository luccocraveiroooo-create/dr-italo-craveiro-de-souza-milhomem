/**
 * Catálogo Oficial — Dr. Italo Craveiro de Souza Milhomem
 * Farmacêutico Clínico | CRF-TO 4106 | RQE: 24872-09
 * Suplementação Injetável — Protocolos Personalizados
 */

window.ICSM_CLINIC_INFO = {
  doctorName: "Dr. Italo Craveiro de Souza Milhomem",
  shortName: "Italo Craveiro de Souza Milhomem",
  monogram: "ICSM",
  title: "Farmacêutico Clínico",
  crf: "CRF-TO 4106",
  rqe: "RQE: 24872-09",
  whatsappDisplay: "(63) 99104-3974",
  whatsappNumber: "5563991043974",
  instagramHandle: "@italo_craveirofarma",
  instagramUrl: "https://instagram.com/italo_craveirofarma",
  tagline: "Ciência, Saúde e Resultados Reais",
  slogan: "Cuide do seu corpo de dentro pra fora. Com ciência, segurança e resultados reais.",
  defaultPin: "Pipa4080@"
};

window.ICSM_GOALS = {
  energia: {
    label: "⚡ Mais Energia",
    desc: "Protocolos indicados para combater cansaço, fadiga e elevar disposição física e mental",
    productIds: [
      "vitamina-b12",
      "complexo-b",
      "nadh",
      "coenzima-q10",
      "trio-metilador",
      "fatores-mitocondriais",
      "ferrupurum",
      "bcaa",
      "pool-aminoacidos",
      "pool-minerais",
      "acido-alfa-lipoico",
      "vitamina-c"
    ]
  },
  imunidade: {
    label: "🛡️ Imunidade Forte",
    desc: "Protocolos focados no fortalecimento das defesas naturais e proteção celular",
    productIds: [
      "vitamina-c",
      "adek-100000",
      "adek-600000",
      "vitamina-d3",
      "vitamina-k2-d3",
      "selenio",
      "sulfato-zinco",
      "pool-minerais",
      "complexo-b",
      "vitamina-b9",
      "ferrupurum",
      "bcaa"
    ]
  },
  bemestar: {
    label: "💛 Saúde & Bem-Estar",
    desc: "Protocolos para equilíbrio geral, relaxamento muscular, pele, cabelos, ossos e ação anti-inflamatória",
    productIds: [
      "sulfato-magnesio",
      "colageno-10",
      "curcumina",
      "vitamina-b7-biotina",
      "pill-food-plus",
      "vitamina-k2",
      "vitamina-k2-d3",
      "vitamina-d3",
      "acido-alfa-lipoico",
      "coenzima-q10",
      "selenio"
    ]
  },
  resultados: {
    label: "📈 Resultados Reais",
    desc: "Protocolos de alta procura para emagrecimento, performance muscular, estética avançada e longevidade",
    productIds: [
      "booster-morosil",
      "morosil",
      "bcaa",
      "pool-aminoacidos",
      "pill-food-plus",
      "colageno-10",
      "nadh",
      "trio-metilador",
      "vitamina-k2-d3",
      "adek-600000",
      "coenzima-q10",
      "vitamina-b12"
    ]
  }
};

window.ICSM_CATEGORIES = [
  { id: "todos", label: "Todos os Protocolos" },
  { id: "vitaminas", label: "Vitaminas" },
  { id: "minerais", label: "Minerais & Ferro" },
  { id: "aminoacidos", label: "Aminoácidos & Performance" },
  { id: "emagrecimento", label: "Emagrecimento & Metabolismo" },
  { id: "antioxidantes", label: "Antioxidantes & Celular" },
  { id: "estetica", label: "Pele, Cabelos & Articulações" }
];

window.ICSM_INITIAL_PRODUCTS = [
  {
    id: "adek-100000",
    sku: "ICSM-001",
    name: "Vitamina ADEK",
    concentration: "100.000 UI",
    category: "vitaminas",
    tagline: "Imunidade, proteção e equilíbrio para o seu organismo",
    highlights: ["Imunidade Mais Forte", "Pele Mais Saudável", "Visão Protegida", "Ossos Mais Fortes", "Saúde Vascular"],
    benefits: [
      { title: "Regula o sistema imunológico", desc: "Fortalece as defesas naturais do organismo." },
      { title: "Suporte para a saúde da pele", desc: "Contribui para uma pele mais saudável e protegida." },
      { title: "Auxilia a saúde dos olhos", desc: "Importante para a visão e prevenção de alterações oculares." },
      { title: "Contribui para a coagulação sanguínea", desc: "A vitamina K é essencial para a saúde vascular." },
      { title: "Melhora a absorção de cálcio", desc: "Ajuda na saúde óssea e na prevenção da osteoporose." }
    ],
    image: "assets/img/adek.jpg",
    stock: 14,
    minStock: 5,
    batch: "LT-2026A01",
    expiry: "2027-08-30",
    batches: [
      { id: "bat_lt_2026a01", code: "LT-2026A01", expiry: "2027-08-30", qty: 14 }
    ],
    costPrice: 48.0,
    salePrice: 160.0,
    visible: true,
    featured: true
  },
  {
    id: "adek-600000",
    sku: "ICSM-002",
    name: "Vitamina ADEK Alta Dose",
    concentration: "600.000 UI",
    category: "vitaminas",
    tagline: "Reposição intensiva de vitaminas lipossolúveis A, D, E e K",
    highlights: ["Alta Concentração", "Imunidade Reforçada", "Ossos Mais Fortes", "Saúde Vascular", "Proteção Ocular"],
    benefits: [
      { title: "Reposição de alta potência", desc: "Concentração de 600.000 UI para protocolos intensivos sob avaliação clínica." },
      { title: "Regula o sistema imunológico", desc: "Fortalece de forma duradoura as defesas do organismo." },
      { title: "Melhora a absorção de cálcio", desc: "Suporte completo à mineralização e resistência óssea." },
      { title: "Contribui para a coagulação e saúde vascular", desc: "Atuação sinérgica das vitaminas D e K." },
      { title: "Suporte à pele e visão", desc: "Ação antioxidante e protetora das vitaminas A e E." }
    ],
    image: "assets/img/adek.jpg",
    stock: 9,
    minStock: 4,
    batch: "LT-2026A02",
    expiry: "2027-07-15",
    batches: [
      { id: "bat_lt_2026a02", code: "LT-2026A02", expiry: "2027-07-15", qty: 9 }
    ],
    costPrice: 75.0,
    salePrice: 240.0,
    visible: true,
    featured: false
  },
  {
    id: "acido-alfa-lipoico",
    sku: "ICSM-003",
    name: "Ácido Alfa-Lipóico",
    concentration: "Injetável",
    category: "antioxidantes",
    tagline: "Saúde celular em alto nível e ação antioxidante potente",
    highlights: ["Mais Energia", "Imunidade Forte", "Bem-Estar Diário", "Controle Glicêmico", "Saúde Hepática"],
    benefits: [
      { title: "Poderoso antioxidante", desc: "Combate os radicais livres e protege as células contra o estresse oxidativo." },
      { title: "Ajuda na regeneração celular", desc: "Contribui para o envelhecimento saudável e vitalidade." },
      { title: "Auxilia no controle glicêmico", desc: "Melhora a sensibilidade à insulina e o metabolismo da glicose." },
      { title: "Melhora a saúde nervosa", desc: "Auxilia na função cognitiva e na prevenção de neuropatias." },
      { title: "Contribui para a saúde hepática", desc: "Favorece a desintoxicação e o equilíbrio metabólico do fígado." }
    ],
    image: "assets/img/acido-alfa-lipoico.jpg",
    stock: 12,
    minStock: 5,
    batch: "LT-2026B03",
    expiry: "2027-06-20",
    batches: [
      { id: "bat_lt_2026b03", code: "LT-2026B03", expiry: "2027-06-20", qty: 12 }
    ],
    costPrice: 52.0,
    salePrice: 180.0,
    visible: true,
    featured: true
  },
  {
    id: "booster-morosil",
    sku: "ICSM-004",
    name: "Booster Morosil",
    concentration: "Injetável",
    category: "emagrecimento",
    tagline: "Emagrecimento com ciência, queima de gordura e mais saúde",
    highlights: ["Queima de Gordura", "Menos Medidas", "Saúde Cardiovascular", "Mais Disposição", "Bem-Estar Geral"],
    benefits: [
      { title: "Acelera a queima de gordura", desc: "Estimula o metabolismo energético de forma natural e eficaz." },
      { title: "Combate o acúmulo de gordura", desc: "Auxilia diretamente na redução da gordura abdominal." },
      { title: "Reduz o colesterol", desc: "Contribui para um perfil lipídico mais saudável." },
      { title: "Melhora a composição corporal", desc: "Favorece a redução da circunferência abdominal." },
      { title: "Aumenta a disposição", desc: "Mais energia e vitalidade para a rotina diária." }
    ],
    image: "assets/img/booster-morosil.jpg",
    stock: 16,
    minStock: 6,
    batch: "LT-2026C04",
    expiry: "2027-09-10",
    batches: [
      { id: "bat_lt_2026c04", code: "LT-2026C04", expiry: "2027-09-10", qty: 16 }
    ],
    costPrice: 64.0,
    salePrice: 210.0,
    visible: true,
    featured: true
  },
  {
    id: "bcaa",
    sku: "ICSM-005",
    name: "BCAA",
    concentration: "Leucina • Isoleucina • Valina",
    category: "aminoacidos",
    tagline: "Aminoácidos essenciais para mais energia, recuperação e desempenho",
    highlights: ["Recuperação Muscular", "Mais Energia", "Desempenho Superior", "Fortalece Imunidade", "Preserva Massa Magra"],
    benefits: [
      { title: "Favorece a recuperação muscular", desc: "Auxilia na redução da fadiga e do catabolismo pós-treino." },
      { title: "Aumenta a energia e o desempenho", desc: "Mais disposição para o dia a dia e treinos intensos." },
      { title: "Preserva a massa magra", desc: "Ajuda na manutenção e integridade da musculatura." },
      { title: "Contribui para o sistema imunológico", desc: "Suporte nutricional essencial para o organismo." },
      { title: "Auxilia na recuperação global", desc: "Reduz o tempo de recuperação após esforços físicos intensos." }
    ],
    image: "assets/img/bcaa.jpg",
    stock: 18,
    minStock: 5,
    batch: "LT-2026D05",
    expiry: "2027-10-01",
    batches: [
      { id: "bat_lt_2026d05", code: "LT-2026D05", expiry: "2027-10-01", qty: 18 }
    ],
    costPrice: 45.0,
    salePrice: 150.0,
    visible: true,
    featured: false
  },
  {
    id: "coenzima-q10",
    sku: "ICSM-006",
    name: "Coenzima Q10",
    concentration: "Injetável",
    category: "antioxidantes",
    tagline: "Mais energia, saúde cardiovascular e longevidade para o seu corpo",
    highlights: ["Coração Mais Forte", "Mais Energia", "Foco e Concentração", "Ação Antioxidante"],
    benefits: [
      { title: "Melhora a função cardiovascular", desc: "Contribui para um coração mais saudável e resistente." },
      { title: "Estimula a produção de energia", desc: "Auxilia no metabolismo celular e na disposição física." },
      { title: "Age como um antioxidante", desc: "Ajuda a combater os radicais livres e o estresse oxidativo." },
      { title: "Melhora a função cerebral", desc: "Favorece a memória, o foco e a concentração." }
    ],
    image: "assets/img/coenzima-q10.jpg",
    stock: 11,
    minStock: 4,
    batch: "LT-2026E06",
    expiry: "2027-05-18",
    batches: [
      { id: "bat_lt_2026e06", code: "LT-2026E06", expiry: "2027-05-18", qty: 11 }
    ],
    costPrice: 68.0,
    salePrice: 220.0,
    visible: true,
    featured: true
  },
  {
    id: "curcumina",
    sku: "ICSM-007",
    name: "Curcumina (Cúrcuma)",
    concentration: "Injetável",
    category: "antioxidantes",
    tagline: "Ação anti-inflamatória e antioxidante potente",
    highlights: ["Ação Anti-inflamatória", "Saúde Hepática", "Melhora a Digestão", "Ação Antioxidante", "Mobilidade e Bem-Estar"],
    benefits: [
      { title: "Reduz inflamações", desc: "Auxilia no controle de processos inflamatórios do organismo." },
      { title: "Aprimora a função hepática", desc: "Contribui para a desintoxicação e saúde do fígado." },
      { title: "Melhora a digestão", desc: "Estimula a produção natural de enzimas digestivas." },
      { title: "Propriedades antioxidantes", desc: "Combate os radicais livres e protege as células." },
      { title: "Alivia dores articulares", desc: "Auxilia na mobilidade articular e na qualidade de vida." }
    ],
    image: "assets/img/curcumina.jpg",
    stock: 10,
    minStock: 4,
    batch: "LT-2026F07",
    expiry: "2027-06-30",
    batches: [
      { id: "bat_lt_2026f07", code: "LT-2026F07", expiry: "2027-06-30", qty: 10 }
    ],
    costPrice: 55.0,
    salePrice: 185.0,
    visible: true,
    featured: false
  },
  {
    id: "colageno-10",
    sku: "ICSM-008",
    name: "Colágeno",
    concentration: "10% Injetável",
    category: "estetica",
    tagline: "Mais firmeza, elasticidade, articulações fortes e qualidade de vida",
    highlights: ["Mais Mobilidade", "Articulações Mais Fortes", "Pele Mais Jovem", "Cabelos e Unhas Fortes", "Saúde e Bem-Estar"],
    benefits: [
      { title: "Fortalece articulações e reduz dores", desc: "Auxilia na regeneração da cartilagem e na mobilidade." },
      { title: "Melhora a elasticidade e firmeza da pele", desc: "Contribui para uma pele mais jovem, hidratada e saudável." },
      { title: "Estimula cabelos e unhas mais fortes", desc: "Auxilia no crescimento e na resistência estrutural." },
      { title: "Contribui para a saúde óssea", desc: "Importante para a manutenção da densidade e resistência dos ossos." },
      { title: "Ação regenerativa e anti-idade", desc: "Estimula a produção natural de colágeno no organismo." }
    ],
    image: "assets/img/colageno.jpg",
    stock: 13,
    minStock: 5,
    batch: "LT-2026G08",
    expiry: "2027-08-12",
    batches: [
      { id: "bat_lt_2026g08", code: "LT-2026G08", expiry: "2027-08-12", qty: 13 }
    ],
    costPrice: 58.0,
    salePrice: 190.0,
    visible: true,
    featured: false
  },
  {
    id: "complexo-b",
    sku: "ICSM-009",
    name: "Complexo B",
    concentration: "B1 • B2 • B3 • B5 • B6 • B7 • B9 • B12",
    category: "vitaminas",
    tagline: "Mais energia, disposição e saúde em todas as fases da vida",
    highlights: ["Mais Energia", "Foco e Concentração", "Imunidade Fortalecida", "Recuperação Física e Mental", "Mais Bem-Estar"],
    benefits: [
      { title: "Aumenta a energia e a disposição", desc: "Auxilia no metabolismo de carboidratos, proteínas e gorduras." },
      { title: "Melhora a função cognitiva", desc: "Contribui para memória, concentração e clareza mental." },
      { title: "Saúde do sistema nervoso", desc: "Ajuda na prevenção de neuropatias e na manutenção neurológica." },
      { title: "Fortalece o sistema imunológico", desc: "Suporte fundamental para a defesa do organismo." },
      { title: "Combate o cansaço físico e mental", desc: "Auxilia na recuperação, reduz a fadiga e melhora o bem-estar geral." }
    ],
    image: "assets/img/complexo-b.jpg",
    stock: 22,
    minStock: 6,
    batch: "LT-2026H09",
    expiry: "2027-11-20",
    batches: [
      { id: "bat_lt_2026h09", code: "LT-2026H09", expiry: "2027-11-20", qty: 22 }
    ],
    costPrice: 36.0,
    salePrice: 130.0,
    visible: true,
    featured: false
  },
  {
    id: "fatores-mitocondriais",
    sku: "ICSM-010",
    name: "Fatores Mitocondriais",
    concentration: "Protocolo Injetável",
    category: "antioxidantes",
    tagline: "Otimização da produção de energia celular e vitalidade metabólica",
    highlights: ["Energia Celular", "Vitalidade", "Performance Mental", "Combate à Fadiga", "Longevidade"],
    benefits: [
      { title: "Potencializa a função mitocondrial", desc: "Estimula a geração eficiente de energia (ATP) nas células." },
      { title: "Combate o cansaço crônico", desc: "Indicado para fadiga persistente e baixa disposição física." },
      { title: "Proteção antioxidante celular", desc: "Protege as mitocôndrias contra o estresse oxidativo." },
      { title: "Melhora do rendimento físico e cognitivo", desc: "Mais vigor muscular, foco e recuperação diária." }
    ],
    image: "assets/img/capa-suplementacao.jpg",
    stock: 7,
    minStock: 4,
    batch: "LT-2026I10",
    expiry: "2027-04-25",
    batches: [
      { id: "bat_lt_2026i10", code: "LT-2026I10", expiry: "2027-04-25", qty: 7 }
    ],
    costPrice: 72.0,
    salePrice: 230.0,
    visible: true,
    featured: false
  },
  {
    id: "morosil",
    sku: "ICSM-011",
    name: "Morosil",
    concentration: "Injetável",
    category: "emagrecimento",
    tagline: "Aliado no controle do peso e na composição corporal",
    highlights: ["Composição Corporal", "Controle de Peso", "Mais Saciedade", "Saúde e Bem-Estar"],
    benefits: [
      { title: "Auxilia na redução da gordura corporal", desc: "Contribui para um corpo mais definido e saudável." },
      { title: "Promove a perda de peso", desc: "Auxilia no emagrecimento de forma segura e eficaz." },
      { title: "Melhora a composição corporal", desc: "Favorece a redução da gordura e o equilíbrio da massa magra." },
      { title: "Aumenta a sensação de saciedade", desc: "Ajuda no controle do apetite e na adesão ao plano alimentar." },
      { title: "Apoia a saúde geral", desc: "Contribui para mais energia, disposição e bem-estar." }
    ],
    image: "assets/img/morosil.jpg",
    stock: 15,
    minStock: 5,
    batch: "LT-2026J11",
    expiry: "2027-09-05",
    batches: [
      { id: "bat_lt_2026j11", code: "LT-2026J11", expiry: "2027-09-05", qty: 15 }
    ],
    costPrice: 54.0,
    salePrice: 175.0,
    visible: true,
    featured: false
  },
  {
    id: "nadh",
    sku: "ICSM-012",
    name: "NADH",
    concentration: "Nicotinamida Adenina Dinucleotídeo",
    category: "antioxidantes",
    tagline: "Energia celular, foco e vitalidade em um novo nível",
    highlights: ["Mais Energia", "Foco e Concentração", "Ação Antioxidante", "Disposição Diária", "Desempenho Físico e Mental"],
    benefits: [
      { title: "Aumenta a energia celular", desc: "Atua diretamente na produção de ATP, reduzindo o cansaço e a fadiga." },
      { title: "Melhora a função cognitiva", desc: "Auxilia na memória, foco e concentração mental." },
      { title: "Ação antioxidante", desc: "Combate o estresse oxidativo e protege a integridade das células." },
      { title: "Suporte neurológico", desc: "Contribui para a saúde e vitalidade do sistema nervoso." },
      { title: "Mais disposição e qualidade de vida", desc: "Favorece o bem-estar físico e mental no dia a dia." }
    ],
    image: "assets/img/nadh.jpg",
    stock: 8,
    minStock: 4,
    batch: "LT-2026K12",
    expiry: "2027-07-10",
    batches: [
      { id: "bat_lt_2026k12", code: "LT-2026K12", expiry: "2027-07-10", qty: 8 }
    ],
    costPrice: 78.0,
    salePrice: 250.0,
    visible: true,
    featured: true
  },
  {
    id: "pill-food-plus",
    sku: "ICSM-013",
    name: "Pill Food Plus",
    concentration: "Vitaminas • Minerais • Aminoácidos • Oligoelementos",
    category: "estetica",
    tagline: "Nutrição avançada para a saúde capilar de dentro para fora",
    highlights: ["Mais Crescimento", "Menos Queda", "Fios Mais Fortes", "Mais Brilho e Vitalidade", "Cabelos Mais Saudáveis"],
    benefits: [
      { title: "Estimula o crescimento capilar", desc: "Fornece nutrientes essenciais para o fortalecimento e crescimento dos fios." },
      { title: "Reduz a queda capilar", desc: "Auxilia na reposição de vitaminas, minerais e aminoácidos." },
      { title: "Fortalece os fios", desc: "Melhora a estrutura e a resistência capilar." },
      { title: "Mais brilho e vitalidade", desc: "Contribui para cabelos visivelmente mais saudáveis e bonitos." },
      { title: "Nutrição de dentro para fora", desc: "Atua diretamente no bulbo capilar, favorecendo o ciclo de crescimento." }
    ],
    image: "assets/img/pill-food-plus.jpg",
    stock: 14,
    minStock: 5,
    batch: "LT-2026L13",
    expiry: "2027-08-22",
    batches: [
      { id: "bat_lt_2026l13", code: "LT-2026L13", expiry: "2027-08-22", qty: 14 }
    ],
    costPrice: 56.0,
    salePrice: 185.0,
    visible: true,
    featured: true
  },
  {
    id: "ferrupurum",
    sku: "ICSM-014",
    name: "Ferrupurum® (Ferropurum)",
    concentration: "Sacarato de Hidróxido Férrico",
    category: "minerais",
    tagline: "Tratamento eficaz da deficiência de ferro com mais disposição",
    highlights: ["Menos Anemia", "Mais Disposição", "Imunidade Mais Forte", "Mais Qualidade de Vida"],
    benefits: [
      { title: "Trata a anemia", desc: "Reposição rápida e eficaz de ferro para o organismo." },
      { title: "Mais energia", desc: "Combate o cansaço intenso e a fadiga causados pela ferritina baixa." },
      { title: "Fortalece o sistema imunológico", desc: "Contribui para a defesa e recuperação do organismo." },
      { title: "Favorece a produção de hemoglobina", desc: "Essencial para o transporte eficiente de oxigênio no sangue." },
      { title: "Melhora a disposição e o bem-estar", desc: "Promove mais qualidade de vida e rendimento diário." }
    ],
    image: "assets/img/ferrupurum.jpg",
    stock: 4,
    minStock: 5,
    batch: "LT-2026M14",
    expiry: "2027-02-10",
    batches: [
      { id: "bat_lt_2026m14", code: "LT-2026M14", expiry: "2027-02-10", qty: 4 }
    ],
    costPrice: 62.0,
    salePrice: 200.0,
    visible: true,
    featured: false
  },
  {
    id: "pool-minerais",
    sku: "ICSM-015",
    name: "Pool de Minerais",
    concentration: "Injetável",
    category: "minerais",
    tagline: "Equilíbrio nutricional para mais saúde, imunidade e disposição",
    highlights: ["Mais Disposição", "Imunidade Mais Forte", "Pele e Cabelos Saudáveis", "Ossos Mais Fortes", "Metabolismo Equilibrado"],
    benefits: [
      { title: "Aumenta a energia e disposição", desc: "Contribui para um melhor desempenho físico e mental." },
      { title: "Auxilia as funções imunológicas", desc: "Fortalece as defesas naturais do organismo." },
      { title: "Melhora a saúde da pele e cabelo", desc: "Minerais essenciais para a síntese de colágeno e queratina." },
      { title: "Ajuda na manutenção óssea", desc: "Contribui para a saúde e resistência dos ossos e dentes." },
      { title: "Controla o metabolismo", desc: "Atua como cofator em diversas reações enzimáticas vitais." }
    ],
    image: "assets/img/pool-minerais.jpg",
    stock: 17,
    minStock: 5,
    batch: "LT-2026N15",
    expiry: "2027-09-18",
    batches: [
      { id: "bat_lt_2026n15", code: "LT-2026N15", expiry: "2027-09-18", qty: 17 }
    ],
    costPrice: 49.0,
    salePrice: 165.0,
    visible: true,
    featured: false
  },
  {
    id: "pool-aminoacidos",
    sku: "ICSM-016",
    name: "Pool de Aminoácidos",
    concentration: "Injetável",
    category: "aminoacidos",
    tagline: "Recuperação, desempenho físico e mais qualidade de vida",
    highlights: ["Recuperação Muscular", "Ganho de Massa Magra", "Mais Energia", "Resistência e Desempenho", "Qualidade de Vida"],
    benefits: [
      { title: "Auxilia na recuperação muscular", desc: "Favorece a reparação e o crescimento da musculatura." },
      { title: "Contribui para o ganho de massa magra", desc: "Fornece aminoácidos essenciais para a síntese proteica." },
      { title: "Ajuda na síntese de proteínas", desc: "Essencial para o reparo tecidual e manutenção do organismo." },
      { title: "Reduz a fadiga muscular", desc: "Melhora a resistência e o desempenho físico nos treinos." },
      { title: "Apoia o desempenho físico e resistência", desc: "Contribui para mais energia, vitalidade e bem-estar." }
    ],
    image: "assets/img/pool-aminoacidos.jpg",
    stock: 15,
    minStock: 5,
    batch: "LT-2026O16",
    expiry: "2027-10-12",
    batches: [
      { id: "bat_lt_2026o16", code: "LT-2026O16", expiry: "2027-10-12", qty: 15 }
    ],
    costPrice: 55.0,
    salePrice: 185.0,
    visible: true,
    featured: false
  },
  {
    id: "selenio",
    sku: "ICSM-017",
    name: "Selênio",
    concentration: "Injetável (Se)",
    category: "minerais",
    tagline: "Saúde em cada dose — proteção antioxidante e equilíbrio tireoidiano",
    highlights: ["Antioxidante Potente", "Imunidade Mais Forte", "Saúde Ocular", "Função Tireoidiana", "Bem-Estar Geral"],
    benefits: [
      { title: "Neutraliza radicais livres", desc: "Ação antioxidante que protege as células contra danos." },
      { title: "Aumenta a imunidade", desc: "Fortalece as defesas naturais do organismo." },
      { title: "Ajuda a combater inflamações", desc: "Contribui para a redução de processos inflamatórios." },
      { title: "Contribui para saúde ocular", desc: "Auxilia na proteção da visão e da retina." },
      { title: "Melhora a função tireoidiana", desc: "Importante para o equilíbrio hormonal e metabólico." }
    ],
    image: "assets/img/selenio.jpg",
    stock: 19,
    minStock: 5,
    batch: "LT-2026P17",
    expiry: "2027-08-05",
    batches: [
      { id: "bat_lt_2026p17", code: "LT-2026P17", expiry: "2027-08-05", qty: 19 }
    ],
    costPrice: 38.0,
    salePrice: 135.0,
    visible: true,
    featured: false
  },
  {
    id: "sulfato-magnesio",
    sku: "ICSM-018",
    name: "Sulfato de Magnésio",
    concentration: "MgSO₄ Injetável",
    category: "minerais",
    tagline: "Equilíbrio, relaxamento muscular e proteção para o seu organismo",
    highlights: ["Músculos Mais Relaxados", "Sistema Nervoso Equilibrado", "Saúde Cardiovascular", "Ossos Mais Fortes", "Mais Bem-Estar"],
    benefits: [
      { title: "Relaxamento muscular", desc: "Alivia tensões, cãibras e espasmos musculares." },
      { title: "Saúde neurológica", desc: "Contribui para o bom funcionamento do sistema nervoso." },
      { title: "Suporte cardiovascular", desc: "Auxilia no controle da pressão arterial e no ritmo cardíaco." },
      { title: "Saúde óssea", desc: "Participa ativamente do metabolismo do cálcio e da vitamina D." },
      { title: "Bem-estar geral", desc: "Reduz o estresse, melhora a qualidade do sono e promove bem-estar." }
    ],
    image: "assets/img/sulfato-magnesio.jpg",
    stock: 20,
    minStock: 6,
    batch: "LT-2026Q18",
    expiry: "2027-11-01",
    batches: [
      { id: "bat_lt_2026q18", code: "LT-2026Q18", expiry: "2027-11-01", qty: 20 }
    ],
    costPrice: 32.0,
    salePrice: 120.0,
    visible: true,
    featured: false
  },
  {
    id: "sulfato-zinco",
    sku: "ICSM-019",
    name: "Sulfato de Zinco",
    concentration: "Zn Injetável",
    category: "minerais",
    tagline: "Saúde, imunidade, cicatrização e equilíbrio hormonal",
    highlights: ["Imunidade Mais Forte", "Cicatrização Mais Rápida", "Função Enzimática", "Paladar e Apetite", "Equilíbrio Hormonal"],
    benefits: [
      { title: "Fortalece o sistema imunológico", desc: "Auxilia diretamente na defesa imunológica do organismo." },
      { title: "Acelera a cicatrização", desc: "Importante na reparação e regeneração de tecidos." },
      { title: "Melhora a função enzimática", desc: "Atua como cofator essencial em diversas enzimas." },
      { title: "Melhora a percepção de sabores", desc: "Contribui para a saúde do paladar e do apetite." },
      { title: "Auxilia na regulação hormonal", desc: "Importante para o equilíbrio metabólico e reprodutivo." }
    ],
    image: "assets/img/sulfato-zinco.jpg",
    stock: 16,
    minStock: 5,
    batch: "LT-2026R19",
    expiry: "2027-09-28",
    batches: [
      { id: "bat_lt_2026r19", code: "LT-2026R19", expiry: "2027-09-28", qty: 16 }
    ],
    costPrice: 34.0,
    salePrice: 125.0,
    visible: true,
    featured: false
  },
  {
    id: "trio-metilador",
    sku: "ICSM-020",
    name: "Trio Metilador",
    concentration: "B6 / B9 / B12 Injetável",
    category: "vitaminas",
    tagline: "Mais energia, foco mental, detoxificação e saúde em cada dose",
    highlights: ["Saúde Hepática", "Foco Mental", "Detoxificação Eficiente", "Mais Energia", "Saúde Cardiovascular"],
    benefits: [
      { title: "Melhora a função hepática", desc: "Auxilia nos processos de desintoxicação do fígado." },
      { title: "Aumenta o foco mental", desc: "Contribui para mais concentração e desempenho cognitivo." },
      { title: "Promove a detoxificação", desc: "Auxilia na eliminação eficiente de toxinas do organismo." },
      { title: "Reduz o cansaço", desc: "Proporciona mais energia e disposição para o dia a dia." },
      { title: "Apoia a saúde cardiovascular", desc: "Contribui para o equilíbrio do sistema cardiovascular e homocisteína." }
    ],
    image: "assets/img/trio-metilador.jpg",
    stock: 14,
    minStock: 5,
    batch: "LT-2026S20",
    expiry: "2027-07-30",
    batches: [
      { id: "bat_lt_2026s20", code: "LT-2026S20", expiry: "2027-07-30", qty: 14 }
    ],
    costPrice: 54.0,
    salePrice: 180.0,
    visible: true,
    featured: true
  },
  {
    id: "vitamina-c",
    sku: "ICSM-021",
    name: "Vitamina C",
    concentration: "Ácido Ascórbico Injetável",
    category: "vitaminas",
    tagline: "Alta biodisponibilidade para imunidade, colágeno e longevidade",
    highlights: ["Imunidade Mais Forte", "Pele Mais Saudável", "Mais Disposição", "Ação Antioxidante", "Saúde do Coração"],
    benefits: [
      { title: "Fortalece o sistema imunológico", desc: "Aumenta a resistência do organismo contra infecções virais e bacterianas." },
      { title: "Ação antioxidante potente", desc: "Combate os radicais livres e ajuda a prevenir o envelhecimento precoce." },
      { title: "Melhora a saúde da pele", desc: "Estimula a produção de colágeno, dando mais firmeza e elasticidade." },
      { title: "Mais energia e disposição", desc: "Auxilia na redução do cansaço físico e mental." },
      { title: "Proteção cardiovascular", desc: "Contribui para a saúde dos vasos sanguíneos e melhora a circulação." }
    ],
    image: "assets/img/vitamina-c.jpg",
    stock: 25,
    minStock: 8,
    batch: "LT-2026T21",
    expiry: "2027-12-15",
    batches: [
      { id: "bat_lt_2026t21", code: "LT-2026T21", expiry: "2027-12-15", qty: 25 }
    ],
    costPrice: 30.0,
    salePrice: 115.0,
    visible: true,
    featured: false
  },
  {
    id: "vitamina-k2",
    sku: "ICSM-022",
    name: "Vitamina K2",
    concentration: "K2-MK7 Injetável",
    category: "vitaminas",
    tagline: "Direcionamento inteligente do cálcio para ossos fortes e artérias limpas",
    highlights: ["Ossos Mais Fortes", "Saúde Cardiovascular", "Coagulação Saudável", "Longevidade"],
    benefits: [
      { title: "Fixação do cálcio nos ossos", desc: "Ativa a osteocalcina para integrar o cálcio diretamente à matriz óssea." },
      { title: "Proteção cardiovascular", desc: "Ajuda a evitar o acúmulo indevido de cálcio nas artérias." },
      { title: "Contribui para a coagulação sanguínea", desc: "Essencial para a ativação equilibrada das proteínas da coagulação." },
      { title: "Sinergia com Vitamina D3", desc: "Potencializa com segurança protocolos de reposição óssea." }
    ],
    image: "assets/img/vitamina-k2-d3.jpg",
    stock: 11,
    minStock: 4,
    batch: "LT-2026U22",
    expiry: "2027-06-15",
    batches: [
      { id: "bat_lt_2026u22", code: "LT-2026U22", expiry: "2027-06-15", qty: 11 }
    ],
    costPrice: 46.0,
    salePrice: 155.0,
    visible: true,
    featured: false
  },
  {
    id: "vitamina-k2-d3",
    sku: "ICSM-023",
    name: "Vitamina K2-MK7 + D3",
    concentration: "600.000 UI Injetável",
    category: "vitaminas",
    tagline: "Saúde óssea, cardiovascular e imunidade em uma só aplicação",
    highlights: ["Ossos Mais Fortes", "Saúde Cardiovascular", "Imunidade Mais Forte", "Melhor Absorção de Cálcio", "Mais Longevidade"],
    benefits: [
      { title: "Melhora a saúde dos ossos", desc: "Contribui para a fixação ideal do cálcio na matriz óssea." },
      { title: "Apoia a saúde cardiovascular", desc: "Ajuda a evitar o acúmulo de cálcio nas artérias." },
      { title: "Contribui para a coagulação sanguínea", desc: "A vitamina K2 é essencial para ativação de proteínas da coagulação." },
      { title: "Melhora a absorção de cálcio", desc: "A vitamina D3 potencializa a absorção e aproveitamento do cálcio." },
      { title: "Aumenta a imunidade", desc: "A vitamina D3 fortalece as defesas naturais do organismo." }
    ],
    image: "assets/img/vitamina-k2-d3.jpg",
    stock: 13,
    minStock: 5,
    batch: "LT-2026V23",
    expiry: "2027-08-19",
    batches: [
      { id: "bat_lt_2026v23", code: "LT-2026V23", expiry: "2027-08-19", qty: 13 }
    ],
    costPrice: 72.0,
    salePrice: 235.0,
    visible: true,
    featured: true
  },
  {
    id: "vitamina-b7-biotina",
    sku: "ICSM-024",
    name: "Vitamina B7 (Biotina)",
    concentration: "Injetável",
    category: "estetica",
    tagline: "Saúde, beleza e vitalidade para pele, cabelos e unhas",
    highlights: ["Pele Mais Saudável", "Mais Energia", "Cabelos Mais Fortes", "Unhas Mais Resistentes", "Formação do Sangue"],
    benefits: [
      { title: "Promove a saúde da pele", desc: "Contribui para uma pele mais viçosa, saudável e bonita." },
      { title: "Aumenta a energia", desc: "Auxilia no metabolismo energético e na disposição." },
      { title: "Melhora o crescimento do cabelo", desc: "Fortalece os fios e reduz significativamente a queda capilar." },
      { title: "Apoia a saúde das unhas", desc: "Deixa as unhas visivelmente mais fortes e resistentes." },
      { title: "Contribui para a formação do sangue", desc: "Importante no suporte à formação das células sanguíneas." }
    ],
    image: "assets/img/vitamina-b7-biotina.jpg",
    stock: 18,
    minStock: 5,
    batch: "LT-2026W24",
    expiry: "2027-10-05",
    batches: [
      { id: "bat_lt_2026w24", code: "LT-2026W24", expiry: "2027-10-05", qty: 18 }
    ],
    costPrice: 40.0,
    salePrice: 140.0,
    visible: true,
    featured: false
  },
  {
    id: "vitamina-b9",
    sku: "ICSM-025",
    name: "Vitamina B9 (Ácido Fólico)",
    concentration: "Injetável",
    category: "vitaminas",
    tagline: "Essencial para o seu organismo em todas as fases da vida",
    highlights: ["Imunidade Mais Forte", "Coração Mais Saudável", "Foco e Concentração", "Fígado Mais Protegido", "Prevenção de Anemia"],
    benefits: [
      { title: "Fortalece o sistema imunológico", desc: "Contribui para maior defesa e proteção do organismo." },
      { title: "Contribui para a saúde cardiovascular", desc: "Auxilia no controle saudável dos níveis de homocisteína." },
      { title: "Auxilia na prevenção de anemia", desc: "Fundamental para a formação das células vermelhas do sangue." },
      { title: "Melhora a função cognitiva", desc: "Favorece a memória, concentração e saúde mental." },
      { title: "Apoia a função hepática", desc: "Contribui para o metabolismo e a desintoxicação do organismo." }
    ],
    image: "assets/img/vitamina-b9.jpg",
    stock: 15,
    minStock: 5,
    batch: "LT-2026X25",
    expiry: "2027-07-22",
    batches: [
      { id: "bat_lt_2026x25", code: "LT-2026X25", expiry: "2027-07-22", qty: 15 }
    ],
    costPrice: 38.0,
    salePrice: 135.0,
    visible: true,
    featured: false
  },
  {
    id: "vitamina-b12",
    sku: "ICSM-026",
    name: "Vitamina B12",
    concentration: "Metilcobalamina Injetável",
    category: "vitaminas",
    tagline: "Mais energia, saúde neurológica e vitalidade em todas as fases da vida",
    highlights: ["Mais Energia", "Sistema Nervoso Equilibrado", "Saúde Mental", "Pele, Unhas e Cabelos"],
    benefits: [
      { title: "Aumenta os níveis de energia", desc: "Mais disposição e combate rápido ao cansaço no dia a dia." },
      { title: "Regula o sistema nervoso", desc: "Contribui para o bom funcionamento neurológico." },
      { title: "Melhora a saúde mental", desc: "Favorece o foco, o equilíbrio do humor e o bem-estar." },
      { title: "Auxilia na reposição estética", desc: "Contribui para a saúde da pele, unhas e cabelos." }
    ],
    image: "assets/img/vitamina-b12.jpg",
    stock: 24,
    minStock: 6,
    batch: "LT-2026Y26",
    expiry: "2027-11-12",
    batches: [
      { id: "bat_lt_2026y26", code: "LT-2026Y26", expiry: "2027-11-12", qty: 24 }
    ],
    costPrice: 35.0,
    salePrice: 130.0,
    visible: true,
    featured: true
  },
  {
    id: "vitamina-d3",
    sku: "ICSM-027",
    name: "Vitamina D3",
    concentration: "Injetável",
    category: "vitaminas",
    tagline: "Saúde óssea, imunidade e bem-estar em todas as fases da vida",
    highlights: ["Ossos Mais Fortes", "Coração Mais Saudável", "Imunidade Reforçada", "Equilíbrio Mental", "Mais Absorção de Cálcio"],
    benefits: [
      { title: "Regula o metabolismo ósseo", desc: "Contribui para a manutenção de ossos mais fortes e saudáveis." },
      { title: "Suporte para a saúde cardiovascular", desc: "Auxilia na função do coração e na circulação saudável." },
      { title: "Apoia a saúde dos ossos", desc: "Ajuda na mineralização e na resistência óssea." },
      { title: "Melhora a absorção do cálcio", desc: "Otimiza o aproveitamento do cálcio pelo organismo." },
      { title: "Auxilia na saúde mental", desc: "Contribui para o equilíbrio emocional e o bem-estar." }
    ],
    image: "assets/img/vitamina-d3.jpg",
    stock: 3,
    minStock: 6,
    batch: "LT-2026Z27",
    expiry: "2027-01-20",
    batches: [
      { id: "bat_lt_2026z27", code: "LT-2026Z27", expiry: "2027-01-20", qty: 3 }
    ],
    costPrice: 44.0,
    salePrice: 155.0,
    visible: true,
    featured: false
  }
];
