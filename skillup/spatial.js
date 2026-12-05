/* Восемь фрагментов одного рисунка с пустой клеткой справа внизу. */
function mosaicNeighbors(blank){
  return [blank-3,blank+3,blank%3 ? blank-1 : -1,blank%3<2 ? blank+1 : -1].filter(i=>i>=0 && i<9);
}
function newMosaic(){
  const tiles=Array.from({length:9},(_,i)=>i);
  let blank=8,previous=-1;
  for(let i=0;i<32;i++){
    const choices=mosaicNeighbors(blank).filter(n=>n!==previous);
    const next=choices[Math.floor(Math.random()*choices.length)];
    [tiles[next],tiles[blank]]=[tiles[blank],tiles[next]];
    previous=blank;blank=next;
  }
  if(tiles.every((tile,i)=>tile===i)){
    const next=mosaicNeighbors(blank)[0];
    [tiles[next],tiles[blank]]=[tiles[blank],tiles[next]];
  }
  return {tiles,blank,moves:0,history:[],scene:S.arcade?.mosaic ? ((S.arcade.mosaic.scene||0)+1)%MOSAICS.length : 0};
}
const LANDSCAPE='<rect width="300" height="300" fill="#192943"/><path d="M0 75 Q50 0 120 55T300 20V100H0" fill="#356079"/><circle cx="196" cy="69" r="36" fill="#ffd38d"/><path d="M0 140 68 64 145 146 179 110 252 54 300 92V238H0" fill="#a2c9bd"/><path d="m68 64 77 82-33 42-50-99-31 16Z M252 54l48 38v58l-46-76-24 23Z" fill="#528588"/><path d="M0 169 Q60 125 116 171T222 147Q262 133 300 155V300H0" fill="#296463"/><path d="M174 151Q85 185 155 204T75 300H0Q168 240 110 212T174 151" fill="#95deda"/><g fill="#153e43"><path d="m8 171 18-51 18 51h-10l13 22H5l13-22z M210 190l14-42 14 42h-7l10 17h-36l11-17z M46 258l17-49 17 49h-8l12 20H43l12-20z"/></g><g fill="#f3d9b4"><circle cx="32" cy="30" r="3"/><circle cx="118" cy="21" r="2"/><circle cx="273" cy="31" r="3"/></g>';
const MOSAICS=[
  ['Горы и река',LANDSCAPE],
  ['Маяк','<rect width="300" height="300" fill="#708da9"/><circle cx="66" cy="64" r="37" fill="#ffe2a0"/><path d="M0 128 Q64 106 133 131T300 109V300H0" fill="#256875"/><path d="M0 216 85 165 174 145 241 172 300 151V300H0" fill="#303e4b"/><path d="m138 168 17-109h28l15 109Z" fill="#faf2d6"/><path d="m146 120 4-24h39l4 24Z M149 71h39V54h-39Z" fill="#d8634a"/><path d="m145 55 24-19 25 19Z" fill="#243340"/><path d="M9 155 q36-14 66 0m-49 14 29-4m160-43 50-8m-158 92 44-13m59-158 9-5 10 5" fill="none" stroke="#e1dec2" stroke-width="4"/>'],
  ['Кольца Сатурна','<rect width="300" height="300" fill="#221b43"/><g fill="#e9ddff"><circle cx="23" cy="41" r="3"/><circle cx="115" cy="26" r="4"/><circle cx="202" cy="63" r="2"/><circle cx="42" cy="181" r="3"/><circle cx="169" cy="272" r="2"/></g><circle cx="44" cy="239" r="28" fill="#818bcc"/><circle cx="267" cy="30" r="18" fill="#f3a5bd"/><g transform="rotate(-27 150 151)"><ellipse cx="150" cy="151" rx="146" ry="33" fill="none" stroke="#d7a2c6" stroke-width="13"/><circle cx="150" cy="151" r="67" fill="#edb980"/><path d="M87 128q59 23 128 3l2 18q-67 16-134-4Z" fill="#d78c75"/><path d="M5 151a145 33 0 0 0 290 0" fill="none" stroke="#ffe0a6" stroke-width="9"/></g>'],
  ['Бумажный кораблик','<rect width="300" height="300" fill="#cee2da"/><circle cx="235" cy="52" r="30" fill="#e5a56d"/><path d="M0 74q23-32 48-8 12-8 27 9ZM110 43q22-23 42-1Z" fill="#fff5df"/><path d="M0 148q61-35 133-3t167-1v156H0" fill="#559694"/><path d="m30 149 126-75 114 76-73 47-101-7Z" fill="#fff3cd"/><path d="m30 149 107 15 19-90Z" fill="#dfb784"/><path d="m137 164 133-14-73 47Z" fill="#c88a6b"/><path d="M0 218q54-25 115 0t185 0v82H0" fill="#276879"/><path d="M17 250q34-18 66-4m63 12q40-20 72-8m12-58 49-7" fill="none" stroke="#9cd0c1" stroke-width="5"/>'],
  ['Воздушный шар','<rect width="300" height="300" fill="#9acddd"/><path d="M0 73q18-28 37-15 17-21 39 15Zm210 20q20-26 40-12 17-15 31 12Z" fill="#fff3dc"/><path d="M91 83a59 59 0 1 1 118 0q-4 36-49 80h-20Q99 119 91 83Z" fill="#de6957"/><path d="M147 24q-43 70-3 138h13q34-85-7-138Z" fill="#ffcc75"/><path d="m139 161 6 22m16-22-6 22" stroke="#46394b" stroke-width="3"/><path d="M136 180h28l-5 17h-18Z" fill="#784c45"/><path d="M0 222q70-73 153 0t147-13v91H0" fill="#699486"/><path d="M0 262q90-56 169-10t131-15v63H0" fill="#356d6b"/>'],
  ['Пустыня','<rect width="300" height="300" fill="#eaaf91"/><circle cx="194" cy="68" r="35" fill="#fff1b1"/><path d="M0 143Q96 88 166 119t134 0v181H0" fill="#d58d62"/><path d="M0 183q92-47 192 0t108 0v117H0" fill="#f0bd76"/><path d="M0 275q109-87 201-39t99 1v63H0" fill="#c57650"/><g stroke="#386861" stroke-linecap="round" fill="none"><path d="M76 190V76m0 73q-29 0-29-25v-14m29 19q26 0 26-28V92" stroke-width="15"/><path d="M238 181v-42m0 28q-13-1-13-14" stroke-width="9"/></g><path d="m15 50 11-5 8 6m83-15 8-5 9 4m12 179 28-5m-88 65 34-8" fill="none" stroke="#915f53" stroke-width="3"/>'],
];
function mosaicPanel(r){
  const scene=MOSAICS[r.scene]||MOSAICS[0];
  const options=MOSAICS.map(([title],i)=>`<option value="${i}" ${scene===MOSAICS[i]?'selected':''}>${title}</option>`).join('');
  const won=r.tiles.every((tile,i)=>tile===i),neighbors=mosaicNeighbors(r.blank);
  const cells=r.tiles.map((tile,i)=>{
    if(tile===8)return '<span class="mosaic-space" aria-label="Свободная клетка"></span>';
    return `<button data-slide="${i}" aria-label="Фрагмент из строки ${Math.floor(tile/3)+1}, столбца ${tile%3+1}" ${won||!neighbors.includes(i)?'disabled':''}><svg aria-hidden="true" viewBox="${tile%3*100} ${Math.floor(tile/3)*100} 100 100"><use href="#mosaic-art"/></svg></button>`;
  }).join('');
  return `<label class="mosaic-choice">Рисунок <select id="mosaic-scene">${options}</select></label><figure class="mosaic-sample"><svg viewBox="0 0 300 300" role="img" aria-label="${scene[0]}, пустая клетка справа внизу"><defs><g id="mosaic-art">${scene[1]}</g></defs><use href="#mosaic-art"/><rect x="200" y="200" width="100" height="100" fill="var(--card2)"/></svg><figcaption>Образец</figcaption></figure>
    <div class="mosaic-board">${cells}</div><p role="status">${won?'Пейзаж собран! ':''}Ходов: ${r.moves}.</p>
    ${won?nextRound('Перемешать снова'):'<button class="btn btn--ghost" id="slide-undo" '+(!r.history.length?'disabled':'')+'>Отменить ход</button>'}`;
}
function slideTile(r,i){
  [r.tiles[r.blank],r.tiles[i]]=[r.tiles[i],r.tiles[r.blank]];
  r.blank=i;
}

