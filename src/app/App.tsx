import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../ui/icons';
import { checkAchievements } from '../engine/achievements';
import {
  emptyProgress,
  recordBlockCompleted,
  recordBossPerfect,
  recordStep,
  sanitizeProgress,
  type Progress,
} from '../engine/progress';
import { multiplier, rankFor, scoreStep, type StepResult } from '../engine/scoring';
import { load, remove, save } from '../engine/storage';
import {
  endBlock,
  endBreak,
  expired,
  idle,
  isPaused,
  pause,
  resume,
  sanitizeTimer,
  startBlock,
  startBreak,
  type TimerState,
} from '../engine/timer';
import { CabinetScreen } from './Cabinet';
import { cabinetOf, type AnyMode, type CabinetId } from './modes';
import type { Problem } from '../topics/types';
import { Backdrop } from '../ui/art/Backdrop';
import { AchievementArt, StreakMeter } from '../ui/art/doodles';
import { Particles, type ParticlesHandle } from '../ui/Particles';
import { useCountUp } from '../ui/useCountUp';
import { RankUp } from './RankUp';
import { sfx, setMuted, unlockAudio } from '../ui/sound';
import { TimerPill } from '../ui/TimerPill';
import { Toasts, type Toast } from '../ui/Toasts';
import { useNow } from '../ui/useNow';
import { BlockSummary } from './BlockSummary';
import { BreakOver, BreakScreen } from './BreakScreen';
import { Fight } from './Fight';
import { Home } from './Home';
import { WorldMap } from './WorldMap';
import { getCourse, getProgress as getCourseProgress, renameCourse, setProgress as saveCourseProgress } from './courseStore';
import { emptyCourseProgress, recordWin, type CourseProgress } from '../engine/battle';
import type { Course } from '../topics/pdf/types';
import { Play } from './Play';
import { SettingsScreen } from './SettingsScreen';
import {
  emptyBlockStats,
  sanitizeBlockStats,
  sanitizeSettings,
  type BlockStats,
  type Settings,
} from './state';

type Screen = { name: 'home' } | { name: 'cabinet'; id: CabinetId } | { name: 'play' } | { name: 'settings' } | { name: 'world' } | { name: 'fight'; level: number; fight: number };

/** useState that also mirrors into a ref (for handlers) and into localStorage. */
function usePersisted<T>(key: string, sanitize: (raw: unknown) => T) {
  const [value, setValue] = useState<T>(() => load(key, sanitize));
  const ref = useRef(value);
  const set = useCallback(
    (v: T) => {
      ref.current = v;
      setValue(v);
      save(key, v);
    },
    [key],
  );
  return [value, set, ref] as const;
}

