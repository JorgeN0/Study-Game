import { useState } from 'react';
import { Icon } from '../ui/icons';
import { FIGHTS_PER_LEVEL, totalStars } from '../engine/battle';
import { NoTextError, readPdf } from '../lib/pdfText';
import { buildCourse } from '../topics/pdf/extract';
import { addCourse, deleteCourse, getProgress, listCourses, type CourseMeta } from './courseStore';

type Props = { onOpen: (id: string) => void };

type Upload = { state: 'idle' } | { state: 'reading'; done: number; total: number; name: string } | { state: 'error'; msg: string };

const MIN_PLAYABLE = 12;

function newId(): string {
  return Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
}

/** "My classes": upload a PDF, get a world of levels and fights built from it. */
export function Classes({ onOpen }: Props) {
  const [list, setList] = useState<CourseMeta[]>(listCourses);
  const [up, setUp] = useState<Upload>({ state: 'idle' });
  const [warn, setWarn] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setWarn(null);
    const name = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim() || 'My class';
    setUp({ state: 'reading', done: 0, total: 0, name });
    try {
      const pages = await readPdf(await file.arrayBuffer(), (done, total) => setUp({ state: 'reading', done, total, name }));
      const course = buildCourse(pages, { id: newId(), name, createdAt: Date.now() });
      const playable = course.sentences.filter((s) => s.hits.length > 0).length;
      if (course.levels.length === 0 || playable < MIN_PLAYABLE) {
        setUp({ state: 'error', msg: `Only found ${playable} usable sentences in that PDF. Try one with more written text (lecture notes or slides with full sentences).` });
        return;
      }
      if (!addCourse(course)) setWarn('This class is too big to save in the browser. It works until you close the tab.');
      setList(listCourses());
      setUp({ state: 'idle' });
      onOpen(course.id);
    } catch (e) {
      setUp({
        state: 'error',
        msg: e instanceof NoTextError ? e.message : 'Could not read that file. Make sure it is a PDF that isn’t password-protected.',
      });
    }
  };

  return (
    <section aria-labelledby="classes-h">
      <h2 id="classes-h" className="section-h">
        My classes
      </h2>
      <div className="card classes-card">
        <label className={`upload ${up.state === 'reading' ? 'busy' : ''}`}>
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={up.state === 'reading'}
            onChange={(e) => {
              void onFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <span className="upload-icon" aria-hidden="true">
            <svg viewBox="0 0 48 48" width="40" height="40">
              <path d="M12 6 H30 L38 14 V42 H12 Z M30 6 V14 H38" fill="none" />
              <path d="M25 36 V22 M19 28 L25 22 L31 28" fill="none" />
            </svg>
          </span>
          <span>
            <strong>{up.state === 'reading' ? `Reading “${up.name}”…` : 'Upload a class PDF'}</strong>
            <span className="fine">
              {up.state === 'reading'
                ? up.total
                  ? `Page ${up.done} of ${up.total}`
                  : 'Opening…'
                : 'Lecture slides or notes. It becomes a world of levels, enemies and bosses. Your file stays on this device.'}
            </span>
          </span>
        </label>
        {up.state === 'reading' && up.total > 0 && (
          <div className="xpbar" aria-hidden="true">
            <span style={{ transform: `scaleX(${up.done / up.total})` }} />
          </div>
        )}
        {up.state === 'error' && <p className="warn-text"><Icon name="warn" size={18} /> {up.msg}</p>}
        {warn && <p className="warn-text"><Icon name="warn" size={18} /> {warn}</p>}

        {list.length > 0 && (
          <ul className="class-list">
            {list.map((m) => {
              const p = getProgress(m.id);
              const cleared = Object.values(p.levels).filter((l) => l.cleared >= FIGHTS_PER_LEVEL).length;
              return (
                <li key={m.id} className="class-item">
                  <button className="class-open" onClick={() => onOpen(m.id)}>
                    <span className="class-name">{m.name}</span>
                    <span className="fine">
                      Level {Math.min(cleared + 1, m.levels)} of {m.levels} · {totalStars(p)}★ · {m.pageCount} pages
                    </span>
                    <span className="xpbar" aria-hidden="true">
                      <span style={{ transform: `scaleX(${m.levels ? cleared / m.levels : 0})` }} />
                    </span>
                  </button>
                  {confirmDel === m.id ? (
                    <span className="row-btns">
                      <button
                        className="btn btn-danger"
                        onClick={() => {
                          deleteCourse(m.id);
                          setList(listCourses());
                          setConfirmDel(null);
                        }}
                      >
                        Delete
                      </button>
                      <button className="btn" onClick={() => setConfirmDel(null)}>
                        Keep
                      </button>
                    </span>
                  ) : (
                    <button className="icon-btn" aria-label={`Delete ${m.name}`} title="Delete class" onClick={() => setConfirmDel(m.id)}>
                      <Icon name="trash" size={20} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
