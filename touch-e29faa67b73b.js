// Mobile web overlay. Feed the same physical keys as the keyboard P1 bindings.
(() => {
  const canvas = document.getElementById('canvas');
  const panel = document.createElement('div');
  panel.id = 'touch-controls';
  const actions = [
    ['i','필살기','<path d="m18 2-12 13h8l-2 9 14-16h-9l3-6z"/><path d="m5 2 .8 2.2L8 5l-2.2.8L5 8l-.8-2.2L2 5l2.2-.8z"/>'],
    ['p','도발','<path fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" d="M7 4h13a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-7l-6 5v-5a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z"/><circle cx="8" cy="11" r="1.5"/><circle cx="13.5" cy="11" r="1.5"/><circle cx="19" cy="11" r="1.5"/>'],
    ['j','주먹','<path d="M4 11V7a2 2 0 0 1 4 0v4h1V5a2 2 0 0 1 4 0v6h1V5.7a2 2 0 0 1 4 0v5.5h1V8a2 2 0 0 1 4 0v5.5l-3.7 7H9l-5.5-6a2.3 2.3 0 0 1 .5-3.5Z"/><path d="M9 22h10v3H9z"/>'],
    ['k','발차기','<path d="m16 3 6 2-2.6 8.2 1.4 3.8-4 3-4.2-.7-6.8 1.1c-2.1.3-3.4-.4-3.8-2.1-.2-1 .3-1.8 1.6-2.4l5.5-2.5 4-4.2z"/><path d="m3 22 9.4-1.4 4.6.7 4.6-3.4.8 1.7-5 3.8-5.1-.7L4 24z"/>']
  ];
  const buttonsHtml = actions.map(([key,label,art]) =>
    `<button data-key="${key}" type="button" aria-label="${label}" title="${label}"><svg viewBox="0 0 28 28" aria-hidden="true" focusable="false">${art}</svg></button>`
  ).join('');
  panel.innerHTML = `<div class="touch-move" aria-label="이동 스틱"><div class="touch-ring"><div class="touch-knob"></div></div></div>
    <div class="touch-actions" role="group" aria-label="전투 조작">${buttonsHtml}</div>`;
  const move = panel.querySelector('.touch-move');
  const ring = panel.querySelector('.touch-ring');
  const knob = panel.querySelector('.touch-knob');
  const held = new Set();
  const buttons = new Map();
  let stick = null, baseX = 0, baseY = 0;
  let menuStep = null, combatGesture = false;

  function key(letter, on) {
    if (held.has(letter) === on) return;
    if (on) held.add(letter); else held.delete(letter);
    canvas.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', {
      key:letter, code:'Key'+letter.toUpperCase(), bubbles:true, cancelable:true
    }));
  }
  function vector(dx, dy, radius) {
    const len = Math.hypot(dx, dy);
    for (const [letter, component] of [['a',-dx],['d',dx],['w',-dy],['s',dy]]) {
      const active = held.has(letter);
      key(letter, len > radius*(active ? .17 : .24) && component > len*(active ? .32 : .42));
    }
  }
  function translate(el, x, y) { el.style.transform = 'translate('+x+'px,'+y+'px)'; }
  function steer(e) {
    const rect = move.getBoundingClientRect();
    const radius = ring.offsetWidth * .38;
    const x = e.clientX - rect.left - rect.width/2, y = e.clientY - rect.top - rect.height/2;
    let dx=x-baseX, dy=y-baseY, len=Math.hypot(dx,dy);
    if (len>radius) {
      const slide=(len-radius)*.55/len;
      baseX+=dx*slide; baseY+=dy*slide;
      const bound=radius*.62, scale=Math.min(1,bound/(Math.hypot(baseX,baseY)||1));
      baseX*=scale; baseY*=scale;
      dx=x-baseX; dy=y-baseY; len=Math.hypot(dx,dy);
    }
    const cap=Math.min(1,radius/(len||1));
    translate(ring,baseX,baseY); translate(knob,dx*cap,dy*cap);
    if (combatGesture && window.rfTouchCombat === true) {
      vector(dx,dy,radius);
      return;
    }
    // Latch one cardinal step for the entire tilt. Use the fixed home center
    // for rearming so a drifting ring cannot trigger a second menu step.
    if (combatGesture) { rest(); return; }
    const distance = Math.hypot(x,y);
    if (distance < radius*.23) {
      if (menuStep) key(menuStep,false);
      menuStep=null;
    } else if (!menuStep && distance > radius*.56) {
      menuStep = Math.abs(x)>=Math.abs(y) ? (x<0?'a':'d') : (y<0?'w':'s');
      key(menuStep,true);
    }
  }
  function rest() {
    stick=null; menuStep=null; combatGesture=false; baseX=baseY=0; move.classList.remove('held');
    translate(ring,0,0); translate(knob,0,0);
    for (const k of 'adws') key(k,false);
  }
  function release(id) {
    if (stick===id) rest();
    const b=buttons.get(id);
    if (!b) return;
    buttons.delete(id);
    if (![...buttons.values()].includes(b)) { b.classList.remove('held'); key(b.dataset.key,false); }
  }
  panel.addEventListener('pointerdown', e => {
    const b=e.target.closest('button');
    if ((!b && !move.contains(e.target)) || e.button!==0) return;
    e.preventDefault(); e.stopPropagation(); canvas.focus({preventScroll:true});
    if (b) {
      b.setPointerCapture(e.pointerId); buttons.set(e.pointerId,b);
      b.classList.add('held'); key(b.dataset.key,true);
    } else if (stick===null) {
      move.setPointerCapture(e.pointerId); stick=e.pointerId; combatGesture=window.rfTouchCombat===true;
      move.classList.add('held'); steer(e);
    }
  });
  panel.addEventListener('pointermove', e => { if (e.pointerId===stick) {e.preventDefault(); steer(e);} });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    panel.addEventListener(event, e=>release(e.pointerId));
  }
  panel.addEventListener('contextmenu', e=>e.preventDefault());
  function reset() { rest(); for (const id of [...buttons.keys()]) release(id); }
  window.addEventListener('blur',reset);
  window.addEventListener('pagehide',reset);
  window.addEventListener('resize',reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
  document.body.append(panel);
})();