export function App() {
  const [progress, setProgress, progressRef] = usePersisted<Progress>('progress', sanitizeProgress);
  const [settings, setSettings, settingsRef] = usePersisted<Settings>('settings', sanitizeSettings);
  const [timer, setTimer, timerRef] = usePersisted<TimerState>('timer', sanitizeTimer);
  const [blockStats, setBlockStats, blockRef] = usePersisted<BlockStats>('block', sanitizeBlockStats);
  const [storageOk] = useState(() => {
    const ok = save('probe', 1);
    remove('probe');
    return ok;
  });

  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [streak, setStreak] = useState(0);
  const streakRef = useRef(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [breakOver, setBreakOver] = useState(false);
  const [course, setCourse] = useState<Course | null>(null);
  const [cprog, setCprog] = useState<CourseProgress>(emptyCourseProgress);
  const [rankUp, setRankUp] = useState<{ index: number; name: string; next?: string } | null>(null);
  const particles = useRef<ParticlesHandle>(null);
  const toastId = useRef(0);

  const running = timer.phase === 'block' || timer.phase === 'break';
  const now = useNow(running);

  /* ---------- environment ---------- */

  useEffect(() => setMuted(settings.muted), [settings.muted]);

  // Each new screen starts at the top (the map panel is sticky at the bottom, so taps there scroll the page).
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
  }, [settings.theme]);

  // Audio may only start after a user gesture.
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  /* ---------- toasts ---------- */

  const pushToast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = ++toastId.current;
    setToasts((ts) => [...ts.slice(-2), { ...t, id }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 3800);
  }, []);

  const unlockAndToast = useCallback(
    (p: Progress): Progress => {
      const { progress: next, unlocked } = checkAchievements(p, Date.now());
      for (const a of unlocked) pushToast({ icon: <AchievementArt id={a.id} got />, title: `Achievement: ${a.name}`, body: a.description });
      if (unlocked.length) sfx.unlock();
      return next;
    },
    [pushToast],
  );

  /* ---------- block timer ---------- */

  const completeBlock = useCallback(
    (completed: boolean) => {
      if (timerRef.current.phase !== 'block') return; // already ended
      const before = progressRef.current.blocksCompleted;
      setTimer(endBlock(timerRef.current, completed, before));
      if (completed) setProgress(unlockAndToast(recordBlockCompleted(progressRef.current, Date.now())));
      sfx.bell();
    },
    [progressRef, timerRef, setTimer, setProgress, unlockAndToast],
  );

  useEffect(() => {
    const t = timerRef.current; // live value, so a double-run can't end the same phase twice
    if (!expired(t, now)) return;
    if (t.phase === 'block') completeBlock(true);
    else if (t.phase === 'break') {
      setTimer(endBreak(t));
      setBreakOver(true);
      sfx.bell();
    }
  }, [now, timer, timerRef, completeBlock, setTimer]);

  const onStartBlock = useCallback(() => {
    setBlockStats(emptyBlockStats());
    setTimer(startBlock(Date.now()));
    setBreakOver(false);
    setScreen({ name: 'play' });
  }, [setBlockStats, setTimer]);

  const onPause = () => setTimer(pause(timerRef.current, Date.now()));
  const onResume = () => setTimer(resume(timerRef.current, Date.now()));
  const onSkip = () => {
    const t = timerRef.current;
    if (t.phase === 'block') completeBlock(false);
    else if (t.phase === 'break') {
      setTimer(idle);
      setBreakOver(true);
    }
  };

  /* ---------- scoring ---------- */

  const onStep = useCallback(
    (correct: boolean, ctx: { mode: string; label: string }): StepResult => {
      const r = scoreStep(streakRef.current, correct);
      streakRef.current = r.streak;
      setStreak(r.streak);

      const prev = progressRef.current;
      const waveEdge = (ctx.mode === 'waveform' || ctx.mode === 'clear-boss') && ctx.label.startsWith('Edge');
      const next = unlockAndToast(recordStep(prev, { correct, gained: r.gained, streak: r.streak, waveEdge }));
      const before = rankFor(prev.totalXp);
      const after = rankFor(next.totalXp);
      if (after.index > before.index) {
        setRankUp({ index: after.index, name: after.name, next: after.next?.name });
        sfx.milestone();
      }
      setProgress(next);

      const t = timerRef.current;
      if (t.phase === 'block' && !isPaused(t)) {
        const b = blockRef.current;
        setBlockStats({
          stepsCorrect: b.stepsCorrect + (correct ? 1 : 0),
          stepsTotal: b.stepsTotal + 1,
          bestStreak: Math.max(b.bestStreak, r.streak),
          xpGained: b.xpGained + r.gained,
        });
      }

      if (correct) sfx.correct(r.multiplier);
      else sfx.wrong();
      return r;
    },
    [progressRef, timerRef, blockRef, setProgress, setBlockStats, unlockAndToast],
  );

  const onProblemDone = useCallback(
    (problem: Problem, allCorrect: boolean) => {
      if (problem.mode === 'clear-boss' && allCorrect) setProgress(unlockAndToast(recordBossPerfect(progressRef.current)));
    },
    [progressRef, setProgress, unlockAndToast],
  );

  const onMilestone = useCallback(
    (x: number, y: number, s: number) => {
      particles.current?.burst(x, y);
      sfx.milestone();
      pushToast({ icon: <StreakMeter level={multiplier(s)} />, title: `${s} in a row!`, body: `Multiplier ×${multiplier(s)}` });
    },
    [pushToast],
  );

  const changeSettings = useCallback(
    (patch: Partial<Settings>) => setSettings({ ...settingsRef.current, ...patch }),
    [setSettings, settingsRef],
  );

  const onPlay = (mode: AnyMode) => {
    changeSettings({ mode });
    setScreen({ name: 'play' });
  };

  const paused = isPaused(timer) && timer.phase === 'block';

  /* ---------- classes (PDF worlds) ---------- */
  const openClass = (id: string) => {
    const c = getCourse(id);
    if (!c) {
      pushToast({ icon: <Icon name="warn" size={30} />, title: 'Could not open that class', body: 'Its saved data is missing. Upload the PDF again.' });
      return;
    }
    setCourse(c);
    setCprog(getCourseProgress(id));
    setScreen({ name: 'world' });
  };
  const updateCprog = (fn: (p: CourseProgress) => CourseProgress) => {
    if (!course) return;
    setCprog((prev) => {
      const next = fn(prev);
      saveCourseProgress(course.id, next);
      return next;
    });
  };
  const mult = multiplier(streak);
  const xpShown = useCountUp(progress.totalXp);
  const closeRankUp = useCallback(() => setRankUp(null), []);

  return (
    <div className="app">
      <Backdrop />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <button className="brand" onClick={() => setScreen({ name: 'home' })} aria-label="Study Arcade, home">
          <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
            <path d="M2 22h7V8h7v14h7V8h7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
          </svg>
          <span className="brand-text">Study Arcade</span>
        </button>

        <TimerPill timer={timer} now={now} onStart={onStartBlock} onPause={onPause} onResume={onResume} onSkip={onSkip} />

        <div className="hud">
          <span className={`chip-stat streak ${streak >= 5 ? 'hot' : ''}`} title="Streak and multiplier" aria-label={`Streak ${streak}, multiplier ${mult}`}>
            <StreakMeter level={streak === 0 ? 0 : mult} /> {streak}
            {mult > 1 && <span className="mult">×{mult}</span>}
          </span>
          <span className="chip-stat xp" aria-label={`${progress.totalXp} XP`}>
            <span className="mono">{xpShown.toLocaleString()}</span> XP
          </span>
          <button
            className="icon-btn"
            onClick={() => changeSettings({ muted: !settings.muted })}
            aria-label={settings.muted ? 'Unmute sounds' : 'Mute sounds'}
            aria-pressed={settings.muted}
            title={settings.muted ? 'Unmute' : 'Mute'}
          >
            <Icon name={settings.muted ? 'mute' : 'sound'} size={22} />
          </button>
          <button className="icon-btn" onClick={() => setScreen({ name: 'settings' })} aria-label="Settings" title="Settings">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
            </svg>
          </button>
        </div>
      </header>

      <main id="main" className="main" key={screen.name}>
        {screen.name === 'home' && (
          <Home
            progress={progress}
            blockRunning={timer.phase !== 'idle'}
            onOpenCabinet={(id) => setScreen({ name: 'cabinet', id })}
            onStartBlock={onStartBlock}
            onOpenClass={openClass}
          />
        )}
        {screen.name === 'cabinet' && (
          <CabinetScreen
            id={screen.id}
            settings={settings}
            onChange={changeSettings}
            onPlay={onPlay}
            onBack={() => setScreen({ name: 'home' })}
          />
        )}
        {screen.name === 'play' && (
          <Play
            mode={settings.mode}
            difficulty={settings.difficulty}
            types={settings.types}
            paused={paused}
            onStep={onStep}
            onProblemDone={onProblemDone}
            onMilestone={onMilestone}
            onResume={onResume}
            onExit={() => setScreen({ name: 'cabinet', id: cabinetOf(settings.mode) })}
          />
        )}
        {screen.name === 'world' && course && (
          <WorldMap
            course={course}
            progress={cprog}
            onPlay={(level, fight) => setScreen({ name: 'fight', level, fight })}
            onHard={(hard) => updateCprog((p) => ({ ...p, hard }))}
            onBack={() => setScreen({ name: 'home' })}
            onRename={(name) => {
              renameCourse(course.id, name);
              setCourse({ ...course, name });
            }}
          />
        )}
        {screen.name === 'fight' && course && (
          <Fight
            course={course}
            level={screen.level}
            fight={screen.fight}
            hard={cprog.hard}
            flagged={cprog.flagged}
            paused={paused}
            onStep={onStep}
            onMilestone={onMilestone}
            onWin={(st) => updateCprog((p) => recordWin(p, screen.level, screen.fight, st))}
            onFlag={(sid) => updateCprog((p) => ({ ...p, flagged: [...new Set([...p.flagged, sid])] }))}
            onNext={() => {
              const { level, fight } = screen;
              if (fight < 2) setScreen({ name: 'fight', level, fight: fight + 1 });
              else if (level + 1 < course.levels.length) setScreen({ name: 'fight', level: level + 1, fight: 0 });
              else setScreen({ name: 'world' });
            }}
            onExit={() => setScreen({ name: 'world' })}
            onResume={onResume}
          />
        )}
        {screen.name === 'settings' && (
          <SettingsScreen
            settings={settings}
            storageOk={storageOk}
            onChange={changeSettings}
            onReset={() => {
              setProgress(emptyProgress());
              streakRef.current = 0;
              setStreak(0);
            }}
            onBack={() => setScreen({ name: 'home' })}
          />
        )}
      </main>

      {timer.phase === 'summary' && (
        <BlockSummary
          stats={blockStats}
          completed={timer.completed}
          longBreak={timer.longBreak}
          onBreak={() => setTimer(startBreak(timerRef.current, Date.now()))}
          onSkipBreak={() => {
            setTimer(idle);
            setBreakOver(true);
          }}
        />
      )}
      {timer.phase === 'break' && <BreakScreen timer={timer} now={now} onSkip={onSkip} onPause={onPause} onResume={onResume} />}
      {breakOver && timer.phase === 'idle' && <BreakOver onStart={onStartBlock} onDismiss={() => setBreakOver(false)} />}

      {rankUp && <RankUp index={rankUp.index} name={rankUp.name} next={rankUp.next} onClose={closeRankUp} />}
      <Toasts toasts={toasts} onDismiss={(id) => setToasts((ts) => ts.filter((t) => t.id !== id))} />
      <Particles ref={particles} />
    </div>
  );
}
