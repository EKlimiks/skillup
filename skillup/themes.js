const THEMES = {
  violet: ['Фиолетовая','#0c0518','#b794ff'],
  forest: ['Лесная','#091510','#84d8ad'],
  rose: ['Розовая','#291622','#f4accc'],
  night: ['Графит','#121417','#c0c6d0'],
  light: ['Светлая','#f6f7fa','#47568b'],
  sand: ['Песок','#faf3e6','#855719'],
  plum: ['Слива','#23112d','#e7a4ee'],
  amber: ['Янтарь','#20170e','#f8c460'],
  ocean: ['Океан','#091b2b','#6dd6ff'],
};
function applyTheme(id) {
  if (!Object.hasOwn(THEMES,id)) id='violet';
  document.documentElement.dataset.theme=id;
  document.querySelector('meta[name="theme-color"]').content=THEMES[id][1];
}
function themePicker() {
  const active=document.documentElement.dataset.theme;
  return '<fieldset class="theme-picker"><legend>Оформление на этом устройстве</legend>'+Object.entries(THEMES).map(([id,[label,bg,ink]])=>
    '<label><input type="radio" name="theme" value="'+id+'" '+(active===id?'checked':'')+'><i aria-hidden="true" style="background:linear-gradient(125deg,'+bg+' 52%,'+ink+' 52%)"></i>'+label+'</label>').join('')+'</fieldset>';
}
try { applyTheme(localStorage.getItem('skillup.theme')); } catch { applyTheme('violet'); }
