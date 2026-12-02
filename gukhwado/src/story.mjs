export const sources = {
  geography: ['화성국가지질공원 지오트레일', 'https://tour.hscity.go.kr/geopark/tour/g8.jsp'],
  geology: ['국화도 지질명소 해설', 'https://tour.hscity.go.kr/geopark/geoInfo/j10.jsp'],
  beach: ['화성시 도지섬 풀등 해설', 'https://tour.hscity.go.kr/citytour/course/course5.jsp'],
  tourism: ['화성시 국화도 접근 안내', 'https://tour.hscity.go.kr/NEW/1tour/nature7.jsp'],
  harbor: ['한국조경학회지 · 주민이 그린 마을지도', 'https://www.jkila.org/archive/view_article?pid=jkila-51-3-122'],
  ritual: ['화성문화원 『문화의 뜰』 51호 · 뱃기와 당제', 'https://memory.library.kr/files/original/889d835843b1d70ac4f371304cd4aab9.pdf#page=32'],
  song: ['화성문화원 『문화의 뜰』 51호 · 굴 채취 노래', 'https://memory.library.kr/files/original/889d835843b1d70ac4f371304cd4aab9.pdf#page=31'],
  tale: ['화성문화원 『문화의 뜰』 51호 · 솔가지 이야기', 'https://memory.library.kr/files/original/889d835843b1d70ac4f371304cd4aab9.pdf#page=33'],
  school: ['경기도문화의전당 · 2011년 공연 현장 기사', 'https://www.ggac.or.kr/com/ebook/pdf/2011/ebook_201110r.pdf#page=21'],
  water: ['화성특례시의회 · 2026년 7월 22일 회의록', 'https://council.hscity.go.kr/cnts/mnt/mntsViewer.php?schSn=7681'],
  forecast: ['국립해양조사원 스마트 조석예보', 'https://www.khoa.go.kr/swtc/mobile.do'],
  ferry: ['화성시 도선 운항 시간표', 'https://www.hscity.go.kr/www/partInfo/trnsportEnvrn/islandTrnsportInfo/piltgTrnsportSchdul.jsp'],
  name: ['화성문화원 『문화의 뜰』 51호 · 이름의 유래', 'https://memory.library.kr/files/original/889d835843b1d70ac4f371304cd4aab9.pdf#page=28'],
};

const art = './media/studies/';
const film = './media/film/';
const original = '기획서 수록 재구성 삽화';
const reconstruction = '로컬 AI 창작 영상';
const diagram = '로컬 AI 영상 · OSM 해안선 원리도';
export const visuals = {
  wake: { poster: film + 'wake.webp', video: film + 'wake.mp4', kind: reconstruction, label: '배가 지나간 자리에 남은 흰 포말' },
  approach: { poster: film + 'approach.webp', video: film + 'approach.mp4', kind: reconstruction, label: '배 위에서 바라보는 물결' },
  harbor: { poster: film + 'quay.webp', video: film + 'quay.mp4', kind: reconstruction, label: '포구의 계선주에 감긴 젖은 밧줄' },
  outline: { map: true, poster: film + 'tide.webp', video: film + 'tide.mp4', kind: diagram, label: '물 위에 펼친 세 섬의 해안선' },
  village: { poster: film + 'pennant.webp', video: film + 'pennant.mp4', kind: reconstruction + ' · 구전의 상징', label: '뱃기 이야기를 떠올리는 천과 바람' },
  school: { record: true, poster: './media/school/school-memory.webp', kind: '공연 기록에 따른 상징 연출', label: '옛 국화분교의 두 날짜' },
  oysters: { poster: film + 'oysters.webp', video: film + 'oysters.mp4', kind: reconstruction, label: '물이 빠지며 드러나는 굴 껍데기' },
  tide: { poster: film + 'tide.webp', video: film + 'tide.mp4', kind: reconstruction, label: '얕은 물가의 잔물결' },
  shoal: { map: true, poster: film + 'tide.webp', video: film + 'tide.mp4', kind: diagram, label: '남쪽 도지섬으로 이어지는 풀등' },
  pebbles: { poster: art + 'south-shore.webp', video: art + 'south-shore.mp4', kind: reconstruction, label: '젖은 조약돌 사이, 남쪽 풀등의 조가비' },
  rock: { fold: true, poster: art + 'fold-shore.webp', video: art + 'fold-shore.mp4', kind: reconstruction + ' · 지층 재구성', label: '옆으로 접힌 지층 한 겹' },
  north: { map: true, poster: film + 'approach.webp', video: film + 'approach.mp4', kind: diagram, label: '북쪽 매박섬으로 이어지는 바닷길' },
  beach: { poster: art + 'north-shore.webp', video: art + 'north-shore.mp4', kind: reconstruction, label: '북쪽 GH8 · 물이 스치는 조개껍질 해변' },
  compare: { comparison: true, poster: art + 'south-shore.webp', kind: reconstruction + ' · 두 해안 비교', label: '남쪽 풀등과 북쪽 해빈의 차이' },
  pine: { poster: film + 'pine.webp', video: film + 'pine.mp4', kind: reconstruction + ' · 구전 재구성', label: '물에 떠 있는 마른 솔가지' },
  water: { poster: art + 'water.webp', kind: original, label: '마을의 생활용수를 생각하는 창가' },
};

