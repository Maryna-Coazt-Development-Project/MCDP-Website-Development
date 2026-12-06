document.addEventListener('DOMContentLoaded', () => {
  const $ = (selector) => document.querySelector(selector);
  document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());

  // Mobile navigation
  const nav = $('.main-nav');
  const menu = $('.menu-toggle');
  if (menu && nav) menu.addEventListener('click', () => {
    nav.classList.toggle('open');
    menu.textContent = nav.classList.contains('open') ? '×' : '☰';
  });

  // Complete English and Malay website text
  const translations = {
    ms: {
      home:'Utama', games:'Permainan', discord:'Discord', development:'Pembangunan', settings:'Tetapan',
      org:'ORGANISASI PEMBANGUNAN BEBAS', heroCopy:'Tempat idea berkembang melalui komuniti, kreativiti dan pembangunan.',
      explore:'Terokai Pembangunan ↗', visitDiscord:'Lawati Discord Kami', motto:'MEMBINA IDEA. MEMBANGUNKAN PELUANG.',
      scroll:'TATAL UNTUK TEROKAI ↓', introduction:'PENGENALAN', built:'Berteraskan <span>pembangunan.</span>',
      introText:'Maryna Coazt Development Project (MCDP) ialah organisasi pembangunan bebas yang memberi tumpuan kepada penciptaan pengalaman digital, platform berguna dan projek berasaskan komuniti.',
      introNote:'Kerja kami disusun mengikut bahagian pembangunan khusus yang mempunyai bidang penciptaan tersendiri.',
      organization:'ORGANISASI', leadership:'Kepimpinan <span>& hala tuju.</span>', exploreMcdp:'TEROKAI MCDP',
      discover:'Kenali apa yang kami <span>lakukan.</span>', gamesDesc:'Main permainan pelayar yang tersedia di laman web.',
      discordDesc:'Kenali komuniti dan peranan pelayan kami.', devDesc:'Kenali bahagian pembangunan dan projek kami.',
      contactText:'Untuk pertanyaan, kemas kini komuniti dan maklumat pembangunan, gunakan saluran rasmi kami.',
      gamesHero:'Permainan <span>& rekreasi.</span>', gamesIntro:'Koleksi ringkas permainan pelayar. Pilih permainan dan cuba cabaran.',
      xoIntro:'Dua pemain bergilir-gilir. Susun tiga tanda sebaris untuk menang.', draws:'SERI',
      newGame:'Permainan Baharu', resetScore:'Set Semula Markah',
      scoreRules:'Menang: +1 mata · Kalah: −1 mata · Seri: 0 mata. Markah disimpan pada peranti ini.',
      snakeIntro:'Kutip titik emas. Elakkan dinding dan badan sendiri.',
      snakeHelp:'Gunakan kekunci anak panah atau butang arah pada telefon.',
      discordHero:'Komuniti <span>Discord kami.</span>',
      discordIntro:'Ruang komuniti untuk komunikasi, moderasi, sokongan dan hiburan.',
      serverHierarchy:'Hierarki <span>pelayan.</span>',
      hierarchyNote:'Panduan ringkas tanggungjawab bagi setiap peranan pelayan.',
      discordCallout:'Lawati pelayan Discord rasmi MCDP untuk pengumuman, perbincangan dan sokongan.',
      devHero:'Idea menjadi <span>projek.</span>',
      devIntro:'Kerja pembangunan kami disusun kepada tiga bahagian dengan fokus dan tanggungjawab tersendiri.',
      devTeams:'Pasukan <span>pembangunan.</span>', underDev:'Ketiga-tiga bahagian kini dalam pembangunan.',
      settingsTitle:'Tetapan <span>laman web.</span>',
      settingsIntro:'Sesuaikan paparan dan fungsi laman web ini. Pilihan anda disimpan pada peranti ini.',
      theme:'Tema paparan', themeDesc:'Pilih penampilan laman web.',
      language:'Bahasa', languageDesc:'Pilih bahasa pilihan anda.',
      navigationButton:'Butang Navigation',
      navigationDesc:'Paparkan butang terapung selepas menatal untuk kembali ke bahagian atas.'
    }
  };

  // Preserve English text and translate every marked element
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.dataset.english = el.innerHTML;
  });

  function applyLanguage(language) {
    localStorage.setItem('mcdp-language', language);
    document.documentElement.lang = language === 'ms' ? 'ms' : 'en';
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      el.innerHTML = language === 'ms' && translations.ms[key]
        ? translations.ms[key] : el.dataset.english;
    });
    document.querySelectorAll('[data-lang-choice]').forEach(button => {
      button.classList.toggle('selected', button.dataset.langChoice === language);
    });
  }

  function applyTheme(theme) {
    document.body.classList.toggle('light', theme === 'light');
    localStorage.setItem('mcdp-theme', theme);
    document.querySelectorAll('[data-theme-choice]').forEach(button => {
      button.classList.toggle('selected', button.dataset.themeChoice === theme);
    });
  }

  applyLanguage(localStorage.getItem('mcdp-language') || 'en');
  applyTheme(localStorage.getItem('mcdp-theme') || 'dark');

  document.querySelectorAll('[data-theme-choice]').forEach(button =>
    button.addEventListener('click', () => applyTheme(button.dataset.themeChoice))
  );
  document.querySelectorAll('[data-lang-choice]').forEach(button =>
    button.addEventListener('click', () => applyLanguage(button.dataset.langChoice))
  );

  // Floating Navigation button
  const navigationEnabled = localStorage.getItem('mcdp-navigation') !== 'false';
  const navigationToggle = $('#navigation-toggle');
  if (navigationToggle) {
    navigationToggle.checked = navigationEnabled;
    navigationToggle.addEventListener('change', () => {
      localStorage.setItem('mcdp-navigation', String(navigationToggle.checked));
      const button = $('.navigation-float');
      if (button) {
        button.hidden = !navigationToggle.checked;
        button.classList.remove('visible');
      }
    });
  }
  if (navigationEnabled) {
    const button = document.createElement('button');
    button.className = 'navigation-float';
    button.type = 'button';
    button.textContent = '↑ Navigation';
    button.setAttribute('aria-label', 'Return to top');
    document.body.appendChild(button);
    button.addEventListener('click', () => window.scrollTo({top:0, behavior:'smooth'}));
    const update = () => button.classList.toggle('visible', window.scrollY > 260 && localStorage.getItem('mcdp-navigation') !== 'false');
    window.addEventListener('scroll', update, {passive:true});
    update();
  }

  // XO game: winner receives +1, opponent receives -1, draw receives 0
  const cells = [...document.querySelectorAll('.xo-cell')];
  if (cells.length) {
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const status = $('#xo-status');
    let board, player, active;
    let scores;
    try {
      scores = JSON.parse(localStorage.getItem('mcdp-xo-scores')) || {X:0,O:0,draw:0};
    } catch {
      scores = {X:0,O:0,draw:0};
    }
    function renderScores() {
      $('#score-x').textContent = scores.X;
      $('#score-o').textContent = scores.O;
      $('#score-draw').textContent = scores.draw;
      localStorage.setItem('mcdp-xo-scores', JSON.stringify(scores));
    }
    function startGame() {
      board = Array(9).fill('');
      player = 'X';
      active = true;
      cells.forEach(cell => {
        cell.textContent = '';
        cell.disabled = false;
        cell.classList.remove('winner');
      });
      status.textContent = "Player X's turn";
    }
    function finishGame(winner, winningLine) {
      active = false;
      if (winner) {
        scores[winner] += 1;
        scores[winner === 'X' ? 'O' : 'X'] -= 1;
        status.textContent = `Player ${winner} wins!`;
        winningLine.forEach(index => cells[index].classList.add('winner'));
      } else {
        scores.draw += 1;
        status.textContent = "It's a draw!";
      }
      cells.forEach(cell => cell.disabled = true);
      renderScores();
    }
    cells.forEach(cell => cell.addEventListener('click', () => {
      const index = Number(cell.dataset.cell);
      if (!active || board[index]) return;
      board[index] = player;
      cell.textContent = player;
      cell.disabled = true;
      const winningLine = wins.find(line => line.every(i => board[i] === player));
      if (winningLine) finishGame(player, winningLine);
      else if (board.every(Boolean)) finishGame(null, []);
      else {
        player = player === 'X' ? 'O' : 'X';
        status.textContent = `Player ${player}'s turn`;
      }
    }));
    $('#xo-reset').addEventListener('click', startGame);
    $('#score-reset').addEventListener('click', () => {
      scores = {X:0,O:0,draw:0};
      renderScores();
      startGame();
    });
    renderScores();
    startGame();
  }

  // Snake game
  const canvas = $('#snake-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const grid = 16, tile = 20;
    const scoreElement = $('#snake-score');
    const statusElement = $('#snake-status');
    let snake, direction, nextDirection, food, score, timer, running = false;

    function placeFood() {
      let position;
      do {
        position = {x:Math.floor(Math.random()*grid), y:Math.floor(Math.random()*grid)};
      } while (snake.some(part => part.x === position.x && part.y === position.y));
      return position;
    }
    function draw() {
      ctx.fillStyle = '#0e1621';
      ctx.fillRect(0,0,320,320);
      ctx.fillStyle = '#c5a45b';
      ctx.fillRect(food.x*tile+5, food.y*tile+5, 10, 10);
      snake.forEach((part,index) => {
        ctx.fillStyle = index === 0 ? '#e0c47f' : '#71869d';
        ctx.fillRect(part.x*tile+1, part.y*tile+1, 18, 18);
      });
    }
    function startSnake() {
      clearInterval(timer);
      snake = [{x:8,y:8},{x:7,y:8},{x:6,y:8}];
      direction = {x:1,y:0};
      nextDirection = {x:1,y:0};
      score = 0;
      scoreElement.textContent = score;
      food = placeFood();
      running = true;
      statusElement.textContent = 'Playing';
      draw();
      timer = setInterval(() => {
        direction = nextDirection;
        const head = {x:snake[0].x+direction.x, y:snake[0].y+direction.y};
        const eating = head.x === food.x && head.y === food.y;
        const body = eating ? snake : snake.slice(0,-1);
        if (head.x<0 || head.x>=grid || head.y<0 || head.y>=grid ||
            body.some(part => part.x===head.x && part.y===head.y)) {
          running = false;
          clearInterval(timer);
          statusElement.textContent = 'Game over';
          return;
        }
        snake.unshift(head);
        if (eating) {
          score++;
          scoreElement.textContent = score;
          food = placeFood();
        } else snake.pop();
        draw();
      },145);
    }
    function changeDirection(name) {
      const directions = {
        up:{x:0,y:-1}, down:{x:0,y:1},
        left:{x:-1,y:0}, right:{x:1,y:0}
      };
      const next = directions[name];
      if (running && next && (next.x !== -direction.x || next.y !== -direction.y)) nextDirection = next;
    }
    $('#snake-start').addEventListener('click', startSnake);
    document.querySelectorAll('[data-dir]').forEach(button =>
      button.addEventListener('click', () => changeDirection(button.dataset.dir))
    );
    document.addEventListener('keydown', event => {
      const keys = {ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'};
      if (keys[event.key]) {
        event.preventDefault();
        changeDirection(keys[event.key]);
      }
    });
    snake = [{x:8,y:8}];
    food = {x:11,y:8};
    draw();
  }
});
