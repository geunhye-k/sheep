// 간단 사주: 양력 생일로 태어난 날의 간지(일주)를 구해 2027년 정미년과의 관계를 풀이합니다.
// 태어난 시간, 음력, 자정 무렵의 날짜 차이는 따지지 않는 재미용 풀이입니다.

// 일간(태어난 날의 하늘 글자) 10가지: 한 줄 운세, 일, 돈, 건강, 행운의 색
// note 는 정미년의 정(丁)과 미(未)가 이 일간에게 어떤 기운인지 풀어 쓴 말입니다.
const STEMS = [
  { name: '갑목', like: '곧게 자라는 큰 나무', title: '재능이 열매를 맺는 해', // 상관, 정재
    note: '솜씨를 드러내는 기운과 착실한 재물의 기운이 함께 와요.',
    work: '숨겨 둔 아이디어를 꺼내면 통해요', money: '실력으로 번 돈이 차곡차곡 쌓여요', health: '말할 일이 많으니 목을 아끼세요', color: '초록', colorCode: '#4f9a3c' },
  { name: '을목', like: '부드럽게 뻗는 꽃과 덩굴', title: '즐기던 일이 기회가 되는 해', // 식신, 편재
    note: '즐겁게 만들어 내는 기운과 큰 재물의 기운이 함께 와요.',
    work: '취미로 하던 일이 일거리가 돼요', money: '들어온 만큼 나가니 반은 떼어 두세요', health: '맛있는 것도 천천히 드세요', color: '연두', colorCode: '#a9cf54' },
  { name: '병화', like: '한낮의 밝은 태양', title: '함께 뛸수록 빛나는 해', // 겁재, 상관
    note: '어깨를 겨루는 기운과 끼를 펼치는 기운이 함께 와요.',
    work: '혼자보다 팀으로 움직이면 커져요', money: '빌려주는 돈은 한 번 더 생각하세요', health: '열이 오르기 쉬우니 물을 자주 드세요', color: '빨강', colorCode: '#cf372d' },
  { name: '정화', like: '어둠을 밝히는 따뜻한 촛불', title: '내 빛깔이 또렷해지는 해', // 비견, 식신
    note: '나와 닮은 기운과 솜씨를 키우는 기운이 함께 와요.',
    work: '내 방식대로 밀고 나가도 좋아요', money: '좋아하는 일이 꾸준한 수입이 돼요', health: '밤늦게까지 무리하지 마세요', color: '주황', colorCode: '#ee8434' },
  { name: '무토', like: '듬직하게 선 넓은 산', title: '든든한 도움을 받는 해', // 정인, 겁재
    note: '나를 돌봐 주는 기운과 어깨를 겨루는 기운이 함께 와요.',
    work: '배우고 준비한 것이 인정받아요', money: '계약서는 꼼꼼히 읽고 서명하세요', health: '속이 편한 음식을 챙겨 드세요', color: '노랑', colorCode: '#f5bd2b' },
  { name: '기토', like: '무엇이든 길러 내는 밭', title: '색다른 생각이 통하는 해', // 편인, 비견
    note: '남다른 생각의 기운과 나와 닮은 기운이 함께 와요.',
    work: '엉뚱해 보이던 생각이 길을 열어요', money: '함께 모으면 더 빨리 모여요', health: '생각이 많을 때는 걸어 보세요', color: '갈색', colorCode: '#8a5a3b' },
  { name: '경금', like: '단단하게 벼린 쇠', title: '내 이름이 높아지는 해', // 정관, 정인
    note: '자리와 명예의 기운과 나를 돌봐 주는 기운이 함께 와요.',
    work: '책임을 맡을수록 자리가 커져요', money: '차근차근 모은 돈이 힘이 돼요', health: '어깨와 허리를 자주 펴 주세요', color: '하양', colorCode: '#ffffff' },
  { name: '신금', like: '곱게 빛나는 보석', title: '갈고닦아 더 빛나는 해', // 편관, 편인
    note: '나를 단련하는 기운과 남다른 생각의 기운이 함께 와요.',
    work: '어려운 일을 넘기면 실력이 돼요', money: '큰 욕심보다 지키는 쪽이 남아요', health: '피곤한 날은 약속을 줄이세요', color: '은색', colorCode: '#c3c7cb' },
  { name: '임수', like: '넓고 깊은 바다', title: '마음 놓을 자리를 찾는 해', // 정재, 정관
    note: '착실한 재물의 기운과 자리와 명예의 기운이 함께 와요.',
    work: '맡은 일이 안정된 자리로 이어져요', money: '월급처럼 꾸준한 돈이 들어와요', health: '규칙적으로 자고 일어나 보세요', color: '남색', colorCode: '#2f4373' },
  { name: '계수', like: '땅을 적시는 맑은 비', title: '큰 기회가 찾아오는 해', // 편재, 편관
    note: '큰 재물의 기운과 나를 단련하는 기운이 함께 와요.',
    work: '바쁜 만큼 눈에 띄는 해예요', money: '기회가 많으니 하나만 골라 보세요', health: '쉬는 날을 달력에 먼저 적으세요', color: '하늘색', colorCode: '#7fc0e8' },
];

// 일지(태어난 날의 땅 글자) 12가지: 인연을 보는 자리라 사랑 운세를 정합니다.
const BRANCHES = [
  { name: '자', love: '서운한 건 그날 바로 말하면 풀려요' }, // 미와 해
  { name: '축', love: '서로 다른 점을 인정하면 깊어져요' }, // 충
  { name: '인', love: '새로운 모임에서 좋은 인연을 만나요' },
  { name: '묘', love: '마음이 잘 맞는 사람이 다가와요' }, // 삼합
  { name: '진', love: '친구처럼 편한 사이가 오래가요' },
  { name: '사', love: '함께 움직일수록 정이 붙어요' }, // 방합
  { name: '오', love: '인연이 단단히 맺어지는 때예요' }, // 육합
  { name: '미', love: '나를 먼저 아끼면 사랑도 와요' },
  { name: '신', love: '가벼운 농담이 마음의 문을 열어요' },
  { name: '유', love: '꾸준한 안부가 마음을 움직여요' },
  { name: '술', love: '고집을 한 번 접으면 더 가까워져요' }, // 형
  { name: '해', love: '오래 알던 사람이 달리 보여요' }, // 삼합
];

// 행운의 물건은 고른 양의 털 모양에 따라 달라집니다.
const SHEEP_ITEMS = ['동전 지갑', '손거울', '새 볼펜', '목도리', '운동화', '작은 화분', '폭신한 베개', '물병', '손 편지', '공책', '열쇠고리', '즉석 사진'];

// '19950312' → { y, m, d }. 없는 날짜, 1900년 이전, 오늘 이후면 null
function parseBirth(text) {
  const n = text.replace(/\D/g, '');
  if (n.length !== 8) return null;
  const y = +n.slice(0, 4), m = +n.slice(4, 6), d = +n.slice(6), t = new Date(Date.UTC(y, m - 1, d));
  if (y < 1900 || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d || t > new Date()) return null;
  return { y, m, d };
}

// 60일마다 되풀이되는 일주 계산. 1949년 10월 1일이 갑자일
function dayPillar({ y, m, d }) {
  const days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1949, 9, 1)) / 86400000);
  const mod = n => ((days % n) + n) % n;
  return [mod(10), mod(12)];
}

function sajuFortune([stem, branch], sheep) {
  const s = STEMS[stem], b = BRANCHES[branch];
  return b && s && stem % 2 === branch % 2 ? { ...s, love: b.love, item: SHEEP_ITEMS[sheep], saju: [stem, branch] } : null;
}