// Screen text follows the cut. Each scene's full account stays in the reading edition.
export const filmCaptions = [
  ['title','국화항에 닿기 전'],
  ['quiet',''],
  ['line','주민이 그린 지도에는 배를 대는 자리와 짐을 내리는 자리가 함께 있다.'],
  ['title','당제날, 뱃기는 당산으로'],
  ['quiet',''],
  ['line','옛 분교 2층, 주민과 여행객 마흔 명가량이 손장단을 맞췄다.'],
  ['title','썰물이면'],
  ['lyric','굴 따러 가세','국화리에서 굴을 따며 부르던 노래'],
  ['line','남쪽으로 한 길, 북쪽으로 또 한 길.'],
  ['title','남쪽, 도지섬'],
  ['quiet',''],
  ['line','한 줄로 보이던 풀등에 조약돌과 조가비가 섞여 있다.'],
  ['title','접힌 바위'],
  ['line','지층 한 겹을 따라가면, 옆으로 누운 주름이 되돌아온다.'],
  ['quiet',''],
  ['title','북쪽, 매박섬'],
  ['line','바닷길을 지나면 껍질이 쌓여 이룬 해변이 있다.'],
  ['quiet',''],
  ['title','길이 잠긴 뒤'],
  ['line','국화리에는 구렁이가 솔가지를 타고 바다를 건넜다는 이야기가 전한다.'],
  ['quiet',''],
  ['title','섬에서 쓰는 물','2026년 여름, 이곳에서는 바닷물을 담수로 바꿔 썼다.'],
  ['line','다시, 짐을 싣고 내리던 국화항.'],
  ['line','다음 배가 떠나면, 바다는 또 다른 물때를 맞는다.'],
];

