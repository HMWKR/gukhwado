const teams = [
  {
    id: 'leaders', label: '마을 리더층', extent: '국화도에서 매박섬까지',
    heading: '섬을 감싸는 두 길',
    body: '마을이장과 어촌계장 등이 참여한 팀은 국화도와 북쪽 매박섬을 그렸습니다. 섬 바깥을 도는 둘레길과 집 사이의 마을안길을 두 겹으로 표현했고, 세 팀 중 가장 다양한 시설을 표시했습니다.'
  },
  {
    id: 'elders', label: '고령층', extent: '국화항 일대',
    heading: '크게 그린 부두',
    body: '고령층 팀의 그림에서는 포구와 마을이 중심이 됩니다. 선착장과 배에서 짐을 내리는 물양장을 크게 그렸고, 바다 위 좌대 낚시터까지 담았습니다.'
  },
  {
    id: 'women', label: '여성 중심 팀', extent: '본섬과 남북의 두 바닷길',
    heading: '물이 빠지면 이어지는 세 섬',
    body: '여성 주민이 주로 참여한 팀은 북쪽 매박섬과 남쪽 도지섬을 모두 그렸습니다. 썰물에 드러나는 갯벌을 본섬과 이어, 마을에서 바다로 뻗는 생활공간을 한 그림에 담았습니다.'
  }
];

const article = 'https://www.jkila.org/archive/view_article?pid=jkila-51-3-122';

export function harborExplore(mapMarkup, prefix = 'harbor') {
  const controls = teams.map(({id}, i) => `<input class="harbor-radio" type="radio" name="${prefix}-team" id="${prefix}-${id}" value="${id}" aria-describedby="${prefix}-note-${id}"${i === 0 ? ' checked' : ''}>`).join('');
  const labels = teams.map(({id, label}) => `<label class="harbor-tab" data-team="${id}" for="${prefix}-${id}">${label}</label>`).join('');
  const legends = teams.map(({id, extent}) => `<span data-for-team="${id}">${extent}</span>`).join('');
  const notes = teams.map(({id, heading, body}) => `<div class="harbor-note" data-for-team="${id}" id="${prefix}-note-${id}"><strong>${heading}</strong><p>${body}</p></div>`).join('');

  return `<fieldset class="harbor-explore">
    <legend class="harbor-sr">그림지도를 그린 주민 팀 선택</legend>
    ${controls}
    <div class="harbor-layout">
      <div class="harbor-tabs">${labels}</div>
      <figure class="harbor-plate">
        ${mapMarkup}
        <figcaption class="harbor-map-key">${legends}</figcaption>
      </figure>
      <div class="harbor-margin">
        ${notes}
        <p class="harbor-shared">세 팀 모두 경로당, 선착장, 물양장을 지도에 남겼습니다.</p>
      </div>
      <p class="harbor-provenance">화성시의 2019년 자료에 실린 주민 그림지도의 범위를 해안선 개요도에 옮겼습니다. 점선은 본섬과 두 부속섬의 연결 방향을 나타냅니다.
        <span><a href="${article}" target="_blank" rel="noopener">연구 원문 · 4.1절, 그림 4, 표 5</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">해안선 © OpenStreetMap contributors</a></span>
      </p>
    </div>
  </fieldset>`;
}

export function harborReading(mapMarkup) {
  return `<details class="harbor-reading chapter-fallback">
    <summary>주민 세 팀의 포구 지도 펼쳐 보기</summary>
    ${harborExplore(mapMarkup, 'harbor-read')}
  </details>`;
}
