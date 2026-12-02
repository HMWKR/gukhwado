const choices = [
  { value: 'south', label: '남쪽 크게', detail: '도지섬 풀등의 둥근 조약돌 사이에 조개껍질 조각이 섞여 있습니다.' },
  { value: 'both', label: '함께 보기', detail: '' },
  { value: 'north', label: '북쪽 크게', detail: '매박섬 쪽 해변에는 얇은 조개껍질과 부서진 파편이 겹겹이 쌓여 있습니다.' },
];

// The stage already owns both video players. These controls only change the view.
export function coastExplore() {
  const buttons = choices.map(({value, label}) =>
    `<button type="button" data-coast-focus="${value}" aria-controls="media-frame" aria-pressed="${value === 'both'}">${label}</button>`
  ).join('');
  const notes = choices.filter(choice => choice.detail).map(({value, detail}) =>
    `<span class="coast-note-${value}">${detail}</span>`
  ).join('');
  return `<div id="coast-live" role="group" aria-label="남북 해안 비교" hidden>
    <p class="coast-live-notes" aria-live="polite" aria-atomic="true">${notes}</p>
    <div class="coast-live-choices">${buttons}</div>
  </div>`;
}

export function coastReading(visuals) {
  const prefix = 'coast-read';
  const radios = choices.map(({value}) => {
    const state = value === 'both' ? ' checked' : ` aria-describedby="${prefix}-note-${value}"`;
    return `<input class="coast-read-radio" type="radio" id="${prefix}-${value}" name="${prefix}" value="${value}"${state}>`;
  }).join('');
  const labels = choices.map(({value, label}) =>
    `<label for="${prefix}-${value}">${label}</label>`
  ).join('');
  const notes = choices.filter(choice => choice.detail).map(({value, detail}) =>
    `<p id="${prefix}-note-${value}" class="coast-note-${value}">${detail}</p>`
  ).join('');
  return `<fieldset class="coast-reading chapter-fallback">
    <legend>남북 해안의 조가비 비교</legend>
    ${radios}
    <div class="coast-read-choices">${labels}</div>
    <div class="coast-read-pair">
      <figure class="coast-read-south">
        <img src="${visuals.pebbles.poster}" width="1280" height="704" loading="lazy" decoding="async" alt="젖은 조약돌 사이로 작은 조가비가 끼어 있는 모습">
        <figcaption><b>GH3</b><span>남쪽 도지섬 풀등</span></figcaption>
      </figure>
      <figure class="coast-read-north">
        <img src="${visuals.beach.poster}" width="1280" height="704" loading="lazy" decoding="async" alt="부서진 조개껍질과 넓은 껍데기가 차곡차곡 쌓인 바닥">
        <figcaption><b>GH8</b><span>북쪽 매박섬 조개껍질 해변</span></figcaption>
      </figure>
    </div>
    <div class="coast-read-notes" aria-live="polite" aria-atomic="true">${notes}</div>
    <p class="coast-read-credit">화성시 해설을 바탕으로 로컬 AI로 재구성한 영상의 정지 화면</p>
  </fieldset>`;
}
