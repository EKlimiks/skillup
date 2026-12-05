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
  return {tiles,blank,moves:0,history:[]};
}
const LANDSCAPE='<rect width="300" height="300" fill="#192943"/><path d="M0 75 Q50 0 120 55T300 20V100H0" fill="#356079"/><circle cx="196" cy="69" r="36" fill="#ffd38d"/><path d="M0 140 68 64 145 146 179 110 252 54 300 92V238H0" fill="#a2c9bd"/><path d="m68 64 77 82-33 42-50-99-31 16Z M252 54l48 38v58l-46-76-24 23Z" fill="#528588"/><path d="M0 169 Q60 125 116 171T222 147Q262 133 300 155V300H0" fill="#296463"/><path d="M174 151Q85 185 155 204T75 300H0Q168 240 110 212T174 151" fill="#95deda"/><g fill="#153e43"><path d="m8 171 18-51 18 51h-10l13 22H5l13-22z M210 190l14-42 14 42h-7l10 17h-36l11-17z M46 258l17-49 17 49h-8l12 20H43l12-20z"/></g><g fill="#f3d9b4"><circle cx="32" cy="30" r="3"/><circle cx="118" cy="21" r="2"/><circle cx="273" cy="31" r="3"/></g>';
function mosaicPanel(r){
  const won=r.tiles.every((tile,i)=>tile===i),neighbors=mosaicNeighbors(r.blank);
  const cells=r.tiles.map((tile,i)=>{
    if(tile===8)return '<span class="mosaic-space" aria-label="Свободная клетка"></span>';
    return `<button data-slide="${i}" aria-label="Фрагмент из строки ${Math.floor(tile/3)+1}, столбца ${tile%3+1}" ${won||!neighbors.includes(i)?'disabled':''}><svg aria-hidden="true" viewBox="${tile%3*100} ${Math.floor(tile/3)*100} 100 100"><use href="#mosaic-art"/></svg></button>`;
  }).join('');
  return `<figure class="mosaic-sample"><svg viewBox="0 0 300 300" role="img" aria-label="Горы и река, пустая клетка справа внизу"><defs><g id="mosaic-art">${LANDSCAPE}</g></defs><use href="#mosaic-art"/><rect x="200" y="200" width="100" height="100" fill="var(--card2)"/></svg><figcaption>Образец</figcaption></figure>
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
