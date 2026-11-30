// Mobile web overlay. Feed the same physical keys as the keyboard P1 bindings.
(() => {
  const canvas = document.getElementById('canvas');
  const panel = document.createElement('div');
  panel.id = 'touch-controls';
  panel.innerHTML = `<div class="touch-move" aria-label="이동 스틱"><div class="touch-ring"><div class="touch-knob"></div></div></div>
    <div class="touch-actions" role="group" aria-label="공격">
      <button data-key="u" type="button">기술</button><button data-key="i" type="button">필살기</button>
      <button data-key="j" type="button">주먹</button><button data-key="k" type="button">발차기</button>
    </div>`;
  const move = panel.querySelector('.touch-move');
  const ring = panel.querySelector('.touch-ring');
  const knob = panel.querySelector('.touch-knob');
  const held = new Set();
  const buttons = new Map();
  let stick = null, baseX = 0, baseY = 0;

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
    vector(dx,dy,radius);
  }
  function rest() {
    stick=null; baseX=baseY=0; move.classList.remove('held');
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
      move.setPointerCapture(e.pointerId); stick=e.pointerId;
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
