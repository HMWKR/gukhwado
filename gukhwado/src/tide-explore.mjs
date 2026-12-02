import { sources } from './story.mjs';

const levels = [
  {
    value: 'high',
    label: '물이 찼을 때',
    title: '바다 위에 세 섬.',
    note: '가운데 국화도와 북쪽 매박섬, 남쪽 도지섬 사이로 바닷물이 이어집니다. 두 바닷길은 수면 아래에 있습니다.',
    waterline: 7,
  },
  {
    value: 'middle',
    label: '중간 물높이',
    title: '두 길의 자리가 비칩니다.',
    note: '점선을 따라 남북으로 시선을 옮겨 보세요. 물 아래 있던 길이 드러나는 방향을 함께 짚어 볼 수 있습니다.',
    waterline: 13,
  },
  {
    value: 'low',
    label: '물이 빠졌을 때',
    title: '한 섬에서 두 갈래로.',
    note: '국화도에서 북쪽 매박섬으로 GH7 바닷길이 이어집니다. 남쪽으로 길게 뻗은 GH3 풀등은 도지섬에 닿습니다.',
    waterline: 19,
  },
];

function tideChart(mapMarkup, prefix) {
  const pattern = `<defs>
    <pattern id="${prefix}-land" patternUnits="userSpaceOnUse" width="5" height="5">
      <rect width="5" height="5" fill="#aabc9c"/>
      <path d="M-1 2 2 -1M1 6 6 1" stroke="#637e72" stroke-width=".65"/>
    </pattern>
    <pattern id="${prefix}-sand" patternUnits="userSpaceOnUse" width="7" height="5">
      <rect width="7" height="5" fill="#f3ce8b"/>
      <path d="M.5 1 1.8 1.2M3.5 3 5 2.6M5.8 .4 6.6 .9" stroke="#967958" stroke-width=".7"/>
      <circle cx="1.7" cy="4" r=".6" fill="#ffebbc"/>
    </pattern>
  </defs>`;
  const codes = `<g class="tide-chart-sites">
    <path d="M273 327 L301 314 H309 M216 532 L191 518 H183"/>
    <text x="314" y="318">GH7</text>
    <text x="180" y="522" text-anchor="end">GH3</text>
  </g>`;
  return mapMarkup.replace('</svg>', pattern + codes + '</svg>');
}

function levelMark(waterline) {
  return `<svg class="tide-level-mark" viewBox="0 0 38 26" aria-hidden="true" focusable="false">
    <path d="M2 23 9 21 16 11 20 9 28 19 36 21" />
    <path class="tide-waterline" d="M2 ${waterline}h34" />
  </svg>`;
}

export function tideExplore(mapMarkup, prefix = 'tide') {
  const radios = levels.map(({ value }, i) =>
    `<input class="tide-choice" type="radio" name="${prefix}-level" id="${prefix}-${value}" value="${value}" aria-describedby="${prefix}-${value}-note"${i === 0 ? ' checked' : ''}>`
  ).join('');
  const switches = levels.map(({ value, label, waterline }) =>
    `<label for="${prefix}-${value}" class="tide-option tide-option--${value}">${levelMark(waterline)}<span>${label}</span></label>`
  ).join('');
  const notes = levels.map(({ value, title, note }) =>
    `<div class="tide-state tide-state--${value}"><strong>${title}</strong><p id="${prefix}-${value}-note">${note}</p></div>`
  ).join('');
  return `<fieldset class="tide-tool" style="--tide-land:url(#${prefix}-land); --tide-sand:url(#${prefix}-sand)">
    <legend class="tide-visually-hidden">지도에 표시할 물높이</legend>
    ${radios}
    <div class="tide-layout">
      <div class="tide-controls"><div class="tide-switches">${switches}</div></div>
      <div class="tide-notes">${notes}</div>
      <figure class="tide-chart">
        <div class="tide-chart-frame">${tideChart(mapMarkup, prefix)}</div>
        <figcaption>국화도 조석 원리도 <span aria-hidden="true">·</span> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">해안선 © OpenStreetMap 기여자</a></figcaption>
      </figure>
      <div class="tide-sources">
        <p>북쪽 바닷길(GH7) 곁에는 조개껍질이 쌓여 이룬 해변(GH8)이 있습니다.</p>
        <a href="${sources.geography[1]}" target="_blank" rel="noopener">화성국가지질공원 지오트레일</a>
        <p>세 물높이는 조석의 원리를 보여 줍니다. 방문할 날의 물때는 국립해양조사원에서, 통행 여부는 현장에서 확인하세요.</p>
        <a href="${sources.forecast[1]}" target="_blank" rel="noopener">국립해양조사원에서 물때 보기</a>
      </div>
    </div>
  </fieldset>`;
}

export function tideReading(mapMarkup) {
  return `<details class="tide-reading"><summary>물높이를 바꾸며 두 바닷길 살펴보기</summary>${tideExplore(mapMarkup, 'tide-read')}</details>`;
}
