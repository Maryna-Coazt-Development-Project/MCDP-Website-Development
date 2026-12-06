document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());

  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.main-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? '×' : '☰';
    });
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
      nav.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = '☰';
    }));
  }

  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });
    revealEls.forEach(el => observer.observe(el));
  } else revealEls.forEach(el => el.classList.add('is-visible'));

  // XO / Tic-Tac-Toe
  const cells = [...document.querySelectorAll('.xo-cell')];
  if (cells.length) {
    const status = document.getElementById('xo-status');
    const reset = document.getElementById('xo-reset');
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    let board, player, active;
    function startXO() {
      board = Array(9).fill(''); player = 'X'; active = true;
      cells.forEach(cell => { cell.textContent = ''; cell.disabled = false; cell.classList.remove('winner'); });
      status.textContent = "Player X's turn";
    }
    function playXO(index) {
      if (!active || board[index]) return;
      board[index] = player; cells[index].textContent = player; cells[index].disabled = true;
      const line = wins.find(combo => combo.every(i => board[i] === player));
      if (line) {
        active = false; status.textContent = `Player ${player} wins!`;
        line.forEach(i => cells[i].classList.add('winner'));
        cells.forEach(c => c.disabled = true);
      } else if (board.every(Boolean)) {
        active = false; status.textContent = "It's a draw!";
      } else {
        player = player === 'X' ? 'O' : 'X';
        status.textContent = `Player ${player}'s turn`;
      }
    }
    cells.forEach(cell => cell.addEventListener('click', () => playXO(Number(cell.dataset.cell))));
    reset.addEventListener('click', startXO);
    startXO();
  }

  // Snake
  const canvas = document.getElementById('snake-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d'), size = 16, tile = canvas.width / size;
    const scoreEl = document.getElementById('snake-score'), statusEl = document.getElementById('snake-status');
    const startBtn = document.getElementById('snake-start');
    let snake, dir, nextDir, food, score, timer, running;
    function randomFood() {
      let p;
      do { p = {x: Math.floor(Math.random()*size), y: Math.floor(Math.random()*size)}; }
      while (snake.some(s => s.x === p.x && s.y === p.y));
      return p;
    }
    function draw() {
      ctx.fillStyle = '#0e1621'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle = '#c5a45b'; ctx.beginPath(); ctx.arc(food.x*tile+tile/2, food.y*tile+tile/2, tile*.3, 0, Math.PI*2); ctx.fill();
      snake.forEach((part,i) => {
        ctx.fillStyle = i === 0 ? '#e0c47f' : '#71869d';
        ctx.fillRect(part.x*tile+1, part.y*tile+1, tile-2, tile-2);
      });
    }
    function finish() { running = false; clearInterval(timer); statusEl.textContent = 'Game over — press Start to try again'; }
    function tick() {
      dir = nextDir;
      const head = {x:snake[0].x+dir.x, y:snake[0].y+dir.y};
      const ate = head.x === food.x && head.y === food.y;
      if (head.x<0 || head.x>=size || head.y<0 || head.y>=size || snake.slice(0, ate ? undefined : -1).some(p=>p.x===head.x&&p.y===head.y)) return finish();
      snake.unshift(head);
      if (ate) { score++; scoreEl.textContent=score; food=randomFood(); }
      else snake.pop();
      draw();
    }
    function start() {
      clearInterval(timer); snake=[{x:8,y:8},{x:7,y:8},{x:6,y:8}]; dir={x:1,y:0}; nextDir={x:1,y:0}; score=0; running=true;
      scoreEl.textContent='0'; statusEl.textContent='Playing'; food=randomFood(); draw(); timer=setInterval(tick,145);
    }
    function change(d) {
      const dirs={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
      const n=dirs[d]; if (!n || !running || (n.x===-dir.x && n.y===-dir.y)) return; nextDir=n;
    }
    startBtn.addEventListener('click',start);
    document.querySelectorAll('[data-dir]').forEach(b=>b.addEventListener('click',()=>change(b.dataset.dir)));
    document.addEventListener('keydown',e=>{
      const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'};
      if (keys[e.key] && canvas.isConnected) { e.preventDefault(); change(keys[e.key]); }
    });
    snake=[{x:8,y:8},{x:7,y:8},{x:6,y:8}]; dir={x:1,y:0}; food={x:11,y:8}; score=0; running=false; draw();
  }
});
