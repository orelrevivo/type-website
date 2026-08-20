import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  Keyboard,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Trophy,
  Zap
} from 'lucide-react';
import { desc } from 'drizzle-orm';
import { typingTests } from './db/schema';
import { db, sql } from './lib/db';
import './styles/app.css';

const passages = [
  'Small consistent practice creates effortless speed. Keep your shoulders relaxed, eyes forward, and let every finger return home.',
  'Clarity comes from rhythm. Type lightly, breathe naturally, and focus on the next character instead of correcting the last one.',
  'Great typing is quiet coordination between attention and movement. Build accuracy first, then let speed follow.'
];

const lessons = [
  { id: 'home', title: 'Home row foundation', detail: 'ASDF JKL;', keys: ['A', 'S', 'D', 'F', 'J', 'K', 'L', ';'], time: '4 min', level: 'Beginner' },
  { id: 'reach', title: 'Top row reaches', detail: 'QWERTY UIOP', keys: ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'], time: '6 min', level: 'Beginner' },
  { id: 'flow', title: 'Rhythm & punctuation', detail: 'Flow through real phrases', keys: ['G', 'H', 'V', 'B', 'N', 'M', ',', '.'], time: '8 min', level: 'Intermediate' }
];

const keyboardRows = [
  ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'"],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/']
];

