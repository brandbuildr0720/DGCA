// DGCA Prep - Main JS

// Progress Tracking
const Progress = {
  get(key) {
    try { return JSON.parse(localStorage.getItem('dgca_' + key) || '{}'); } catch { return {}; }
  },
  set(key, val) {
    try { localStorage.setItem('dgca_' + key, JSON.stringify(val)); } catch {}
  },
  markChapter(subject, chapter) {
    const prog = this.get('progress');
    if (!prog[subject]) prog[subject] = {};
    prog[subject][chapter] = true;
    this.set('progress', prog);
    this.updateUI();
  },
  getSubjectPct(subject, total) {
    const prog = this.get('progress');
    if (!prog[subject]) return 0;
    return Math.round((Object.keys(prog[subject]).length / total) * 100);
  },
  updateUI() {
    const prog = this.get('progress');
    const subjects = {
      nav: 14, met: 12, regs: 11, tech: 13, rtr: 8
    };
    let totalDone = 0, totalChaps = 0;
    Object.entries(subjects).forEach(([subj, total]) => {
      totalChaps += total;
      const done = prog[subj] ? Object.keys(prog[subj]).length : 0;
      totalDone += done;
      const pct = Math.round((done / total) * 100);
      const bar = document.getElementById('bar-' + subj);
      const label = document.getElementById('pct-' + subj);
      if (bar) bar.style.width = pct + '%';
      if (label) label.textContent = pct + '%';
    });
    const overall = Math.round((totalDone / totalChaps) * 100);
    const overallBar = document.getElementById('overall-bar');
    const overallPct = document.getElementById('overall-pct');
    if (overallBar) overallBar.style.width = overall + '%';
    if (overallPct) overallPct.textContent = overall + '%';
  }
};

// Mobile menu
function toggleMenu() {
  const menu = document.getElementById('mobile-menu');
  if (menu) menu.classList.toggle('open');
}

// Tab switching
function showTab(tabId, groupId) {
  const group = document.getElementById(groupId);
  if (!group) return;
  group.querySelectorAll('.tab-panel').forEach(p => p.style.display = 'none');
  group.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  const panel = document.getElementById(tabId);
  if (panel) panel.style.display = 'block';
  event.target.classList.add('active');
}

// Chapter navigation
let currentChapter = 0;
let chapters = [];