export const chapters = [
  { id: 'harbor', label: '포구', title: '배에서 내리는 사람들', place: '국화항', sources: ['harbor','tourism'], beats: [
    [0,4,'물 위에서 먼저 만나는 섬','국화도로 향하는 배가 지나가면 흰 물길이 잠시 남습니다. 물이 빠지면 이 섬의 남쪽과 북쪽에는 서로 다른 길이 드러납니다.','approach'],
    [4,8,'사람이 내리고, 짐이 오르고','여행자가 배에서 내리는 선착장 곁에는 주민이 짐을 싣고 내리던 물양장이 있습니다. 한 포구에 도착의 시간과 일하는 시간이 겹칩니다.','harbor'],
    [8,12,'주민이 그린 포구','주민 세 그룹이 그린 마을지도에는 선착장과 물양장이 모두 등장합니다. 여성 중심 그룹의 지도는 썰물 때 이어지는 두 부속섬까지 품고 있습니다.','outline'],
  ]},
  { id: 'village', label: '마을의 기억', title: '사람들이 다시 모인 날', place: '국화리 마을', sources: ['ritual','school'], beats: [
    [12,16,'뱃기가 산으로 향하던 날','당제날, 사람들은 뱃기를 들고 당산으로 올랐습니다. 마을로 내려온 뒤에는 선주들이 뱃고사를 지냈다는 기억이 전합니다.','village'],
    [16,19,'문을 닫은 교실','1995년, 옛 국화분교가 문을 닫았습니다. 그 장소가 사람들로 다시 북적인 날이 기록에 남아 있습니다.','school'],
    [19,23,'학교 2층에 울린 손장단','2011년 9월 1일 저녁, 옛 분교 2층에서 도립무용단이 공연했습니다. 주민과 여행객 약 40명이 모였고, 마지막 사물놀이에는 관객들도 자리에서 일어났습니다.','school'],
  ]},
  { id: 'ebb', label: '썰물', title: '일하러 가는 물때', place: '국화리 해안', sources: ['song','geography'], beats: [
    [23,27,'같은 썰물을 기다리며','물을 기다린 것은 여행자만이 아닙니다. 국화리에서는 물이 물러갈 때 굴을 따러 나서던 사람들의 노래가 전합니다.','tide'],
    [27,31,'굴 따러 가세','민속 조사자는 국화리 여성들이 일하며 부르던 노래를 글로 남겼습니다. 물이 빠진 시간은 누군가에게 하루의 일을 시작할 때였습니다.','oysters'],
    [31,35,'물이 빠진 자리','본섬의 남쪽에는 도지섬, 북쪽에는 매박섬이 있습니다. 물이 빠지면 두 섬으로 이어지는 땅이 모습을 드러냅니다.','outline'],
  ]},
  { id: 'south', label: '도지섬', title: '한 줄에서 돌 하나로', place: '남쪽 도지섬', sources: ['beach','geography'], beats: [
    [35,39,'남쪽, 도지섬으로','본섬에서 도지섬까지 가느다란 풀등이 뻗습니다. 먼저 길의 양 끝을 한눈에 담아 봅니다.','shoal'],
    [39,43,'한 줄의 길, 돌 하나의 크기','멀리서 한 줄로 보이던 길에 시선을 가까이 둡니다. 같은 풀등의 표면에서 돌과 조가비가 보이기 시작합니다.','pebbles'],
    [43,47,'돌 틈의 조가비','둥근 조약돌 사이에 조개껍데기가 섞여 남쪽 풀등을 이룹니다. 여기서 들여다보는 것은 하나의 길입니다.','pebbles'],
  ]},
  { id: 'fold', label: '접힌 바위', title: '한 겹을 따라 걷는 눈', place: '국화도 해안 · GH2', sources: ['geology','geography'], beats: [
    [47,50,'해안에서 만난 다른 선','국화도 지오트레일의 GH2는 접힌 바위를 관찰하는 지점입니다. 이번에는 바위의 층 하나에 시선을 둡니다.','rock'],
    [50,53,'되돌아오는 지층','한 겹을 따라가면 층이 옆으로 누운 듯 휘어 돌아옵니다. 지질공원은 이곳의 구조를 횡와습곡으로 설명합니다.','rock'],
    [53,56,'바위에서 물러나','지도를 다시 펼쳐 북쪽을 향합니다. 이제 만날 곳은 매박섬으로 가는 길과 그 곁의 해변입니다.','north'],
  ]},
  { id: 'north', label: '매박섬', title: '길 곁에 놓인 해변', place: '북쪽 매박섬', sources: ['geography','beach'], beats: [
    [56,60,'북쪽, 매박섬으로','본섬과 매박섬을 잇는 북쪽 바닷길은 지오트레일 GH7입니다. 먼저 길이 향하는 섬을 봅니다.','north'],
    [60,64,'길에서 해변으로','매박섬 쪽에는 조개껍질이 모여 이룬 해변이 따로 있습니다. 지질공원은 이 해변을 GH8로 구분합니다.','beach'],
    [64,68,'조가비가 놓인 두 자리','남쪽 도지섬에서는 풀등을 이루는 조약돌 사이의 조가비를 보았습니다. 북쪽 매박섬에서는 껍질이 쌓인 해변을 봅니다.','compare'],
  ]},
  { id: 'pine', label: '솔가지', title: '물이 돌아온 뒤의 이야기', place: '본섬에서 바라본 바다', sources: ['tale','tourism'], beats: [
    [68,71,'길이 다시 잠기면','물이 차오르면 두 바닷길은 다시 바다 아래로 들어갑니다. 오늘은 본섬에서 건너편을 바라봅니다.','outline'],
    [71,75,'솔가지 한 척','국화리에는 구렁이가 마른 솔가지를 물에 띄워 섬 사이를 건넜다는 이야기가 전합니다. 어느 섬에서 어느 섬으로 갔는지는 전하지 않습니다.','pine'],
    [75,78,'바다에 남은 이야기','길은 보이지 않아도 이야기는 남습니다. 물 위에 떠 있는 작은 솔가지를 떠올리며 건너편을 바라봅니다.','pine'],
  ]},
  { id: 'return', label: '귀항', title: '다시, 국화항', place: '국화리에서 국화항으로', sources: ['water','ferry','forecast'], beats: [
    [78,82,'섬에서 쓰는 물','사방이 바다인 섬에도 생활에 쓸 물이 필요합니다. 화성시의회 2026년 7월 보고에는 국화도의 해수담수화시설 운영이 기록돼 있습니다.','water'],
    [82,85,'다시 선착장에 서서','배를 기다리는 자리로 돌아왔습니다. 처음 내렸을 때 보았던 포구에서 주민이 일하던 물양장을 한 번 더 바라봅니다.','harbor'],
    [85,88,'어느 날의 국화도를 만날까요','여행 전에는 가는 날의 물때와 돌아오는 배를 확인하세요. 이미 섬에 있다면 지금 눈앞의 장소에서 이야기를 다시 열 수 있습니다.','approach'],
  ]},
];