/* Четыре поворота соединяют левый источник и правый приёмник. */
function newMirrors(){
  const [start,middle,end]=shuffledIndices(5);
  const left=1, right=2+Math.floor(Math.random()*2);
  const layout=Array(25).fill(null);
  const up=middle<start,down=end>middle;
  layout[start*5+left]=layout[middle*5+left]=up?'/':'\\';
  layout[middle*5+right]=layout[end*5+right]=down?'\\':'/';
  const r={start,end,layout,moves:0};
  // Меняем сразу несколько отражений. Первое ведёт от следующего зеркала.
  for(const i of [start*5+left,middle*5+right,end*5+right]){
    layout[i]=layout[i]==='/'?'\\':'/';
  }
  return r;
}
function mirrorRay(r){
  let x=-1,y=r.start,dx=1,dy=0;
  const points=[`0,${10+20*y}`],visited=new Set();
  while(true){
    x+=dx;y+=dy;
    if(x<0 || x>4 || y<0 || y>4){
      points.push([Math.min(100,Math.max(0,10+20*x)),Math.min(100,Math.max(0,10+20*y))].join(','));
      return {points,won:x===5 && y===r.end};
    }
    const step=[x,y,dx,dy].join(',');
    if(visited.has(step))return {points,won:false};
    visited.add(step);
    const mirror=r.layout[5*y+x];
    if(!mirror)continue;
    points.push(`${10+20*x},${10+20*y}`);
    if(mirror==='/')[dx,dy]=[-dy,-dx];
    else [dx,dy]=[dy,dx];
  }
}
function mirrorsPanel(r){
  const ray=mirrorRay(r);
  const cells=r.layout.map((mirror,i)=>{
    if(!mirror)return '<span></span>';
    const path=mirror==='/'?'M4 16L16 4':'M4 4L16 16';
    return `<button data-mirror="${i}" aria-label="Зеркало, ряд ${Math.floor(i/5)+1}, столбец ${i%5+1}, наклон ${mirror==='/'?'вправо':'влево'}" ${ray.won?'disabled':''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${path}"/></svg></button>`;
  }).join('');
  return `<div class="mirror-board"><div class="mirror-grid">${cells}</div><svg class="beam" viewBox="0 0 100 100" aria-hidden="true"><polyline points="${ray.points.join(' ')}"/><circle cx="1" cy="${10+20*r.start}" r="2"/><circle class="receiver" cx="98" cy="${10+20*r.end}" r="3"/></svg></div>
    <p role="status">${ray.won?'Луч попал в приёмник!':'Точка слева — источник. Кольцо справа — приёмник.'} Поворотов: ${r.moves}.</p>${ray.won?nextRound('Новая схема'):''}`;
}
function bindSpatial(on,r,refresh){
  on('#mosaic-scene','change',event=>{
    const index=Number(event.target.value);
    if(MOSAICS[index]){r.scene=index;refresh('#mosaic-scene');}
  });
  document.querySelectorAll('[data-slide]').forEach(button=>button.onclick=()=>{
    const i=Number(button.dataset.slide);
    if(!mosaicNeighbors(r.blank).includes(i))return;
    const old=r.blank;r.history.push(old);slideTile(r,i);r.moves++;
    refresh(r.tiles.every((t,j)=>t===j)?'#puzzle-new':'[data-slide="'+old+'"]');
  });
  on('#slide-undo','click',()=>{if(r.history.length){slideTile(r,r.history.pop());r.moves--;refresh('[data-slide]:not(:disabled)');}});
  document.querySelectorAll('[data-mirror]').forEach(button=>button.onclick=()=>{
    const i=Number(button.dataset.mirror);
    r.layout[i]=r.layout[i]==='/'?'\\':'/';r.moves++;
    refresh(mirrorRay(r).won?'#puzzle-new':'[data-mirror="'+i+'"]');
  });
}