function loadChapter(idx) {
  if (!chapters.length) return;
  currentChapter = idx;
  chapters.forEach((ch, i) => {
    const item = document.getElementById('chap-nav-' + i);
    if (item) {
      item.classList.toggle('active', i === idx);
    }
  });
  const content = document.getElementById('chapter-content');
  if (content && chapters[idx]) {
    content.innerHTML = chapters[idx].html;
    const title = document.getElementById('content-title');
    if (title) title.textContent = chapters[idx].title;
  }
  // Scroll to top
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function markDone(subject, chapterIdx) {
  Progress.markChapter(subject, 'ch' + chapterIdx);
  const item = document.getElementById('chap-nav-' + chapterIdx);
  if (item) {
    const num = item.querySelector('.chapter-num');
    if (num) { num.textContent = '✓'; num.style.color = 'var(--success)'; }
    item.classList.add('chapter-done');
  }
  // Auto-advance
  if (currentChapter < chapters.length - 1) {
    setTimeout(() => loadChapter(currentChapter + 1), 400);
  }
}

// Quiz Engine
class QuizEngine {
  constructor(questions, subject) {
    this.questions = this.shuffle([...questions]);
    this.subject = subject;
    this.current = 0;
    this.score = 0;
    this.answers = [];
    this.timeLeft = 60;
    this.timer = null;
    this.answered = false;
  }

  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  start() {
    this.renderQuestion();
    this.startTimer();
  }

  startTimer() {
    this.timeLeft = 60;
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.timeLeft--;
      this.updateTimer();
      if (this.timeLeft <= 0) {
        clearInterval(this.timer);
        if (!this.answered) this.selectAnswer(-1);
      }
    }, 1000);
  }

  updateTimer() {
    const el = document.getElementById('quiz-timer');
    if (!el) return;
    const m = Math.floor(this.timeLeft / 60);
    const s = this.timeLeft % 60;
    el.textContent = m + ':' + String(s).padStart(2, '0');
    el.className = 'timer';
    if (this.timeLeft <= 10) el.classList.add('danger');
    else if (this.timeLeft <= 20) el.classList.add('warning');
  }

  renderQuestion() {
    this.answered = false;
    const q = this.questions[this.current];

    const pct = Math.round(((this.current) / this.questions.length) * 100);
    const pb = document.getElementById('quiz-progress-bar');
    const qn = document.getElementById('quiz-qnum');
    if (pb) pb.style.width = pct + '%';
    if (qn) qn.textContent = `Q ${this.current + 1} / ${this.questions.length}`;

    const opts = q.options.map((opt, i) => `
      <div class="option" onclick="quizEngine.selectAnswer(${i})" id="opt-${i}">
        <span class="option-letter">${'ABCD'[i]}</span>
        <span>${opt}</span>
      </div>
    `).join('');

    document.getElementById('question-area').innerHTML = `
      <div class="question-card">
        <div class="question-num">QUESTION ${this.current + 1} · ${this.subject.toUpperCase()}</div>
        <div class="question-text">${q.question}</div>
        <div class="options" id="options-container">${opts}</div>
        <div class="explanation" id="explanation-box">
          <strong>Explanation:</strong> ${q.explanation || 'No explanation available.'}
        </div>
      </div>
    `;
  }

  selectAnswer(idx) {
    if (this.answered) return;
    this.answered = true;
    clearInterval(this.timer);
    const q = this.questions[this.current];
    this.answers.push({ q: q.question, chosen: idx, correct: q.correct });

    const opts = document.querySelectorAll('.option');
    opts.forEach((opt, i) => {
      opt.style.pointerEvents = 'none';
      if (i === q.correct) opt.classList.add('correct');
      else if (i === idx && idx !== q.correct) opt.classList.add('incorrect');
    });

    if (idx === q.correct) this.score++;

    const expBox = document.getElementById('explanation-box');
    if (expBox) expBox.classList.add('show');

    // Show next button
    const nextBtn = document.getElementById('next-btn');
    if (nextBtn) {
      nextBtn.style.display = 'inline-flex';
      nextBtn.textContent = this.current < this.questions.length - 1 ? '→ Next Question' : '🏁 View Results';
    }
  }

  next() {
    this.current++;
    if (this.current >= this.questions.length) {
      this.showResults();
    } else {
      this.renderQuestion();
      this.startTimer();
      const nextBtn = document.getElementById('next-btn');
      if (nextBtn) nextBtn.style.display = 'none';
    }
  }

  showResults() {
    clearInterval(this.timer);
    const pct = Math.round((this.score / this.questions.length) * 100);
    const pass = pct >= 70;
    const container = document.getElementById('question-area');
    container.innerHTML = `
      <div class="results-card">
        <div class="result-score">${pct}%</div>
        <div class="result-label">${this.score} / ${this.questions.length} correct answers</div>
        <div class="result-pass ${pass ? 'pass' : 'fail'}">${pass ? '✈ PASS — Above 70%' : '✗ FAIL — Below 70%'}</div>
        <div style="color:var(--text-muted);font-size:0.85rem;margin-bottom:2rem;">
          ${pass ? 'Great job! Keep practicing to maintain consistency.' : 'Keep studying. You need 70% to pass DGCA exams.'}
        </div>
        <div style="display:flex;gap:1rem;justify-content:center;flex-wrap:wrap;">
          <button class="btn btn-primary" onclick="location.reload()">↻ Try Again</button>
          <a href="../index.html" class="btn btn-outline">← Back to Home</a>
        </div>
        <div style="margin-top:2rem;text-align:left;">
          <div style="font-family:'Orbitron',monospace;font-size:0.75rem;letter-spacing:2px;color:var(--accent);margin-bottom:1rem;text-transform:uppercase;">Answer Review</div>
          ${this.answers.map((a, i) => `
            <div style="padding:0.8rem;border:1px solid ${a.chosen === a.correct ? 'rgba(0,255,136,0.2)' : 'rgba(255,68,68,0.2)'};border-radius:6px;margin-bottom:0.5rem;font-size:0.82rem;color:var(--text-muted);">
              <span style="color:${a.chosen === a.correct ? 'var(--success)' : 'var(--danger)'};">${a.chosen === a.correct ? '✓' : '✗'}</span>
              Q${i + 1}: ${a.q.substring(0, 80)}${a.q.length > 80 ? '...' : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
    document.getElementById('next-btn').style.display = 'none';
    document.getElementById('quiz-timer').textContent = '--';
    // Save score
    const scores = Progress.get('scores') || {};
    if (!scores[this.subject]) scores[this.subject] = [];
    scores[this.subject].push({ pct, date: new Date().toISOString() });
    Progress.set('scores', scores);
  }
}

let quizEngine;

function startQuiz(subject, questionsArray) {
  quizEngine = new QuizEngine(questionsArray, subject);
  quizEngine.start();
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  Progress.updateUI();
});