// Evidence precision governs the map label. Historical and working areas share a regional card.
export const places = [
  ['landing','국화항 선착장','항구','기준점','선착장에서 섬 안쪽을 바라보면 승객이 오가는 자리와 배를 대는 포구가 함께 보입니다. 기획서 기준점은 북위 37.0610070°, 동경 126.5605835°입니다. 당일 승선 위치는 매표할 때 확인하세요.','harbor','tourism', {
    src: './media/archive/gukhwado-harbor-2016.jpg', width: 602, height: 337,
    alt: '국화항 부두의 난간 너머로 보이는 노란 등대와 정박한 배',
    caption: '국화도 항구 · 김현성 기자 촬영',
    publisher: '경기도뉴스포털, 2016. 8. 4.',
    sourceUrl: 'https://gnews.gg.go.kr/news/news_detail.do?number=201608040655179171C083&s_code=C083',
    license: '공공누리 제1유형', licenseUrl: 'https://www.kogl.or.kr/info/licenseType1.do',
  }],
  ['quay','국화항 물양장','항구','항만 권역','주민의 지도에 반복해서 등장한 곳입니다. 선착장에서 짐과 어구를 싣고 내리는 공간을 바라보세요. 작업 중인 공간에는 들어가지 않습니다.','harbor','harbor'],
  ['ritual','옛 당산과 마을','마을','역사 권역','뱃기가 당산으로 올라갔다가 마을로 돌아왔다는 기록을 읽는 자리입니다. 옛 당집과 행렬은 정확한 길을 특정하기 어렵습니다.','village','ritual'],
  ['school','옛 국화분교','마을','역사 장소','문을 닫은 뒤 2011년 9월 1일에 주민과 여행객이 공연을 보러 모였습니다. 현재 내부 개방 여부는 확인이 필요합니다.','village','school'],
  ['oyster','국화리 굴 채취 해안','바다','생업 권역','물을 기다렸다 굴을 따러 나서던 사람들의 노래가 글로 전해집니다. 현대 갯벌 체험은 마을이 운영하는 장소에서 안내를 받으세요.','ebb','song'],
  ['south','도지섬 풀등','남쪽','GH3 · 바닷길','도지섬으로 뻗는 남쪽 길을 멀리 보고, 조약돌과 조가비가 섞인 표면을 떠올려 보세요. 물이 찬 날에는 본섬에서 건너편을 바라봅니다.','south','beach'],
  ['fold','접힌 바위','해안','GH2 · 지질 지점','지오트레일 원도에서 GH2를 찾아 한 겹의 지층이 휘어 돌아오는 모양을 살펴보세요.','fold','geography'],
  ['north','매박섬 바닷길','북쪽','GH7 · 바닷길','본섬에서 북쪽 매박섬으로 이어지는 길의 양 끝을 보세요. 길이 드러나는 정도와 현장 통행 가능성은 당일에 확인하세요.','north','geography'],
  ['beach','매박섬 조개껍질 해변','북쪽','GH8 · 해빈','매박섬 쪽에 껍질이 쌓여 이룬 해변입니다. GH7의 바닷길과 별개의 지점입니다.','north','geography'],
  ['lookout','본섬에서 건너다보는 바다','본섬','조망 권역','바닷길이 잠겼을 때에도 건너편을 보며 솔가지 이야기를 읽을 수 있습니다. 구전 속 이동 경로는 특정되지 않습니다.','pine','tale'],
  ['water','마을의 생활용수','마을','생활 권역','2026년 7월 시의회가 보고한 국화도의 생활용수 공급 이야기를 읽습니다. 보고 당시 해수담수화시설을 운영하고 있었습니다.','return','water'],
];