const fingerMap = {
  A: 'left pinky', S: 'left ring', D: 'left middle', F: 'left index',
  G: 'left index', H: 'right index', J: 'right index', K: 'right middle',
  L: 'right ring', ';': 'right pinky', Q: 'left pinky', W: 'left ring',
  E: 'left middle', R: 'left index', T: 'left index', Y: 'right index',
  U: 'right index', I: 'right middle', O: 'right ring', P: 'right pinky',
  Z: 'left pinky', X: 'left ring', C: 'left middle', V: 'left index',
  B: 'left index', N: 'right index', M: 'right index', ',': 'right middle',
  '.': 'right ring', '/': 'right pinky'
};

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('keyflow-theme') || 'light');
  const [view, setView] = useState('practice');
  const [mode, setMode] = useState('time');
  const [duration, setDuration] = useState(60);
  const [wordLimit, setWordLimit] = useState(25);
  const [passage, setPassage] = useState(passages[0]);
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(false);
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [history, setHistory] = useState([]);
  const inputRef = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('keyflow-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!startedAt || finished) return undefined;
    const timer = window.setInterval(() => {
      const next = Math.floor((Date.now() - startedAt) / 1000);
      setElapsed(next);
      if (mode === 'time' && next >= duration) setFinished(true);
    }, 250);
    return () => window.clearInterval(timer);
  }, [startedAt, finished, duration, mode]);

  useEffect(() => {
    if (!finished || !startedAt) return;
    const result = getStats(typed, passage, Math.max(elapsed, 1));
    const record = { ...result, duration: Math.max(elapsed, 1), mode, date: new Date().toISOString() };
    setHistory((current) => [record, ...current].slice(0, 20));
    db.insert(typingTests).values({
      mode: mode === 'time' ? 0 : 1,
      duration: record.duration,
      wpm: record.wpm,
      accuracy: String(record.accuracy)
    }).then(() => {}).catch(() => {});
  }, [finished]);

  useEffect(() => {
    let active = true;
    sql`SELECT mode, duration, wpm, accuracy, created_at FROM typing_tests ORDER BY created_at DESC LIMIT 20`
      .then((rows) => {
        if (active && rows.length) setHistory(rows.map((row) => ({
          wpm: Number(row.wpm),
          accuracy: Number(row.accuracy),
          duration: Number(row.duration),
          mode: Number(row.mode) === 0 ? 'time' : 'words',
          date: row.created_at
        })));
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const stats = useMemo(() => getStats(typed, passage, Math.max(elapsed, 1)), [typed, passage, elapsed]);
  const bestWpm = Math.max(0, ...history.map((item) => item.wpm));
  const averageAccuracy = history.length ? Math.round(history.reduce((sum, item) => sum + item.accuracy, 0) / history.length) : 0;
  const activeChar = typed.length < passage.length ? passage[typed.length] : '';
  const canFinishWords = mode === 'words' && typed.trim().split(/\s+/).filter(Boolean).length >= wordLimit;

  function startTest() {
    setTyped('');
    setElapsed(0);
    setFinished(false);
    setStartedAt(Date.now());
    setPassage(passages[Math.floor(Math.random() * passages.length)]);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  function resetTest() {
    setTyped('');
    setElapsed(0);
    setFinished(false);
    setStartedAt(null);
    inputRef.current?.focus();
  }

  function handleTyping(event) {
    const next = event.target.value;
    if (!startedAt) setStartedAt(Date.now());
    setTyped(next);
    if (mode === 'words' && next.trim().split(/\s+/).filter(Boolean).length >= wordLimit) setFinished(true);
  }

  function getStats(value, target, seconds) {
    const correct = value.split('').reduce((count, char, index) => count + (char === target[index] ? 1 : 0), 0);
    const accuracy = value.length ? Math.round((correct / value.length) * 100) : 100;
    const wpm = Math.round((correct / 5) / (seconds / 60)) || 0;
    return { wpm, accuracy, correct, errors: value.length - correct };
  }

  const displayTarget = mode === 'words' ? passage.split(' ').slice(0, wordLimit).join(' ') : passage;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setView('practice')} aria-label="Go to Keyflow practice">
          <span className="brand-mark"><Keyboard size={18} /></span>
          <span>keyflow<span className="brand-dot">.</span></span>
        </button>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={view === 'practice' ? 'nav-link active' : 'nav-link'} onClick={() => setView('practice')}><Zap size={16} /> Practice</button>
          <button className={view === 'lessons' ? 'nav-link active' : 'nav-link'} onClick={() => setView('lessons')}><BookOpen size={16} /> Lessons</button>
          <button className={view === 'progress' ? 'nav-link active' : 'nav-link'} onClick={() => setView('progress')}><BarChart3 size={16} /> Progress</button>
        </nav>
        <div className="top-actions">
          <span className="streak"><Sparkles size={15} /> 4 day streak</span>
          <button className="icon-button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label="Toggle color theme">
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <div className="avatar">A</div>
        </div>
      </header>

      <main>
        {view === 'practice' && (
          <section className="practice-page page-wrap">
            <div className="hero-line">
              <div>
                <p className="eyebrow">TUESDAY, OCTOBER 15 <span>·</span> KEEP THE FLOW</p>
                <h1>Make every <em>keystroke</em> count.</h1>
                <p className="hero-copy">A calm space to build speed, accuracy, and the muscle memory that makes typing feel like second nature.</p>
              </div>
              <div className="hero-badge"><Trophy size={18} /><strong>{bestWpm || '—'}</strong><span>best WPM</span></div>
            </div>

            <div className="stat-strip">
              <Stat label="Best WPM" value={bestWpm || '—'} accent="green" />
              <Stat label="Avg. accuracy" value={averageAccuracy ? `${averageAccuracy}%` : '—'} />
              <Stat label="Tests completed" value={history.length} />
              <Stat label="Practice streak" value="4 days" accent="orange" />
            </div>

            <div className="practice-card">
              <div className="test-toolbar">
                <div className="segmented">
                  <button className={mode === 'time' ? 'selected' : ''} onClick={() => { setMode('time'); resetTest(); }}>Timed</button>
                  <button className={mode === 'words' ? 'selected' : ''} onClick={() => { setMode('words'); resetTest(); }}>Words</button>
                </div>
                <div className="option-group">
                  {mode === 'time' ? [15, 30, 60, 120].map((item) => <button key={item} className={duration === item ? 'option selected' : 'option'} onClick={() => setDuration(item)}>{item}s</button>) : [10, 25, 50, 100].map((item) => <button key={item} className={wordLimit === item ? 'option selected' : 'option'} onClick={() => setWordLimit(item)}>{item}</button>)}
                </div>
                <button className="reset-button" onClick={resetTest}><RotateCcw size={16} /> Reset</button>
              </div>

              <div className="live-stats">
                <div><span>WPM</span><strong>{stats.wpm}</strong></div>
                <div><span>Accuracy</span><strong>{stats.accuracy}%</strong></div>
                <div><span>Time</span><strong>{mode === 'time' ? formatTime(Math.max(duration - elapsed, 0)) : formatTime(elapsed)}</strong></div>
                <div><span>Errors</span><strong className={stats.errors ? 'danger' : ''}>{stats.errors}</strong></div>
              </div>

              <div className={`typing-area ${startedAt && !finished ? 'is-active' : ''}`} onClick={() => inputRef.current?.focus()}>
                <div className="progress-track"><span style={{ width: `${Math.min((typed.length / displayTarget.length) * 100, 100)}%` }} /></div>
                <div className="passage" aria-label="Typing passage">
                  {displayTarget.split('').map((char, index) => {
                    const state = typed[index] === undefined ? '' : typed[index] === char ? 'correct' : 'incorrect';
                    return <span key={`${char}-${index}`} className={`${state} ${index === typed.length ? 'current' : ''}`}>{char}</span>;
                  })}
                </div>
                <textarea
                  ref={inputRef}
                  value={typed}
                  onChange={handleTyping}
                  onKeyDown={(event) => { if (event.key === 'Tab') event.preventDefault(); }}
                  disabled={finished}
                  aria-label="Type the passage"
                  spellCheck="false"
                  autoCapitalize="off"
                  placeholder="Click here and start typing…"
                />
                {!startedAt && <button className="start-button" onClick={startTest}>Start test <ChevronRight size={18} /></button>}
                {finished && <div className="finished-note"><Check size={16} /> Test complete — view your results below</div>}
              </div>

              <div className="keyboard-help"><Keyboard size={16} /> Press <kbd>Tab</kbd> to focus the test <span>·</span> <kbd>Esc</kbd> to reset</div>
            </div>

            {finished && <Results stats={stats} elapsed={elapsed} onRetry={resetTest} />}
          </section>
        )}

        {view === 'lessons' && <Lessons selectedLesson={selectedLesson} setSelectedLesson={setSelectedLesson} />}
        {view === 'progress' && <Progress history={history} bestWpm={bestWpm} averageAccuracy={averageAccuracy} />}
      </main>

      <footer><span>Built for better flow.</span><span>© 2025 Keyflow</span></footer>
    </div>
  );
}

function Stat({ label, value, accent }) {
  return <div className="stat"><span>{label}</span><strong className={accent ? accent : ''}>{value}</strong></div>;
}

function Results({ stats, elapsed, onRetry }) {
  return (
    <section className="results-card">
      <div><p className="eyebrow">SESSION COMPLETE</p><h2>That was a good flow.</h2><p className="muted">Your consistency is doing the work. Keep showing up.</p></div>
      <div className="result-grid"><div><strong>{stats.wpm}</strong><span>WPM</span></div><div><strong>{stats.accuracy}%</strong><span>Accuracy</span></div><div><strong>{formatTime(elapsed)}</strong><span>Duration</span></div><div><strong>{stats.errors}</strong><span>Errors</span></div></div>
      <button className="primary-button" onClick={onRetry}><RotateCcw size={17} /> Try again</button>
    </section>
  );
}

function Lessons({ selectedLesson, setSelectedLesson }) {
  const lesson = selectedLesson || lessons[0];
  const [keyIndex, setKeyIndex] = useState(0);
  const currentKey = lesson.keys[keyIndex % lesson.keys.length];
  return (
    <section className="page-wrap content-page">
      <div className="section-heading"><div><p className="eyebrow">THE PATH TO FLUENCY</p><h1>Learn the <em>right</em> way.</h1><p className="hero-copy">Short, focused lessons that teach your hands where to go before asking them to go fast.</p></div><div className="lesson-progress"><span>YOUR PROGRESS</span><strong>32%</strong><div><i /></div></div></div>
      <div className="lesson-layout">
        <div className="lesson-list">{lessons.map((item, index) => <button className={`lesson-item ${lesson.id === item.id ? 'active' : ''}`} key={item.id} onClick={() => { setSelectedLesson(item); setKeyIndex(0); }}><span className="lesson-number">0{index + 1}</span><span><strong>{item.title}</strong><small>{item.detail}</small></span><span className="lesson-meta">{item.time}<ChevronRight size={16} /></span></button>)}</div>
        <div className="lesson-card">
          <div className="lesson-card-head"><div><span className="pill">{lesson.level}</span><h2>{lesson.title}</h2><p>Place your <strong>{fingerMap[currentKey] || 'fingers'}</strong> on the highlighted key.</p></div><div className="lesson-score"><span>LESSON SCORE</span><strong>—</strong></div></div>
          <KeyboardVisual activeKey={currentKey} />
          <button className="primary-button lesson-action" onClick={() => setKeyIndex((value) => value + 1)}>Practice next key <ChevronRight size={17} /></button>
        </div>
      </div>
    </section>
  );
}

function KeyboardVisual({ activeKey }) {
  return <div className="keyboard-visual">{keyboardRows.map((row, rowIndex) => <div className="keyboard-row" key={rowIndex}>{row.map((key) => <span className={`${key === activeKey ? 'key-active' : ''} ${fingerMap[key] || ''}`} key={key}>{key}</span>)}</div>)}<div className="keyboard-row"><span className="space-key">space</span></div><p className="finger-caption"><i className="finger-dot" /> Highlighted key · {fingerMap[activeKey] || 'thumbs'} finger</p></div>;
}

function Progress({ history, bestWpm, averageAccuracy }) {
  const recent = history.slice(0, 8);
  const max = Math.max(...recent.map((item) => item.wpm), 1);
  return <section className="page-wrap content-page"><div className="section-heading"><div><p className="eyebrow">YOUR TYPING JOURNEY</p><h1>Progress you can <em>feel.</em></h1><p className="hero-copy">Every session adds another layer of confidence.</p></div><div className="calendar-card"><span>OCTOBER 2025</span><strong>12</strong><small>sessions this month</small></div></div><div className="progress-overview"><Stat label="Personal best" value={bestWpm || '—'} accent="green" /><Stat label="Average accuracy" value={averageAccuracy ? `${averageAccuracy}%` : '—'} /><Stat label="Total sessions" value={history.length} /><Stat label="Current streak" value="4 days" accent="orange" /></div><div className="chart-card"><div className="chart-heading"><div><p className="eyebrow">SPEED OVER TIME</p><h2>Recent sessions</h2></div><span className="chart-legend"><i /> WPM</span></div><div className="bars">{recent.length ? recent.map((item, index) => <div className="bar-column" key={`${item.date}-${index}`}><strong>{item.wpm}</strong><div className="bar" style={{ height: `${Math.max((item.wpm / max) * 160, 12)}px` }} /><small>{index === 0 ? 'Now' : `${index}d`}</small></div>) : <div className="empty-chart"><BarChart3 size={24} /> Complete a test to see your speed curve.</div>}</div></div><div className="history-card"><div className="chart-heading"><div><p className="eyebrow">SESSION LOG</p><h2>Recent practice</h2></div></div>{recent.length ? recent.map((item, index) => <div className="history-row" key={`${item.date}-row-${index}`}><span className="history-icon"><Zap size={16} /></span><span><strong>{item.mode === 'time' ? 'Timed practice' : 'Word sprint'}</strong><small>{new Date(item.date).toLocaleDateString()}</small></span><b>{item.wpm} WPM</b><span className="accuracy-badge">{item.accuracy}%</span></div>) : <p className="muted">Your completed sessions will appear here.</p>}</div></section>;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}:${String(remaining).padStart(2, '0')}`;
}

export default App;
