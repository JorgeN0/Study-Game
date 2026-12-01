/**
 * Classes built from PDFs, saved in localStorage (try/catch via engine/storage).
 * If a class is too big to save, it is kept in memory for this session.
 */
import { emptyCourseProgress, sanitizeCourseProgress, type CourseProgress } from '../engine/battle';
import { load, remove, save } from '../engine/storage';
import type { Course } from '../topics/pdf/types';

export type CourseMeta = { id: string; name: string; createdAt: number; levels: number; pageCount: number; saved: boolean };

const memory = new Map<string, Course>();

function sanitizeIndex(raw: unknown): CourseMeta[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m): m is CourseMeta => !!m && typeof m === 'object' && typeof (m as CourseMeta).id === 'string' && typeof (m as CourseMeta).name === 'string')
    .map((m) => ({
      id: m.id,
      name: m.name,
      createdAt: Number(m.createdAt) || 0,
      levels: Number(m.levels) || 0,
      pageCount: Number(m.pageCount) || 0,
      saved: true,
    }));
}

function sanitizeCourse(raw: unknown): Course | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Course;
  if (c.version !== 1 || !Array.isArray(c.terms) || !Array.isArray(c.sentences) || !Array.isArray(c.levels)) return null;
  return c;
}

let sessionIndex: CourseMeta[] | null = null;

export function listCourses(): CourseMeta[] {
  if (!sessionIndex) sessionIndex = load('courses', sanitizeIndex);
  return sessionIndex;
}

function setIndex(list: CourseMeta[]) {
  sessionIndex = list;
  save('courses', list.filter((m) => m.saved));
}

export function getCourse(id: string): Course | null {
  return memory.get(id) ?? load(`course:${id}`, sanitizeCourse);
}

/** Returns false when the class could not be saved (it still works until the tab closes). */
export function addCourse(c: Course): boolean {
  memory.set(c.id, c);
  const saved = save(`course:${c.id}`, c);
  const meta: CourseMeta = { id: c.id, name: c.name, createdAt: c.createdAt, levels: c.levels.length, pageCount: c.pageCount, saved };
  setIndex([meta, ...listCourses().filter((m) => m.id !== c.id)]);
  return saved;
}

export function renameCourse(id: string, name: string): void {
  const c = getCourse(id);
  if (!c) return;
  const next = { ...c, name };
  memory.set(id, next);
  save(`course:${id}`, next);
  setIndex(listCourses().map((m) => (m.id === id ? { ...m, name } : m)));
}

export function deleteCourse(id: string): void {
  memory.delete(id);
  remove(`course:${id}`);
  remove(`cprog:${id}`);
  setIndex(listCourses().filter((m) => m.id !== id));
}

export function getProgress(id: string): CourseProgress {
  return load(`cprog:${id}`, sanitizeCourseProgress) ?? emptyCourseProgress();
}

export function setProgress(id: string, p: CourseProgress): void {
  save(`cprog:${id}`, p);
}
